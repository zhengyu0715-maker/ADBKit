package device

import (
	"ADBKit/internal/core"
	"context"
	"fmt"
	"net"
	"strconv"
	"strings"
	"time"
)

type WirelessService struct {
	dataDir    string
	getBinPath func() core.BinaryPaths
}

func NewWirelessService(dataDir string, getBinPath func() core.BinaryPaths) *WirelessService {
	return &WirelessService{dataDir: dataDir, getBinPath: getBinPath}
}

func (s *WirelessService) Connect(ctx context.Context, address string) (string, error) {
	address = strings.TrimSpace(address)
	if address == "" || !strings.Contains(address, ":") {
		return "", core.NewOperationError("connect_wireless", "wireless address is invalid", "address must use host:port format", false)
	}

	result, err := core.RunCommand(ctx, core.ExecRequest{
		Command: s.getBinPath().Adb,
		Args:    []string{"connect", address},
		Timeout: 10e9,
	})
	if err != nil {
		return "", core.NewOperationError("connect_wireless", "failed to connect wireless device", err.Error(), true)
	}
	if result.ExitCode != 0 {
		return "", core.NewOperationError("connect_wireless", "wireless connect failed", strings.TrimSpace(result.Stderr), true)
	}

	message := extractFirstOutputLine(result.Stdout)
	if message == "" {
		message = fmt.Sprintf("Connected to %s", address)
	}
	return message, nil
}

func (s *WirelessService) EnableTCPIP(ctx context.Context, serial string, port string) (string, error) {
	trimmedSerial := strings.TrimSpace(serial)
	trimmedPort := strings.TrimSpace(port)
	if trimmedSerial == "" {
		return "", core.NewOperationError("enable_wireless_tcpip", "device serial is required", "serial must not be empty", false)
	}
	if trimmedPort == "" {
		trimmedPort = "5555"
	}

	result, err := core.RunCommand(ctx, core.ExecRequest{
		Command: s.getBinPath().Adb,
		Args:    []string{"-s", trimmedSerial, "tcpip", trimmedPort},
		Timeout: 10e9,
	})
	if err != nil {
		return "", core.NewOperationError("enable_wireless_tcpip", "failed to enable wireless TCP/IP mode", err.Error(), true)
	}
	if result.ExitCode != 0 {
		return "", core.NewOperationError("enable_wireless_tcpip", "tcpip command failed", strings.TrimSpace(result.Stderr), true)
	}

	message := extractFirstOutputLine(result.Stdout)
	if message == "" {
		message = fmt.Sprintf("ADB restarted in TCP/IP mode on port %s", trimmedPort)
	}
	return message, nil
}

func (s *WirelessService) Disconnect(ctx context.Context, address string) (string, error) {
	args := []string{"disconnect"}
	trimmedAddress := strings.TrimSpace(address)
	if trimmedAddress != "" {
		args = append(args, trimmedAddress)
	}

	result, err := core.RunCommand(ctx, core.ExecRequest{
		Command: s.getBinPath().Adb,
		Args:    args,
		Timeout: 10e9,
	})
	if err != nil {
		return "", core.NewOperationError("disconnect_wireless", "failed to disconnect wireless device", err.Error(), true)
	}
	if result.ExitCode != 0 {
		return "", core.NewOperationError("disconnect_wireless", "disconnect failed", strings.TrimSpace(result.Stderr), true)
	}

	message := extractFirstOutputLine(result.Stdout)
	if message == "" {
		if trimmedAddress == "" {
			message = "Disconnected wireless devices"
		} else {
			message = fmt.Sprintf("Disconnected %s", trimmedAddress)
		}
	}
	return message, nil
}

// Pair performs `adb pair <host:port> <code>` to authorize a wireless debugging
// session on a device. The device must already be in pairing mode (it shows
// the host:port and a one-time pairing code in Developer Options).
func (s *WirelessService) Pair(ctx context.Context, address string, code string) (string, error) {
	trimmedAddress := strings.TrimSpace(address)
	trimmedCode := strings.TrimSpace(code)

	if trimmedAddress == "" || !strings.Contains(trimmedAddress, ":") {
		return "", core.NewOperationError("pair_wireless", "wireless address is invalid", "address must use host:port format", false)
	}
	if trimmedCode == "" {
		return "", core.NewOperationError("pair_wireless", "pairing code is required", "code must not be empty", false)
	}

	result, err := core.RunCommand(ctx, core.ExecRequest{
		Command: s.getBinPath().Adb,
		Args:    []string{"pair", trimmedAddress, trimmedCode},
		Timeout: 15e9,
	})
	if err != nil {
		return "", core.NewOperationError("pair_wireless", "failed to pair wireless device", err.Error(), true)
	}
	if result.ExitCode != 0 {
		return "", core.NewOperationError("pair_wireless", "wireless pairing failed", strings.TrimSpace(result.Stderr), true)
	}

	message := extractFirstOutputLine(result.Stdout)
	if message == "" {
		message = fmt.Sprintf("Paired with %s", trimmedAddress)
	}
	return message, nil
}

// AutoConnectResult describes a successful auto-port wireless connection.
type AutoConnectResult struct {
	Address  string `json:"address"`
	Port     int    `json:"port"`
	Attempts int    `json:"attempts"`
	Message  string `json:"message"`
}

// AutoPortForIP derives the wireless ADB port from an IPv4 address:
// 9900 + last octet (.100 -> 10000, .101 -> 10001, .102 -> 10002).
// It returns false when the input is not a valid IPv4 address.
func AutoPortForIP(ip string) (int, bool) {
	parsed := net.ParseIP(strings.TrimSpace(ip))
	if parsed == nil {
		return 0, false
	}
	v4 := parsed.To4()
	if v4 == nil {
		return 0, false
	}
	return 9900 + int(v4[3]), true
}

// ConnectAutoPort connects to a device over Wi-Fi using the auto-port
// scheme: the base port is 9900 + the IP's last octet, and up to four
// consecutive ports are tried. Each attempt restarts adbd in TCP/IP mode
// on the USB-attached serial (when given), waits for it to come up, runs
// `adb connect`, and only counts as success when `get-state` reports
// exactly "device" — the connect exit code alone is not trusted.
func (s *WirelessService) ConnectAutoPort(ctx context.Context, serial string, ip string) (AutoConnectResult, error) {
	trimmedIP := strings.TrimSpace(ip)
	basePort, ok := AutoPortForIP(trimmedIP)
	if !ok {
		return AutoConnectResult{}, core.NewOperationError("connect_wireless_auto_port", "device IP is invalid", "enter a valid IPv4 address such as 192.168.1.100", false)
	}
	trimmedSerial := strings.TrimSpace(serial)
	adb := s.getBinPath().Adb

	var lastErr string
	for attempt := 0; attempt < 4; attempt++ {
		port := basePort + attempt
		portText := strconv.Itoa(port)
		address := trimmedIP + ":" + portText

		if trimmedSerial != "" {
			// Best effort, mirroring the batch flow: a failed tcpip on one
			// port must not abort the rotation.
			_, _ = core.RunCommand(ctx, core.ExecRequest{
				Command: adb,
				Args:    []string{"-s", trimmedSerial, "tcpip", portText},
				Timeout: 10 * time.Second,
			})
		}

		select {
		case <-ctx.Done():
			return AutoConnectResult{}, core.NewOperationError("connect_wireless_auto_port", "connection cancelled", ctx.Err().Error(), true)
		case <-time.After(3 * time.Second):
		}

		_, _ = core.RunCommand(ctx, core.ExecRequest{
			Command: adb,
			Args:    []string{"connect", address},
			Timeout: 10 * time.Second,
		})

		state, err := s.GetState(ctx, address)
		if err == nil && state == "device" {
			return AutoConnectResult{
				Address:  address,
				Port:     port,
				Attempts: attempt + 1,
				Message:  fmt.Sprintf("Connected to %s", address),
			}, nil
		}
		if err != nil {
			lastErr = err.Error()
		} else {
			lastErr = fmt.Sprintf("get-state returned %q", state)
		}
	}

	detail := fmt.Sprintf("tried ports %d-%d", basePort, basePort+3)
	if lastErr != "" {
		detail += "; last error: " + lastErr
	}
	return AutoConnectResult{}, core.NewOperationError("connect_wireless_auto_port", "auto-port connection failed", detail, true)
}

// GetState runs `adb -s <serial> get-state` and returns the trimmed state
// ("device", "offline", "unauthorized", ...).
func (s *WirelessService) GetState(ctx context.Context, serial string) (string, error) {
	trimmedSerial := strings.TrimSpace(serial)
	if trimmedSerial == "" {
		return "", core.NewOperationError("get_device_state", "device serial is required", "serial must not be empty", false)
	}

	result, err := core.RunCommand(ctx, core.ExecRequest{
		Command: s.getBinPath().Adb,
		Args:    []string{"-s", trimmedSerial, "get-state"},
		Timeout: 10 * time.Second,
	})
	if err != nil {
		return "", core.NewOperationError("get_device_state", "failed to read device state", err.Error(), true)
	}
	if result.ExitCode != 0 {
		detail := strings.TrimSpace(result.Stderr)
		if detail == "" {
			detail = strings.TrimSpace(result.Stdout)
		}
		return "", core.NewOperationError("get_device_state", "get-state failed", detail, true)
	}
	return extractFirstOutputLine(result.Stdout), nil
}

// BackToUSB switches the device back to wired USB mode (`adb usb`) and
// drops every wireless connection (`adb disconnect`), matching the
// long-standing batch flow. When serial is empty it targets the single
// USB-attached device (`-d`).
func (s *WirelessService) BackToUSB(ctx context.Context, serial string) (string, error) {
	adb := s.getBinPath().Adb
	usbArgs := []string{"-d", "usb"}
	if trimmed := strings.TrimSpace(serial); trimmed != "" {
		usbArgs = []string{"-s", trimmed, "usb"}
	}

	result, err := core.RunCommand(ctx, core.ExecRequest{
		Command: adb,
		Args:    usbArgs,
		Timeout: 10 * time.Second,
	})
	if err != nil {
		return "", core.NewOperationError("back_to_usb", "failed to switch back to USB mode", err.Error(), true)
	}
	if result.ExitCode != 0 {
		detail := strings.TrimSpace(result.Stderr)
		if detail == "" {
			detail = strings.TrimSpace(result.Stdout)
		}
		return "", core.NewOperationError("back_to_usb", "no USB device found — plug in the phone and allow USB debugging", detail, true)
	}

	_, _ = core.RunCommand(ctx, core.ExecRequest{
		Command: adb,
		Args:    []string{"disconnect"},
		Timeout: 10 * time.Second,
	})

	return "Switched back to wired USB ADB and disconnected wireless", nil
}

// GetWlanIP reads the device's Wi-Fi IPv4 address from wlan0, mirroring
// `adb shell ip -o -4 addr show wlan0`.
func (s *WirelessService) GetWlanIP(ctx context.Context, serial string) (string, error) {
	trimmedSerial := strings.TrimSpace(serial)
	if trimmedSerial == "" {
		return "", core.NewOperationError("get_wlan_ip", "device serial is required", "serial must not be empty", false)
	}

	result, err := core.RunCommand(ctx, core.ExecRequest{
		Command: s.getBinPath().Adb,
		Args:    []string{"-s", trimmedSerial, "shell", "ip", "-o", "-4", "addr", "show", "wlan0"},
		Timeout: 10 * time.Second,
	})
	if err != nil {
		return "", core.NewOperationError("get_wlan_ip", "failed to read Wi-Fi IP", err.Error(), true)
	}
	if result.ExitCode != 0 {
		detail := strings.TrimSpace(result.Stderr)
		if detail == "" {
			detail = strings.TrimSpace(result.Stdout)
		}
		return "", core.NewOperationError("get_wlan_ip", "could not read Wi-Fi IP", detail, true)
	}

	ip, ok := ParseWlanIP(result.Stdout)
	if !ok {
		return "", core.NewOperationError("get_wlan_ip", "no Wi-Fi IPv4 address found on wlan0", strings.TrimSpace(result.Stdout), true)
	}
	return ip, nil
}

// ParseWlanIP extracts the IPv4 address from `ip -o -4 addr show` output,
// e.g. "3: wlan0    inet 192.168.1.100/24 brd ... scope global wlan0".
func ParseWlanIP(output string) (string, bool) {
	fields := strings.Fields(output)
	for i, field := range fields {
		if field == "inet" && i+1 < len(fields) {
			candidate := strings.Split(fields[i+1], "/")[0]
			if _, ok := AutoPortForIP(candidate); ok {
				return candidate, true
			}
		}
	}
	return "", false
}

func extractFirstOutputLine(output string) string {
	for _, line := range strings.Split(output, "\n") {
		trimmed := strings.TrimSpace(line)
		if trimmed != "" {
			return trimmed
		}
	}
	return ""
}

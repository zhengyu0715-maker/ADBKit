package customcmd

import "strings"

// ParseBatCommands extracts the adb command lines from .bat file content.
// Only lines whose first token is `adb` (or `adb.exe`) are kept; comments
// (REM, ::), echo, pause, goto, set, labels and every other batch
// construct are ignored. Trailing output redirections (>nul, 2>&1, ...)
// are stripped because the runner captures output itself.
func ParseBatCommands(content string) []string {
	var commands []string
	for _, rawLine := range strings.Split(content, "\n") {
		line := strings.TrimSpace(rawLine)
		line = strings.TrimPrefix(line, "@")
		line = strings.TrimSpace(line)
		if line == "" {
			continue
		}

		lower := strings.ToLower(line)
		if lower == "adb" || strings.HasPrefix(lower, "adb ") || strings.HasPrefix(lower, "adb\t") ||
			lower == "adb.exe" || strings.HasPrefix(lower, "adb.exe ") || strings.HasPrefix(lower, "adb.exe\t") {
			commands = append(commands, stripRedirections(line))
		}
	}
	return commands
}

// stripRedirections removes shell-style output redirections from a batch
// command line. Only standalone redirection tokens are removed; anything
// inside quotes is left untouched.
func stripRedirections(line string) string {
	args := SplitArgs(line)
	kept := args[:0]
	for _, arg := range args {
		if isRedirectionToken(arg) {
			continue
		}
		kept = append(kept, arg)
	}

	parts := make([]string, len(kept))
	for i, arg := range kept {
		if strings.ContainsAny(arg, " \t") {
			parts[i] = `"` + arg + `"`
		} else {
			parts[i] = arg
		}
	}
	return strings.Join(parts, " ")
}

func isRedirectionToken(arg string) bool {
	if arg == "2>&1" || arg == "1>&2" {
		return true
	}
	// >nul, >>file, 2>nul, 2>file, 1>file ...
	rest := arg
	if len(rest) > 0 && rest[0] >= '0' && rest[0] <= '9' {
		rest = rest[1:]
	}
	return strings.HasPrefix(rest, ">")
}

// SplitArgs splits a command line into arguments, honoring double quotes.
// It is intentionally small: batch files in the wild use plain tokens and
// simple quoted paths.
func SplitArgs(line string) []string {
	var args []string
	var current strings.Builder
	inQuotes := false
	hasToken := false

	for _, r := range line {
		switch {
		case r == '"':
			inQuotes = !inQuotes
			hasToken = true
		case (r == ' ' || r == '\t') && !inQuotes:
			if hasToken {
				args = append(args, current.String())
				current.Reset()
				hasToken = false
			}
		default:
			current.WriteRune(r)
			hasToken = true
		}
	}
	if hasToken {
		args = append(args, current.String())
	}
	return args
}

// hostLevelSubcommands are adb subcommands that talk to the host/server
// rather than a specific device, so -s must not be injected for them.
var hostLevelSubcommands = map[string]bool{
	"connect":      true,
	"disconnect":   true,
	"devices":      true,
	"kill-server":  true,
	"start-server": true,
	"version":      true,
	"help":         true,
	"pair":         true,
	"mdns":         true,
	"reconnect":    true,
}

// BuildAdbArgs turns one parsed command line into the argv for the adb
// binary, injecting `-s <serial>` for device-scoped commands that do not
// already carry a serial. It returns the display form of the command too.
func BuildAdbArgs(commandLine string, serial string) (args []string, display string) {
	parts := SplitArgs(commandLine)
	if len(parts) == 0 {
		return nil, ""
	}
	// Drop the leading adb / adb.exe token; the binary path comes from config.
	parts = parts[1:]

	needsSerial := serial != "" && len(parts) > 0 && !hostLevelSubcommands[strings.ToLower(parts[0])]
	for _, part := range parts {
		if part == "-s" {
			needsSerial = false
			break
		}
	}
	if needsSerial {
		parts = append([]string{"-s", serial}, parts...)
	}

	displayParts := make([]string, len(parts))
	for i, part := range parts {
		if strings.ContainsAny(part, " \t") {
			displayParts[i] = `"` + part + `"`
		} else {
			displayParts[i] = part
		}
	}
	return parts, "adb " + strings.Join(displayParts, " ")
}

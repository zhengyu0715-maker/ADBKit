package customcmd

// BatEntry describes one importable .bat file: its display name is the
// file name without the .bat extension, and CommandCount is how many adb
// command lines were found inside.
type BatEntry struct {
	Name         string `json:"name"`
	Path         string `json:"path"`
	CommandCount int    `json:"commandCount"`
}

// BatGroup is one named bucket of dispatch buttons inside a tab.
type BatGroup struct {
	Name    string     `json:"name"`
	Entries []BatEntry `json:"entries"`
}

// BatTabView is one imported tab with its buttons resolved, grouped and
// sorted for display.
type BatTabView struct {
	ID     string     `json:"id"`
	Name   string     `json:"name"`
	Groups []BatGroup `json:"groups"`
}

// BatCommandResult is the outcome of one dispatched adb command line.
type BatCommandResult struct {
	Command  string `json:"command"`
	Stdout   string `json:"stdout"`
	Stderr   string `json:"stderr"`
	ExitCode int    `json:"exitCode"`
}

// BatRunResult is the outcome of dispatching one .bat file: every adb
// line runs in order against the selected device; Success is true only
// when every command exited with code 0.
type BatRunResult struct {
	Name    string             `json:"name"`
	Success bool               `json:"success"`
	Results []BatCommandResult `json:"results"`
}

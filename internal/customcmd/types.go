package customcmd

// BatEntry describes one importable .bat file: Name is the file name
// without the .bat extension, DisplayName is the shortened label shown
// on the button (shared "_"-segments stripped, see applyDisplayNames;
// equal to Name when nothing could be stripped), Serial is the leading
// sequence number for serial-numbered files (0 when the name carries
// none), and CommandCount is how many adb command lines were found
// inside.
type BatEntry struct {
	Name         string `json:"name"`
	DisplayName  string `json:"displayName"`
	Serial       int    `json:"serial"`
	Path         string `json:"path"`
	CommandCount int    `json:"commandCount"`
}

// BatGroup is one named bucket of dispatch buttons inside a tab. The
// serial zone (Serial true) holds serial-numbered files uncategorised
// in ascending serial order; every other group is a category bucket.
type BatGroup struct {
	Name    string     `json:"name"`
	Serial  bool       `json:"serial"`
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

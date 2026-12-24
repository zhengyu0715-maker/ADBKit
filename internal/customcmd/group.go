package customcmd

import (
	"os"
	"path/filepath"
	"regexp"
	"sort"
	"strconv"
	"strings"
)

// otherGroupName collects files whose names carry neither a leading
// number+unit nor a leading word. It always sorts last.
const otherGroupName = "其他"

// serialGroupName heads the uncategorised zone for serial-numbered
// files ("001_CPD2691_..."). It always sorts first.
const serialGroupName = "序号"

// knownGroupOrder fixes the display order of the groups the panel is
// built around. Unlisted groups sort after these (alphabetically) and
// before otherGroupName.
var knownGroupOrder = []string{"nit", "类DC", "AOD", "OD", "peak"}

var (
	// leadingNumberUnit matches names like "2000nit HBM", "51.2nit" or
	// "120 hz": a number (decimals allowed) followed by a unit word.
	leadingNumberUnit = regexp.MustCompile(`^(\d+(?:\.\d+)?)\s*([A-Za-z%]+)`)
	// firstNumber finds the first number anywhere in a name, used for
	// the in-group ascending sort ("类DC 165hz" → 165).
	firstNumber = regexp.MustCompile(`\d+(?:\.\d+)?`)
	// leadingSerial matches a sequence number at the start of a name:
	// digits followed by a separator ("001_...", "016-...", "3. ...",
	// "12) ..."). A plain space is deliberately not a separator so
	// value names like "120 hz" stay in their unit category.
	leadingSerial = regexp.MustCompile(`^(\d+)(?:[_\)\]、]|[-.](?:\D|$))`)
)

// SerialFor returns the leading sequence number of a .bat display name
// and whether it has one. Serial-numbered files skip categorisation:
// they form their own zone ordered by this number.
func SerialFor(name string) (int, bool) {
	match := leadingSerial.FindStringSubmatch(name)
	if match == nil {
		return 0, false
	}
	serial, err := strconv.Atoi(match[1])
	if err != nil {
		return 0, false
	}
	return serial, true
}

// GroupKeyFor returns the group a .bat display name belongs to: the unit
// for names starting with number+unit, the first word for names starting
// with text, and otherGroupName for everything else. Serial-numbered
// names never reach here; GroupEntries routes them to the serial zone.
func GroupKeyFor(name string) string {
	if match := leadingNumberUnit.FindStringSubmatch(name); match != nil {
		return strings.ToLower(match[2])
	}
	if idx := strings.IndexAny(name, " \t"); idx > 0 {
		return name[:idx]
	}
	return otherGroupName
}

func groupRank(name string) int {
	for i, known := range knownGroupOrder {
		if strings.EqualFold(name, known) {
			return i
		}
	}
	if name == otherGroupName {
		return len(knownGroupOrder) + 1
	}
	return len(knownGroupOrder)
}

func firstNumberValue(name string) (float64, bool) {
	match := firstNumber.FindString(name)
	if match == "" {
		return 0, false
	}
	value, err := strconv.ParseFloat(match, 64)
	if err != nil {
		return 0, false
	}
	return value, true
}

// sortEntries orders one category group's buttons: numbered names first
// by their first number ascending (decimals count, small on top /
// left), then unnumbered names alphabetically. Equal numbers fall back
// to alphabetical order.
func sortEntries(entries []BatEntry) {
	sort.SliceStable(entries, func(i, j int) bool {
		numI, hasI := firstNumberValue(entries[i].Name)
		numJ, hasJ := firstNumberValue(entries[j].Name)
		if hasI && hasJ && numI != numJ {
			return numI < numJ
		}
		if hasI != hasJ {
			return hasI
		}
		return strings.ToLower(entries[i].Name) < strings.ToLower(entries[j].Name)
	})
}

// sortSerialEntries orders the serial zone by sequence number
// ascending; duplicate serials (the same number reused) fall back to
// alphabetical order so the layout stays deterministic.
func sortSerialEntries(entries []BatEntry) {
	sort.SliceStable(entries, func(i, j int) bool {
		if entries[i].Serial != entries[j].Serial {
			return entries[i].Serial < entries[j].Serial
		}
		return strings.ToLower(entries[i].Name) < strings.ToLower(entries[j].Name)
	})
}

// applyDisplayNames fills DisplayName for every entry in one zone
// (the serial zone, or one category group). Long names are shortened
// by dropping "_"-separated segments that a strict majority of the
// zone shares at the same position — "001_CPD2691_IL97712A_0.75nit亮度"
// becomes "001_0.75nit亮度". A minority file whose segment differs
// ("023_CPD2631_RM692J5_...") keeps its segment, so the difference
// stays visible. The serial segment is never dropped. When stripping
// would leave nothing but the serial (or nothing at all), or two
// entries would end up with the same label, segments are restored
// (ultimately the full name) until labels are distinct again.
func applyDisplayNames(entries []BatEntry) {
	for i := range entries {
		entries[i].DisplayName = entries[i].Name
	}
	if len(entries) < 2 {
		return
	}

	segments := make([][]string, len(entries))
	for i, entry := range entries {
		segments[i] = strings.Split(entry.Name, "_")
	}

	// removable[i][j]: segment j of entry i is shared, at position j,
	// by a strict majority of the zone.
	removable := make([][]bool, len(entries))
	for i := range entries {
		removable[i] = make([]bool, len(segments[i]))
	}
	maxSegments := 0
	for _, segs := range segments {
		if len(segs) > maxSegments {
			maxSegments = len(segs)
		}
	}
	for pos := 0; pos < maxSegments; pos++ {
		counts := make(map[string]int)
		for _, segs := range segments {
			if pos < len(segs) {
				counts[segs[pos]]++
			}
		}
		for i, segs := range segments {
			if pos >= len(segs) || segs[pos] == "" {
				continue
			}
			if pos == 0 && entries[i].Serial > 0 {
				continue // the serial segment always stays
			}
			if counts[segs[pos]]*2 > len(entries) {
				removable[i][pos] = true
			}
		}
	}

	// kept[i][j] starts as "not removable" and gains segments back
	// when a label collides or would be left meaningless.
	kept := make([][]bool, len(entries))
	for i := range entries {
		kept[i] = make([]bool, len(segments[i]))
		for j := range segments[i] {
			kept[i][j] = !removable[i][j]
		}
	}
	label := func(i int) string {
		parts := []string{}
		for j, seg := range segments[i] {
			if kept[i][j] {
				parts = append(parts, seg)
			}
		}
		return strings.Join(parts, "_")
	}
	meaningful := func(i int) bool {
		// Something beyond the serial segment must survive.
		for j := range segments[i] {
			if kept[i][j] && !(j == 0 && entries[i].Serial > 0) {
				return true
			}
		}
		return false
	}
	restoreNext := func(i int) bool {
		for j := range segments[i] {
			if !kept[i][j] {
				kept[i][j] = true
				return true
			}
		}
		return false
	}

	for i := range entries {
		if !meaningful(i) {
			// Stripping left only the serial (or nothing): fall back
			// to the full name rather than a bare number.
			for j := range kept[i] {
				kept[i][j] = true
			}
		}
	}
	// Resolve label collisions by restoring segments on the colliding
	// entries; identical full names (same file name from two folders)
	// cannot be separated and keep the shared label.
	for {
		byLabel := make(map[string][]int)
		for i := range entries {
			byLabel[label(i)] = append(byLabel[label(i)], i)
		}
		progressed := false
		for _, idxs := range byLabel {
			if len(idxs) < 2 {
				continue
			}
			for _, i := range idxs {
				if restoreNext(i) {
					progressed = true
				}
			}
		}
		if !progressed {
			break
		}
	}

	for i := range entries {
		if shortened := label(i); shortened != "" {
			entries[i].DisplayName = shortened
		}
	}
}

// GroupEntries buckets entries into the serial zone (serial-numbered
// names, uncategorised, ascending serial order, first) plus category
// groups ordered by knownGroupOrder, then unlisted groups
// alphabetically, then 其他 last. DisplayName is computed per zone.
func GroupEntries(entries []BatEntry) []BatGroup {
	var serialEntries []BatEntry
	byKey := make(map[string][]BatEntry)
	for _, entry := range entries {
		if serial, ok := SerialFor(entry.Name); ok {
			entry.Serial = serial
			serialEntries = append(serialEntries, entry)
			continue
		}
		key := GroupKeyFor(entry.Name)
		byKey[key] = append(byKey[key], entry)
	}

	groups := make([]BatGroup, 0, len(byKey)+1)
	if len(serialEntries) > 0 {
		sortSerialEntries(serialEntries)
		applyDisplayNames(serialEntries)
		groups = append(groups, BatGroup{Name: serialGroupName, Serial: true, Entries: serialEntries})
	}
	categoryGroups := make([]BatGroup, 0, len(byKey))
	for key, groupEntries := range byKey {
		sortEntries(groupEntries)
		applyDisplayNames(groupEntries)
		categoryGroups = append(categoryGroups, BatGroup{Name: key, Entries: groupEntries})
	}
	sort.Slice(categoryGroups, func(i, j int) bool {
		rankI, rankJ := groupRank(categoryGroups[i].Name), groupRank(categoryGroups[j].Name)
		if rankI != rankJ {
			return rankI < rankJ
		}
		return strings.ToLower(categoryGroups[i].Name) < strings.ToLower(categoryGroups[j].Name)
	})
	return append(groups, categoryGroups...)
}

// ResolveEntries builds display entries for the given .bat file paths
// and returns them grouped and sorted. Files that no longer exist still
// appear (with a zero command count); dispatching them reports the read
// error at click time.
func (s *Service) ResolveEntries(paths []string) []BatGroup {
	entries := make([]BatEntry, 0, len(paths))
	for _, path := range paths {
		base := filepath.Base(path)
		count := 0
		if content, err := os.ReadFile(path); err == nil {
			count = len(ParseBatCommands(string(content)))
		}
		entries = append(entries, BatEntry{
			Name:         strings.TrimSuffix(base, filepath.Ext(base)),
			Path:         path,
			CommandCount: count,
		})
	}
	return GroupEntries(entries)
}

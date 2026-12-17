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
)

// GroupKeyFor returns the group a .bat display name belongs to: the unit
// for names starting with number+unit, the first word for names starting
// with text, and otherGroupName for everything else.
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

// sortEntries orders one group's buttons: numbered names first by their
// first number ascending (decimals count, small on top / left), then
// unnumbered names alphabetically. Equal numbers fall back to
// alphabetical order.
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

// GroupEntries buckets entries by GroupKeyFor and orders the groups by
// knownGroupOrder, then unlisted groups alphabetically, then 其他 last.
func GroupEntries(entries []BatEntry) []BatGroup {
	byKey := make(map[string][]BatEntry)
	for _, entry := range entries {
		key := GroupKeyFor(entry.Name)
		byKey[key] = append(byKey[key], entry)
	}

	groups := make([]BatGroup, 0, len(byKey))
	for key, groupEntries := range byKey {
		sortEntries(groupEntries)
		groups = append(groups, BatGroup{Name: key, Entries: groupEntries})
	}
	sort.Slice(groups, func(i, j int) bool {
		rankI, rankJ := groupRank(groups[i].Name), groupRank(groups[j].Name)
		if rankI != rankJ {
			return rankI < rankJ
		}
		return strings.ToLower(groups[i].Name) < strings.ToLower(groups[j].Name)
	})
	return groups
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

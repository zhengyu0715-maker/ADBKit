package customcmd

import (
	"reflect"
	"testing"
)

func TestGroupKeyFor(t *testing.T) {
	cases := map[string]string{
		"2000nit HBM":                 "nit",
		"51.2nit":                     "nit",
		"1nit":                        "nit",
		"165hz":                       "hz",
		"类DC 165hz":                   "类DC",
		"类DC 1hz 1+18":                "类DC",
		"AOD 120hz 1+6---150nit - 副本": "AOD",
		"OD ON":                       "OD",
		"OD OFF":                      "OD",
		"peak on 20%":                 "peak",
		"peak off":                    "peak",
		"刷新率开关":                       "其他",
		"800":                         "其他",
		"brightness":                  "其他",
	}
	for name, want := range cases {
		if got := GroupKeyFor(name); got != want {
			t.Errorf("GroupKeyFor(%q) = %q; want %q", name, got, want)
		}
	}
}

func entryNames(group BatGroup) []string {
	names := []string{}
	for _, entry := range group.Entries {
		names = append(names, entry.Name)
	}
	return names
}

func TestGroupEntries_OrderAndSorting(t *testing.T) {
	entries := []BatEntry{
		{Name: "1nit"},
		{Name: "2000nit HBM"},
		{Name: "51.2nit"},
		{Name: "800nit"},
		{Name: "类DC 60hz"},
		{Name: "类DC 165hz"},
		{Name: "类DC 1hz 1+18"},
		{Name: "AOD 120hz 1+6---150nit - 副本"},
		{Name: "OD OFF"},
		{Name: "OD ON"},
		{Name: "peak off"},
		{Name: "peak on 1%"},
		{Name: "peak on 20%"},
		{Name: "120hz"},
		{Name: "刷新率开关"},
		{Name: "custom thing"},
	}

	groups := GroupEntries(entries)

	gotOrder := []string{}
	for _, group := range groups {
		gotOrder = append(gotOrder, group.Name)
	}
	wantOrder := []string{"nit", "类DC", "AOD", "OD", "peak", "custom", "hz", "其他"}
	if !reflect.DeepEqual(gotOrder, wantOrder) {
		t.Fatalf("group order = %v; want %v", gotOrder, wantOrder)
	}

	byGroup := make(map[string]BatGroup)
	for _, group := range groups {
		byGroup[group.Name] = group
	}

	if got, want := entryNames(byGroup["nit"]), []string{"1nit", "51.2nit", "800nit", "2000nit HBM"}; !reflect.DeepEqual(got, want) {
		t.Errorf("nit order = %v; want %v", got, want)
	}
	if got, want := entryNames(byGroup["类DC"]), []string{"类DC 1hz 1+18", "类DC 60hz", "类DC 165hz"}; !reflect.DeepEqual(got, want) {
		t.Errorf("类DC order = %v; want %v", got, want)
	}
	if got, want := entryNames(byGroup["peak"]), []string{"peak on 1%", "peak on 20%", "peak off"}; !reflect.DeepEqual(got, want) {
		t.Errorf("peak order = %v; want %v", got, want)
	}
	if got, want := entryNames(byGroup["OD"]), []string{"OD OFF", "OD ON"}; !reflect.DeepEqual(got, want) {
		t.Errorf("OD order = %v; want %v (alphabetical, no numbers)", got, want)
	}
	if got, want := entryNames(byGroup["其他"]), []string{"刷新率开关"}; !reflect.DeepEqual(got, want) {
		t.Errorf("其他 = %v; want %v", got, want)
	}
}

func TestGroupEntries_Empty(t *testing.T) {
	if groups := GroupEntries(nil); len(groups) != 0 {
		t.Fatalf("GroupEntries(nil) = %v; want empty", groups)
	}
}

func TestSerialFor(t *testing.T) {
	cases := map[string]struct {
		serial int
		ok     bool
	}{
		"001_CPD2691_IL97712A_0.75nit亮度": {1, true},
		"016_CPD2691_实际帧率测试":             {16, true},
		"3. 开机":                          {3, true},
		"12) 关机":                         {12, true},
		"01-开机":                          {1, true},
		"2000nit HBM":                    {0, false},
		"51.2nit":                        {0, false},
		"120 hz":                         {0, false},
		"120-144hz":                      {0, false},
		"800":                            {0, false},
		"类DC 165hz":                      {0, false},
	}
	for name, want := range cases {
		serial, ok := SerialFor(name)
		if serial != want.serial || ok != want.ok {
			t.Errorf("SerialFor(%q) = (%d, %v); want (%d, %v)", name, serial, ok, want.serial, want.ok)
		}
	}
}

func displayNames(group BatGroup) []string {
	names := []string{}
	for _, entry := range group.Entries {
		names = append(names, entry.DisplayName)
	}
	return names
}

func TestGroupEntries_SerialZoneAndDisplayNames(t *testing.T) {
	entries := []BatEntry{
		{Name: "017_CPD2691_IL97712A_120Hz(1+6)_AOD"},
		{Name: "001_CPD2691_IL97712A_0.75nit亮度"},
		{Name: "023_CPD2631_RM692J5_CAL Refresh Rate_119.88Hz"},
		{Name: "002_CPD2691_IL97712A_1nit亮度"},
		{Name: "011_CPD2691_IL97712A_150nit亮度"},
		{Name: "011_CPD2691_IL97712A_110nit亮度"},
		{Name: "003_CPD2691_IL97712A_2nit亮度"},
		{Name: "026_CPD2691_IL97712A_Peak3.0 on_1000nit"},
	}

	groups := GroupEntries(entries)
	if len(groups) != 1 || !groups[0].Serial || groups[0].Name != serialGroupName {
		t.Fatalf("groups = %+v; want single serial zone", groups)
	}
	// Ascending serial order; the duplicate 011 falls back to name order.
	if got, want := entryNames(groups[0]), []string{
		"001_CPD2691_IL97712A_0.75nit亮度",
		"002_CPD2691_IL97712A_1nit亮度",
		"003_CPD2691_IL97712A_2nit亮度",
		"011_CPD2691_IL97712A_110nit亮度",
		"011_CPD2691_IL97712A_150nit亮度",
		"017_CPD2691_IL97712A_120Hz(1+6)_AOD",
		"023_CPD2631_RM692J5_CAL Refresh Rate_119.88Hz",
		"026_CPD2691_IL97712A_Peak3.0 on_1000nit",
	}; !reflect.DeepEqual(got, want) {
		t.Errorf("serial order = %v; want %v", got, want)
	}
	// Majority-shared CPD2691/IL97712A segments drop; the minority
	// CPD2631/RM692J5 file keeps its segments so the panel difference
	// stays visible. Serials are always kept.
	if got, want := displayNames(groups[0]), []string{
		"001_0.75nit亮度",
		"002_1nit亮度",
		"003_2nit亮度",
		"011_110nit亮度",
		"011_150nit亮度",
		"017_120Hz(1+6)_AOD",
		"023_CPD2631_RM692J5_CAL Refresh Rate_119.88Hz",
		"026_Peak3.0 on_1000nit",
	}; !reflect.DeepEqual(got, want) {
		t.Errorf("display names = %v; want %v", got, want)
	}
	for _, entry := range groups[0].Entries {
		if entry.Serial == 0 {
			t.Errorf("entry %q has Serial 0 in serial zone", entry.Name)
		}
	}
}

func TestGroupEntries_MixedSerialAndCategory(t *testing.T) {
	entries := []BatEntry{
		{Name: "2000nit HBM"},
		{Name: "002_CPD2691_IL97712A_1nit亮度"},
		{Name: "1nit"},
		{Name: "001_CPD2691_IL97712A_0.75nit亮度"},
		{Name: "OD ON"},
		{Name: "003_CPD2691_IL97712A_2nit亮度"},
	}

	groups := GroupEntries(entries)
	gotOrder := []string{}
	for _, group := range groups {
		gotOrder = append(gotOrder, group.Name)
	}
	// Serial zone first, categories keep the legacy order after it.
	if want := []string{serialGroupName, "nit", "OD"}; !reflect.DeepEqual(gotOrder, want) {
		t.Fatalf("group order = %v; want %v", gotOrder, want)
	}
	if !groups[0].Serial || groups[1].Serial || groups[2].Serial {
		t.Errorf("serial flags = %v/%v/%v; want true/false/false",
			groups[0].Serial, groups[1].Serial, groups[2].Serial)
	}
	if got, want := displayNames(groups[0]), []string{"001_0.75nit亮度", "002_1nit亮度", "003_2nit亮度"}; !reflect.DeepEqual(got, want) {
		t.Errorf("serial display names = %v; want %v", got, want)
	}
	// Category display names are untouched when nothing is shared.
	if got, want := displayNames(groups[1]), []string{"1nit", "2000nit HBM"}; !reflect.DeepEqual(got, want) {
		t.Errorf("nit display names = %v; want %v", got, want)
	}
}

func TestDisplayNames_FallbackAndCollisions(t *testing.T) {
	// Stripping would leave only the serial: fall back to full names.
	groups := GroupEntries([]BatEntry{
		{Name: "001_CPD2691_亮度"},
		{Name: "002_CPD2691_亮度"},
		{Name: "003_CPD2691_亮度"},
	})
	if got, want := displayNames(groups[0]), []string{"001_CPD2691_亮度", "002_CPD2691_亮度", "003_CPD2691_亮度"}; !reflect.DeepEqual(got, want) {
		t.Errorf("serial-only fallback = %v; want %v", got, want)
	}

	// Two panels in equal halves: neither panel segment is a strict
	// majority, so both stay and labels cannot collide.
	groups = GroupEntries([]BatEntry{
		{Name: "001_PANEL_A_100nit"},
		{Name: "002_PANEL_A_200nit"},
		{Name: "003_PANEL_B_100nit"},
		{Name: "004_PANEL_B_200nit"},
	})
	seen := make(map[string]bool)
	for _, name := range displayNames(groups[0]) {
		if seen[name] {
			t.Errorf("duplicate display name %q in %v", name, displayNames(groups[0]))
		}
		seen[name] = true
	}

	// Majority stripping that would collide restores segments:
	// "001_X_100nit" appears under two majority prefixes.
	groups = GroupEntries([]BatEntry{
		{Name: "001_CPD2691_100nit"},
		{Name: "001_CPD2691_100nit"},
		{Name: "002_CPD2691_200nit"},
		{Name: "003_CPD2691_300nit"},
	})
	// Identical full names cannot be separated; the distinct entries
	// must still be unique against each other.
	if got := displayNames(groups[0]); got[2] != "002_200nit" || got[3] != "003_300nit" {
		t.Errorf("display names = %v; want distinct shortened labels for 002/003", got)
	}
}

func TestDisplayNames_CollisionRestoresSegments(t *testing.T) {
	// Stripping the majority "CPD2691" segment would make the first
	// entry collide with the plain "001_100nit"; segments must be
	// restored until the labels differ.
	groups := GroupEntries([]BatEntry{
		{Name: "001_CPD2691_100nit"},
		{Name: "001_100nit"},
		{Name: "002_CPD2691_200nit"},
		{Name: "003_CPD2691_300nit"},
	})
	got := displayNames(groups[0])
	seen := make(map[string]bool)
	for _, name := range got {
		if seen[name] {
			t.Fatalf("duplicate display name %q in %v", name, got)
		}
		seen[name] = true
	}
	if !seen["001_CPD2691_100nit"] || !seen["001_100nit"] {
		t.Errorf("display names = %v; want both 001 variants distinguishable", got)
	}
}

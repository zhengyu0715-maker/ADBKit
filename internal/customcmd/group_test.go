package customcmd

import (
	"reflect"
	"testing"
)

func TestGroupKeyFor(t *testing.T) {
	cases := map[string]string{
		"2000nit HBM":                "nit",
		"51.2nit":                    "nit",
		"1nit":                       "nit",
		"165hz":                      "hz",
		"类DC 165hz":                  "类DC",
		"类DC 1hz 1+18":               "类DC",
		"AOD 120hz 1+6---150nit - 副本": "AOD",
		"OD ON":                      "OD",
		"OD OFF":                     "OD",
		"peak on 20%":                "peak",
		"peak off":                   "peak",
		"刷新率开关":                      "其他",
		"800":                        "其他",
		"brightness":                 "其他",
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

	if got, want := entryNames(byGroup["nit"]), []string{"2000nit HBM", "800nit", "51.2nit", "1nit"}; !reflect.DeepEqual(got, want) {
		t.Errorf("nit order = %v; want %v", got, want)
	}
	if got, want := entryNames(byGroup["类DC"]), []string{"类DC 165hz", "类DC 60hz", "类DC 1hz 1+18"}; !reflect.DeepEqual(got, want) {
		t.Errorf("类DC order = %v; want %v", got, want)
	}
	if got, want := entryNames(byGroup["peak"]), []string{"peak on 20%", "peak on 1%", "peak off"}; !reflect.DeepEqual(got, want) {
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

package solution

import (
	"reflect"
	"testing"
)

func TestTallyCountsRepeatedWords(t *testing.T) {
	counts := Tally([]string{"oak", "elm", "oak", "ash", "oak"})
	want := map[string]int{"oak": 3, "elm": 1, "ash": 1}
	if !reflect.DeepEqual(counts, want) {
		t.Errorf("Tally = %v; want %v", counts, want)
	}
}

func TestTallyOfAnEmptyListIsEmpty(t *testing.T) {
	if n := len(Tally(nil)); n != 0 {
		t.Errorf("Tally(nil) has %d keys; want 0", n)
	}
}

func TestTallyKeepsDifferentCasesApart(t *testing.T) {
	counts := Tally([]string{"Oak", "oak"})
	if counts["Oak"] != 1 || counts["oak"] != 1 {
		t.Errorf("Tally = %v; want Oak 1 and oak 1", counts)
	}
}

func TestGroupPutsEachWordUnderItsLength(t *testing.T) {
	groups := GroupByLength([]string{"oak", "pine", "elm", "fir", "birch"})
	want := map[int][]string{
		3: {"oak", "elm", "fir"},
		4: {"pine"},
		5: {"birch"},
	}
	if !reflect.DeepEqual(groups, want) {
		t.Errorf("GroupByLength = %v; want %v", groups, want)
	}
}

func TestGroupOfAnEmptyListIsEmpty(t *testing.T) {
	if n := len(GroupByLength(nil)); n != 0 {
		t.Errorf("GroupByLength(nil) has %d keys; want 0", n)
	}
}

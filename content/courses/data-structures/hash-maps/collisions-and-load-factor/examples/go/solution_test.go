package solution

import "testing"

func TestGetReturnsTheStoredValue(t *testing.T) {
	table := NewTable(8)
	table.Put("cat", 1)
	table.Put("dog", 2)
	if v, ok := table.Get("cat"); !ok || v != 1 {
		t.Errorf("Get(cat) = %d, %v; want 1, true", v, ok)
	}
	if v, ok := table.Get("dog"); !ok || v != 2 {
		t.Errorf("Get(dog) = %d, %v; want 2, true", v, ok)
	}
}

func TestGetMissesOnAnEmptyTable(t *testing.T) {
	table := NewTable(8)
	if v, ok := table.Get("cat"); ok || v != 0 {
		t.Errorf("Get(cat) = %d, %v; want 0, false", v, ok)
	}
}

func TestGetWalksAChain(t *testing.T) {
	table := NewTable(1)
	table.Put("cat", 1)
	table.Put("dog", 2)
	table.Put("elk", 3)
	if v, ok := table.Get("elk"); !ok || v != 3 {
		t.Errorf("Get(elk) = %d, %v; want 3, true", v, ok)
	}
	if n := len(table.buckets[0]); n != 3 {
		t.Errorf("bucket holds %d entries; want 3", n)
	}
}

func TestGetMissesAKeyNotInTheChain(t *testing.T) {
	table := NewTable(1)
	table.Put("cat", 1)
	table.Put("dog", 2)
	if v, ok := table.Get("owl"); ok || v != 0 {
		t.Errorf("Get(owl) = %d, %v; want 0, false", v, ok)
	}
}

func TestPutReplacesAnExistingKey(t *testing.T) {
	table := NewTable(8)
	table.Put("cat", 1)
	table.Put("cat", 5)
	if v, ok := table.Get("cat"); !ok || v != 5 {
		t.Errorf("Get(cat) = %d, %v; want 5, true", v, ok)
	}
	total := 0
	for _, bucket := range table.buckets {
		total += len(bucket)
	}
	if total != 1 {
		t.Errorf("table holds %d entries; want 1", total)
	}
}

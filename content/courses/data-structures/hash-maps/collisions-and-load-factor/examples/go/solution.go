package solution

import "hash/fnv"

type entry struct {
	key   string
	value int
}

type Table struct {
	buckets [][]entry
}

func NewTable(size int) *Table {
	return &Table{buckets: make([][]entry, size)}
}

func hash(key string) uint32 {
	h := fnv.New32a()
	h.Write([]byte(key))
	return h.Sum32()
}

func (t *Table) Put(key string, value int) {
	i := hash(key) % uint32(len(t.buckets))
	for j, e := range t.buckets[i] {
		if e.key == key {
			t.buckets[i][j].value = value
			return
		}
	}
	t.buckets[i] = append(t.buckets[i], entry{key, value})
}

// region show
// look up a key in a table that uses chaining
// (hash is your own func(string) uint32)
func (t *Table) Get(key string) (int, bool) {
	bucket := t.buckets[hash(key)%uint32(len(t.buckets))]
	for _, e := range bucket {
		if e.key == key {
			return e.value, true
		}
	}
	return 0, false
}

// endregion

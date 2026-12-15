package solution

import (
	"strings"
	"testing"
)

var longKey = strings.Repeat("z", 200)

const longKeyHash uint32 = 723260672

func TestHashIsTheSameEveryTime(t *testing.T) {
	if HashKey("ab") != HashKey("ab") {
		t.Error("HashKey(ab) changed between calls")
	}
}

func TestHashOfAnEmptyKeyIsZero(t *testing.T) {
	if got := HashKey(""); got != 0 {
		t.Errorf("HashKey(empty) = %d; want 0", got)
	}
}

func TestHashMatchesTheWorkedValues(t *testing.T) {
	want := map[string]uint32{"a": 97, "ab": 3105, "ba": 3135}
	for key, value := range want {
		if got := HashKey(key); got != value {
			t.Errorf("HashKey(%s) = %d; want %d", key, got, value)
		}
	}
}

func TestLongKeyStaysInRange(t *testing.T) {
	// A uint32 is always in range, so the pinned value is the real check.
	if got := HashKey(longKey); got != longKeyHash {
		t.Errorf("HashKey(long key) = %d; want %d", got, longKeyHash)
	}
	if got := HashKey("zzzzzz"); got != 3609181632 { // the top bit is set
		t.Errorf("HashKey(zzzzzz) = %d; want 3609181632", got)
	}
}

func TestBucketLandsInsideTheTable(t *testing.T) {
	if got := BucketOf("ab", 8); got != 1 {
		t.Errorf("BucketOf(ab, 8) = %d; want 1", got)
	}
	if got := BucketOf("ba", 8); got != 7 {
		t.Errorf("BucketOf(ba, 8) = %d; want 7", got)
	}
	if got := BucketOf("zebra", 1); got != 0 {
		t.Errorf("BucketOf(zebra, 1) = %d; want 0", got)
	}
	if got := BucketOf("zzzzzz", 5); got != 2 {
		t.Errorf("BucketOf(zzzzzz, 5) = %d; want 2", got)
	}
	for size := 1; size <= 16; size++ {
		for _, key := range []string{"", "a", "ab", "ba", "zebra", "zzzzzz", longKey} {
			if got := BucketOf(key, size); got < 0 || got >= size {
				t.Errorf("BucketOf(%q, %d) = %d; want 0 to %d", key, size, got, size-1)
			}
		}
	}
}

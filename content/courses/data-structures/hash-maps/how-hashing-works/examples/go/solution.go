package solution

// region show
// turn a key into a whole number, then into a bucket index
func HashKey(key string) uint32 {
	var h uint32
	for i := 0; i < len(key); i++ {
		h = h*31 + uint32(key[i]) // a uint32 wraps around by itself
	}
	return h
}

func BucketOf(key string, size int) int {
	return int(HashKey(key) % uint32(size))
}

// endregion

package solution

// region show
// count how often each word appears
func Tally(words []string) map[string]int {
	counts := map[string]int{}
	for _, word := range words {
		counts[word]++
	}
	return counts
}

// group words by their length
func GroupByLength(words []string) map[int][]string {
	groups := map[int][]string{}
	for _, word := range words {
		groups[len(word)] = append(groups[len(word)], word)
	}
	return groups
}

// endregion

// region show
// count how often each word appears
function tally(words) {
  const counts = new Map();
  for (const word of words) {
    counts.set(word, (counts.get(word) ?? 0) + 1);
  }
  return counts;
}

// group words by their length
function groupByLength(words) {
  const groups = new Map();
  for (const word of words) {
    if (!groups.has(word.length)) groups.set(word.length, []);
    groups.get(word.length).push(word);
  }
  return groups;
}
// endregion

export { tally, groupByLength };

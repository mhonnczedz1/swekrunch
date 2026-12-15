from solution import group_by_length, tally


def test_tally_counts_repeated_words():
    counts = tally(["oak", "elm", "oak", "ash", "oak"])
    assert counts == {"oak": 3, "elm": 1, "ash": 1}
    assert len(counts) == 3


def test_tally_of_an_empty_list_is_empty():
    assert tally([]) == {}


def test_tally_keeps_different_cases_apart():
    counts = tally(["Oak", "oak"])
    assert counts["Oak"] == 1
    assert counts["oak"] == 1


def test_group_puts_each_word_under_its_length():
    groups = group_by_length(["oak", "pine", "elm", "fir", "birch"])
    assert groups[3] == ["oak", "elm", "fir"]
    assert groups[4] == ["pine"]
    assert groups[5] == ["birch"]


def test_group_of_an_empty_list_is_empty():
    assert group_by_length([]) == {}

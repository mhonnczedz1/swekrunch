from solution import bucket_of, hash_key

LONG_KEY = "z" * 200
LONG_KEY_HASH = 723260672


def test_hash_is_the_same_every_time():
    assert hash_key("ab") == hash_key("ab")


def test_hash_of_an_empty_key_is_zero():
    assert hash_key("") == 0


def test_hash_matches_the_worked_values():
    assert hash_key("a") == 97
    assert hash_key("ab") == 3105
    assert hash_key("ba") == 3135


def test_long_key_stays_in_range():
    value = hash_key(LONG_KEY)
    assert 0 <= value < 2**32
    assert value == LONG_KEY_HASH
    assert hash_key("zzzzzz") == 3609181632  # the top bit is set


def test_bucket_lands_inside_the_table():
    assert bucket_of("ab", 8) == 1
    assert bucket_of("ba", 8) == 7
    assert bucket_of("zebra", 1) == 0
    assert bucket_of("zzzzzz", 5) == 2
    for size in range(1, 17):
        for key in ["", "a", "ab", "ba", "zebra", "zzzzzz", LONG_KEY]:
            assert 0 <= bucket_of(key, size) < size

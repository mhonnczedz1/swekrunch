from solution import Table, get, put


def test_get_returns_the_stored_value():
    table = Table(8)
    put(table, "cat", 1)
    put(table, "dog", 2)
    assert get(table, "cat") == 1
    assert get(table, "dog") == 2


def test_get_misses_on_an_empty_table():
    table = Table(8)
    assert get(table, "cat") is None


def test_get_walks_a_chain():
    table = Table(1)
    put(table, "cat", 1)
    put(table, "dog", 2)
    put(table, "elk", 3)
    assert get(table, "elk") == 3
    assert len(table.buckets[0]) == 3


def test_get_misses_a_key_not_in_the_chain():
    table = Table(1)
    put(table, "cat", 1)
    put(table, "dog", 2)
    assert get(table, "owl") is None


def test_put_replaces_an_existing_key():
    table = Table(8)
    put(table, "cat", 1)
    put(table, "cat", 5)
    assert get(table, "cat") == 5
    assert sum(len(bucket) for bucket in table.buckets) == 1

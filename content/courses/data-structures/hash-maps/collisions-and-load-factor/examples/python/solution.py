class Table:
    def __init__(self, size=8):
        self.buckets = [[] for _ in range(size)]


def put(table, key, value):
    bucket = table.buckets[hash(key) % len(table.buckets)]
    for i, (k, _) in enumerate(bucket):
        if k == key:
            bucket[i] = (key, value)
            return
    bucket.append((key, value))


# region show
# look up a key in a table that uses chaining
def get(table, key):
    bucket = table.buckets[hash(key) % len(table.buckets)]
    for k, v in bucket:
        if k == key:
            return v
    return None
# endregion

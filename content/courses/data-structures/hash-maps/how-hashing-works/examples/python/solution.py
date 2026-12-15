# region show
# turn a key into a whole number, then into a bucket index
def hash_key(key):
    h = 0
    for ch in key:
        h = (h * 31 + ord(ch)) % 2**32
    return h


def bucket_of(key, size):
    return hash_key(key) % size
# endregion

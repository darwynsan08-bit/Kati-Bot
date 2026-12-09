
'use strict';

/**
 * In-memory TTL/LRU cache.
 * Used to avoid repeated MongoDB reads for frequently accessed bot users.
 */
class MemoryCache {
    constructor({ ttl = 30_000, max = 5_000 } = {}) {
        this.ttl = ttl;
        this.max = max;
        this.store = new Map();
    }

    get(key) {
        key = String(key);
        const item = this.store.get(key);

        if (!item) return undefined;

        if (item.expiresAt <= Date.now()) {
            this.store.delete(key);
            return undefined;
        }

        // Refresh LRU order.
        this.store.delete(key);
        this.store.set(key, item);

        return item.value;
    }

    set(key, value) {
        key = String(key);
        this.store.delete(key);

        while (this.store.size >= this.max) {
            const oldestKey = this.store.keys().next().value;

            if (oldestKey === undefined) break;

            this.store.delete(oldestKey);
        }

        this.store.set(key, {
            value,
            expiresAt: Date.now() + this.ttl
        });

        return value;
    }

    delete(key) {
        return this.store.delete(String(key));
    }

    clear() {
        this.store.clear();
    }

    get size() {
        return this.store.size;
    }
}

module.exports = MemoryCache;

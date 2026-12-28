import { describe, expect, it } from "vitest";
import { ThumbCache } from "./thumbCache";

function fakeFetcher() {
	let calls = 0;
	let failuresLeft = 0;
	const fetch = (key: string): Promise<string> => {
		calls++;
		if (failuresLeft > 0) {
			failuresLeft--;
			return Promise.reject(new Error("gone"));
		}
		return Promise.resolve(`thumb:${key}`);
	};
	return {
		fetch,
		calls: () => calls,
		failNext: (count = 1) => {
			failuresLeft += count;
		},
	};
}

/** Fetcher whose promises the test resolves manually, in call order. */
function deferredFetcher() {
	const calls: {
		key: string;
		resolve: (url: string) => void;
		reject: (error: Error) => void;
	}[] = [];
	const fetch = (key: string): Promise<string> =>
		new Promise((resolve, reject) => {
			calls.push({ key, resolve, reject });
		});
	return { fetch, calls };
}

describe("ThumbCache", () => {
	it("dedupes concurrent requests for the same key into one fetch", async () => {
		const fake = fakeFetcher();
		const cache = new ThumbCache(fake.fetch);
		const [a, b] = await Promise.all([cache.get("k1"), cache.get("k1")]);
		expect(a).toBe("thumb:k1");
		expect(b).toBe("thumb:k1");
		expect(fake.calls()).toBe(1);
	});

	it("serves resolved URLs from cache without refetching", async () => {
		const fake = fakeFetcher();
		const cache = new ThumbCache(fake.fetch);
		expect(cache.peek("k1")).toBeNull();
		await expect(cache.get("k1")).resolves.toBe("thumb:k1");
		expect(cache.peek("k1")).toBe("thumb:k1");
		await expect(cache.get("k1")).resolves.toBe("thumb:k1");
		expect(fake.calls()).toBe(1);
	});

	it("does not cache failures: the next request retries", async () => {
		const fake = fakeFetcher();
		const cache = new ThumbCache(fake.fetch);
		fake.failNext();
		await expect(cache.get("k1")).rejects.toThrow("gone");
		expect(cache.peek("k1")).toBeNull();
		await expect(cache.get("k1")).resolves.toBe("thumb:k1");
		expect(fake.calls()).toBe(2);
	});

	it("keeps keys independent", async () => {
		const fake = fakeFetcher();
		const cache = new ThumbCache(fake.fetch);
		await Promise.all([cache.get("a"), cache.get("b")]);
		expect(fake.calls()).toBe(2);
		expect(cache.peek("a")).toBe("thumb:a");
		expect(cache.peek("b")).toBe("thumb:b");
	});

	it("prefetch shares in-flight work with get and swallows failures", async () => {
		const fake = fakeFetcher();
		const cache = new ThumbCache(fake.fetch);
		cache.prefetch(["k1", "k1"]);
		await expect(cache.get("k1")).resolves.toBe("thumb:k1");
		expect(fake.calls()).toBe(1);

		fake.failNext();
		cache.prefetch(["bad"]);
		await new Promise((resolve) => setTimeout(resolve, 0));
		await expect(cache.get("bad")).resolves.toBe("thumb:bad");
		expect(fake.calls()).toBe(3);
	});

	it("invalidate drops the resolved entry so the next get refetches", async () => {
		const fake = fakeFetcher();
		const cache = new ThumbCache(fake.fetch);
		await expect(cache.get("k1")).resolves.toBe("thumb:k1");
		cache.invalidate("k1");
		expect(cache.peek("k1")).toBeNull();
		await expect(cache.get("k1")).resolves.toBe("thumb:k1");
		expect(fake.calls()).toBe(2);
	});

	it("invalidate during in-flight orphans the fetch without poisoning the next caller", async () => {
		const deferred = deferredFetcher();
		const cache = new ThumbCache(deferred.fetch);
		const first = cache.get("k1");
		cache.invalidate("k1");
		const second = cache.get("k1");
		expect(deferred.calls).toHaveLength(2);

		// The orphaned fetch still resolves for its own caller, but must not
		// resurrect the cache entry or evict the newer in-flight fetch.
		deferred.calls[0].resolve("thumb:old");
		await expect(first).resolves.toBe("thumb:old");
		expect(cache.peek("k1")).toBeNull();

		deferred.calls[1].resolve("thumb:new");
		await expect(second).resolves.toBe("thumb:new");
		expect(cache.peek("k1")).toBe("thumb:new");
		await expect(cache.get("k1")).resolves.toBe("thumb:new");
		expect(deferred.calls).toHaveLength(2);
	});

	it("invalidateAll drops every resolved entry", async () => {
		const fake = fakeFetcher();
		const cache = new ThumbCache(fake.fetch);
		await Promise.all([cache.get("a"), cache.get("b")]);
		cache.invalidateAll();
		expect(cache.peek("a")).toBeNull();
		expect(cache.peek("b")).toBeNull();
		await cache.get("a");
		expect(fake.calls()).toBe(3);
	});
});

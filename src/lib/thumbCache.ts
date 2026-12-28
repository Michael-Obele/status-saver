import { bridge } from "#lib/native";

/** Resolves a status key to a thumbnail URL, generating it natively if needed. */
export type ThumbnailFetcher = (key: string) => Promise<string>;

/**
 * Session-wide thumbnail cache: concurrent requests for one key share a
 * single fetch, resolved URLs are reused across remounts, and failures are
 * never cached (the next request retries).
 */
export class ThumbCache {
	private resolved = new Map<string, string>();
	private inFlight = new Map<string, Promise<string>>();
	// Bumped by invalidate(): orphaned fetches from before the invalidation
	// must neither resurrect the resolved entry nor evict the newer fetch.
	private generations = new Map<string, number>();

	constructor(private fetch: ThumbnailFetcher) {}

	/** Already-resolved URL for [key], or null. Never starts a fetch. */
	peek(key: string): string | null {
		return this.resolved.get(key) ?? null;
	}

	get(key: string): Promise<string> {
		const hit = this.resolved.get(key);
		if (hit !== undefined) return Promise.resolve(hit);
		const pending = this.inFlight.get(key);
		if (pending) return pending;
		const generation = this.generations.get(key) ?? 0;
		const current = () => (this.generations.get(key) ?? 0) === generation;
		const promise = this.fetch(key)
			.then((url) => {
				if (current()) this.resolved.set(key, url);
				return url;
			})
			.finally(() => {
				if (current()) this.inFlight.delete(key);
			});
		this.inFlight.set(key, promise);
		return promise;
	}

	/**
	 * Drops [key]'s resolved + in-flight entries (e.g. its file was cleared
	 * natively). The next get() starts a fresh fetch; any fetch already in
	 * flight is orphaned and cannot repopulate the cache.
	 */
	invalidate(key: string): void {
		this.generations.set(key, (this.generations.get(key) ?? 0) + 1);
		this.resolved.delete(key);
		this.inFlight.delete(key);
	}

	/** invalidate() for every known key (native cache was cleared wholesale). */
	invalidateAll(): void {
		for (const key of new Set([...this.resolved.keys(), ...this.inFlight.keys()])) {
			this.invalidate(key);
		}
	}

	/** Fire-and-forget warm-up; failures are dropped and retried on demand. */
	prefetch(keys: readonly string[]): void {
		for (const key of keys) void this.get(key).catch(() => {});
	}
}

/** The one shared instance, wired to the same bridge the session exposes. */
export const thumbCache = new ThumbCache((key) =>
	bridge.getThumbnail({ key }).then((result) => result.url),
);

import type { StatusItem, StatusKind } from './types';

const DAY = 86_400_000;

/** Effective expiry: explicit expiresAt, else modifiedAt + 24h (the native derivation). */
export function statusExpiry(item: StatusItem): number {
	return item.expiresAt ?? item.modifiedAt + DAY;
}

/** New = discovered unseen and still within its lifetime. */
export function isNewStatus(
	item: StatusItem,
	unseenKeys: ReadonlySet<string>,
	now = Date.now(),
): boolean {
	return unseenKeys.has(item.key) && statusExpiry(item) > now;
}

/** The subset of [items] that shows "New": unseen and unexpired at [now]. */
export function newKeysForItems(
	items: readonly StatusItem[],
	unseenKeys: Iterable<string>,
	now = Date.now(),
): Set<string> {
	const unseen =
		unseenKeys instanceof Set ? unseenKeys : new Set(unseenKeys);
	return new Set(
		items.filter((item) => isNewStatus(item, unseen, now)).map((i) => i.key),
	);
}

export function kindLabel(kind: StatusKind): string {
	switch (kind) {
		case 'image':
			return 'Photo';
		case 'video':
			return 'Video';
		case 'audio':
			return 'Voice note';
		default:
			return 'File';
	}
}

export function kindArticle(kind: StatusKind): string {
	switch (kind) {
		case 'image':
			return 'Photo status';
		case 'video':
			return 'Video status';
		case 'audio':
			return 'Voice status';
		default:
			return 'Status file';
	}
}

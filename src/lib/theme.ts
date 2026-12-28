import { browser } from "$app/env";
import { BASELINE_SEED } from "material/core/theme";
import { applyScheme, createScheme, tonalSpot, type SchemeMode } from "material/theme";

const STORAGE_KEY = "status-saver:accent-seed";
const HEX = /^#[0-9a-f]{6}$/i;

export const FALLBACK_SEED = BASELINE_SEED;

export function normalizeSeed(value: unknown): string | null {
	if (typeof value !== "string") return null;
	const trimmed = value.trim();
	if (!HEX.test(trimmed)) return null;
	return `#${trimmed.slice(1).toUpperCase()}`;
}

export function readStoredSeed(): string | null {
	if (!browser) return null;
	try {
		return normalizeSeed(localStorage.getItem(STORAGE_KEY));
	} catch {
		return null;
	}
}

export function storeSeed(seed: string): void {
	if (!browser) return;
	try {
		localStorage.setItem(STORAGE_KEY, seed);
	} catch {
		// A disabled store still gets the live theme for this session.
	}
}

/** Applies the phone's seed as a Material scheme; inline tokens follow light/dark. */
export function applyAppTheme(seed: string, mode: SchemeMode): void {
	if (!browser) return;
	const safe = normalizeSeed(seed) ?? FALLBACK_SEED;
	const scheme = createScheme(safe, { variant: tonalSpot, mode });
	applyScheme(scheme, document.documentElement);
}

export function applyInitialTheme(mode: SchemeMode): void {
	applyAppTheme(readStoredSeed() ?? FALLBACK_SEED, mode);
}

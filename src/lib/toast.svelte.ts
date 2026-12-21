/**
 * Toasts via svelte-sonner (rendered by <Toaster /> in the root layout).
 *
 * MUST be verified painting in the Capacitor WebView on a real device: the
 * 2026-12-08 failure that prompted the old in-repo Snackbar store was Sonner
 * never painting reliably there. This file is the single adapt point — if it
 * regresses, swap this re-export back to a local store with the same shape
 * (callable `toast` + success/info/warning/error/message/dismiss, options
 * { description, action: { label, onClick }, duration }) and no call site
 * changes. Sonner's action shape already matches that, so no wrapper needed.
 */

export { toast } from "svelte-sonner";

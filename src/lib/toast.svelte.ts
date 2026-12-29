export interface ToastAction {
	label: string;
	onClick: () => void;
}

export interface ToastOptions {
	description?: string;
	duration?: number;
	action?: ToastAction;
}

export interface ToastEntry {
	id: number;
	message: string;
	description?: string;
	duration: number;
	action?: ToastAction;
}

export const toastState = $state<{ items: ToastEntry[] }>({ items: [] });

let nextId = 0;

function add(message: string, options: ToastOptions = {}): number {
	const id = ++nextId;
	toastState.items.push({
		id,
		message,
		description: options.description,
		duration: options.duration ?? 1000,
		action: options.action,
	});
	return id;
}

function dismiss(id?: number): void {
	if (id === undefined) toastState.items = [];
	else toastState.items = toastState.items.filter((entry) => entry.id !== id);
}

export const toast = Object.assign(add, {
	success: add,
	info: add,
	warning: add,
	error: add,
	message: add,
	dismiss,
});

const SAVE_NOTIFICATIONS_KEY = "status-saver:save-notifications";

/** In-app "saved" popup pref, default on. Failure toasts never consult this. */
export function saveNotificationsEnabled(): boolean {
	try {
		return localStorage.getItem(SAVE_NOTIFICATIONS_KEY) !== "off";
	} catch {
		return true;
	}
}

export function setSaveNotificationsEnabled(enabled: boolean): void {
	try {
		localStorage.setItem(SAVE_NOTIFICATIONS_KEY, enabled ? "on" : "off");
	} catch {
		// Persisting a popup pref is a nicety, not a requirement.
	}
}

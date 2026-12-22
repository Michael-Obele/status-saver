import { goto } from "$app/navigation";
import { bridge } from "#lib/native";
import { MockStatusVault, type MockFailureMethod } from "#lib/native/mock";
import { toast } from "#lib/toast.svelte";

/**
 * Dev-only browser API. Nothing here runs unless imported, and
 * installDevTriggers only attaches it in development builds.
 */

export type ToastDemoKind = "default" | "success" | "info" | "warning" | "error";

export interface StatusSaverDevApi {
  seedDemo(options?: {
    savedCount?: number;
    statuses?: boolean;
  }): Promise<{ saved: number; statuses: number } | null>;
  resetDemo(): Promise<void>;
  showToast(
    kind?: ToastDemoKind,
    options?: { long?: boolean; action?: boolean },
  ): void;
  failNext(method: MockFailureMethod, code?: string): boolean;
  navigate(path: string): Promise<void>;
  reload(page?: string): void;
  info(): {
    dev: boolean;
    path: string;
    mock: boolean;
    counts: { saved: number; statuses: number };
  };
}

declare global {
  interface Window {
    __statusSaver?: StatusSaverDevApi;
  }
}

const MESSAGES: Record<ToastDemoKind, string> = {
  default: "Dev toast",
  success: "Saved 3 statuses",
  info: "Already saved",
  warning: "Quiet hours start now",
  error: "2 statuses could not be saved",
};

const ERROR_DESCRIPTION = "Storage is full. Free up some space, then try again.";
const ALBUM_DESCRIPTION = "Pictures/Status Saver";
const LONG_DESCRIPTION =
  "WhatsApp deletes statuses after 24 hours. Open the folder to check them before they are gone. Saved copies stay on this phone.";

function showToast(
  kind: ToastDemoKind = "default",
  options: { long?: boolean; action?: boolean } = {},
): void {
  const description = options.long
    ? LONG_DESCRIPTION
    : kind === "error"
      ? ERROR_DESCRIPTION
      : ALBUM_DESCRIPTION;
  const config: {
    description: string;
    duration: number;
    action?: { label: string; onClick: () => void };
  } = { description, duration: 7000 };
  if (options.action) {
    config.action = {
      label: "Open",
      onClick: () => toast.info("Opened Pictures/Status Saver"),
    };
  }
  switch (kind) {
    case "success":
      toast.success(MESSAGES.success, config);
      break;
    case "info":
      toast.info(MESSAGES.info, config);
      break;
    case "warning":
      toast.warning(MESSAGES.warning, config);
      break;
    case "error":
      toast.error(MESSAGES.error, config);
      break;
    default:
      toast(MESSAGES.default, config);
      break;
  }
}

export function getDevApi(): StatusSaverDevApi {
  return {
    async seedDemo(options) {
      if (!(bridge instanceof MockStatusVault)) return null;
      return bridge.seedDemo(options);
    },
    async resetDemo() {
      if (bridge instanceof MockStatusVault) bridge.reset();
    },
    showToast,
    failNext(method, code) {
      if (!(bridge instanceof MockStatusVault)) return false;
      bridge.devFailNext(method, code);
      return true;
    },
    async navigate(path) {
      if (!path.startsWith("/") || path.startsWith("//")) {
        throw new Error(`navigate: "${path}" is not an internal path`);
      }
      await goto(path);
    },
    reload(page) {
      if (typeof window === "undefined") return;
      window.location.assign(page ?? window.location.pathname);
    },
    info() {
      return {
        dev: import.meta.env.DEV,
        path: typeof location === "undefined" ? "" : location.pathname,
        mock: bridge instanceof MockStatusVault,
        counts:
          bridge instanceof MockStatusVault
            ? bridge.devCounts()
            : { saved: 0, statuses: 0 },
      };
    },
  };
}

export function installDevTriggers(): void {
  if (!import.meta.env.DEV) return;
  if (typeof window === "undefined") return;
  window.__statusSaver = getDevApi();
}

import type { ApiSettings, QuotaState, UserSession } from "@/types";

const KEYS = {
  USER: "affistyle_user_v1",
  SETTINGS: "affistyle_api_settings_v1",
  QUOTA: "affistyle_quota_v1",
} as const;

export const DEFAULT_API_SETTINGS: ApiSettings = {
  activeTikTokProvider: "kalodata",
  dailyCacheEnabled: true,
  kalodataKey: "",
  kalodataProductEndpoint:
    "https://www.kalodata.com/openapi/v1/tiktok/product/rank",
  kalodataHeaderMode: "secret-key",
  kalodataCustomHeaderName: "",
  echotikKey: "",
  fastmossKey: "",
  apifyKey: "",

  aiAutoFallback: true,
  aiFallbackOrder: ["gemini", "groq", "openrouter", "claude", "openai"],
  geminiKey: "",
  groqKey: "",
  openrouterKey: "",
  claudeKey: "",
  openaiKey: "",

  defaultVideoEngine: "fal",
  falKey: "",
  falModel: "kling-avatar",
  veoKey: "",

  telegramBotToken: "",
  telegramChatId: "",
};

function isBrowser(): boolean {
  return typeof window !== "undefined";
}

function getTodayKey(): string {
  return new Date().toISOString().slice(0, 10);
}

// --- User Session ---
export function getUserSession(): UserSession | null {
  if (!isBrowser()) return null;
  try {
    const raw = window.localStorage.getItem(KEYS.USER);
    if (!raw) return null;
    return JSON.parse(raw) as UserSession;
  } catch {
    return null;
  }
}

export function saveUserSession(session: UserSession): void {
  if (!isBrowser()) return;
  window.localStorage.setItem(KEYS.USER, JSON.stringify(session));
}

export function clearUserSession(): void {
  if (!isBrowser()) return;
  window.localStorage.removeItem(KEYS.USER);
}

// --- API Settings (obfuscated base64 in localStorage so not raw plaintext) ---
function encodePayload(obj: ApiSettings): string {
  const json = JSON.stringify(obj);
  const bytes = new TextEncoder().encode(json);
  let binary = "";
  bytes.forEach((b) => {
    binary += String.fromCharCode(b);
  });
  return `v1:${btoa(binary)}`;
}

function decodePayload(raw: string): Partial<ApiSettings> | null {
  try {
    if (raw.startsWith("v1:")) {
      const binary = atob(raw.slice(3));
      const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
      const json = new TextDecoder().decode(bytes);
      return JSON.parse(json) as Partial<ApiSettings>;
    }
    return JSON.parse(raw) as Partial<ApiSettings>;
  } catch {
    return null;
  }
}

export function getApiSettings(): ApiSettings {
  if (!isBrowser()) return { ...DEFAULT_API_SETTINGS };
  const raw = window.localStorage.getItem(KEYS.SETTINGS);
  if (!raw) return { ...DEFAULT_API_SETTINGS };
  const parsed = decodePayload(raw);
  if (!parsed) return { ...DEFAULT_API_SETTINGS };
  return {
    ...DEFAULT_API_SETTINGS,
    ...parsed,
    aiFallbackOrder:
      Array.isArray(parsed.aiFallbackOrder) && parsed.aiFallbackOrder.length > 0
        ? parsed.aiFallbackOrder
        : DEFAULT_API_SETTINGS.aiFallbackOrder,
  };
}

export function saveApiSettings(settings: ApiSettings): void {
  if (!isBrowser()) return;
  window.localStorage.setItem(KEYS.SETTINGS, encodePayload(settings));
}

// --- Daily Kalodata Quota ---
export function getQuotaState(): QuotaState {
  const today = getTodayKey();
  const fallback: QuotaState = {
    date: today,
    kalodataCallsUsed: 0,
    maxDaily: 100,
  };
  if (!isBrowser()) return fallback;
  try {
    const raw = window.localStorage.getItem(KEYS.QUOTA);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as QuotaState;
    if (parsed.date !== today) return fallback;
    return parsed;
  } catch {
    return fallback;
  }
}

export function incrementKalodataQuota(delta = 1): QuotaState {
  const current = getQuotaState();
  const updated: QuotaState = {
    ...current,
    kalodataCallsUsed: Math.min(current.maxDaily, current.kalodataCallsUsed + delta),
  };
  if (isBrowser()) {
    window.localStorage.setItem(KEYS.QUOTA, JSON.stringify(updated));
  }
  return updated;
}

export function countConfiguredKeys(settings: ApiSettings): {
  tiktok: number;
  ai: number;
  video: number;
  telegram: boolean;
} {
  const tiktok = [
    settings.kalodataKey,
    settings.echotikKey,
    settings.fastmossKey,
    settings.apifyKey,
  ].filter((k) => k.trim().length > 0).length;

  const ai = [
    settings.geminiKey,
    settings.groqKey,
    settings.openrouterKey,
    settings.claudeKey,
    settings.openaiKey,
  ].filter((k) => k.trim().length > 0).length;

  const video = [settings.falKey, settings.veoKey].filter(
    (k) => k.trim().length > 0
  ).length;

  const telegram =
    settings.telegramBotToken.trim().length > 0 &&
    settings.telegramChatId.trim().length > 0;

  return { tiktok, ai, video, telegram };
}

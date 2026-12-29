export type KdfStrength = 'standard' | 'high';
export type HistoryRetentionDays = 0 | 7 | 30 | 90;

export interface AppSettings {
  filenamePrefix: string;
  autoClearAfterDownload: boolean;
  kdfStrength: KdfStrength;
  showOutputPreview: boolean;
  historyRetentionDays: HistoryRetentionDays;
}

const STORAGE_KEY = 'stegovault_settings_v1';

const VALID_RETENTION: readonly HistoryRetentionDays[] = [0, 7, 30, 90];

export const DEFAULT_SETTINGS: AppSettings = {
  filenamePrefix: 'stegovault',
  autoClearAfterDownload: false,
  kdfStrength: 'standard',
  showOutputPreview: true,
  historyRetentionDays: 30,
};

export function loadSettings(): AppSettings {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<AppSettings>;
    const retention =
      typeof parsed.historyRetentionDays === 'number' &&
      VALID_RETENTION.includes(parsed.historyRetentionDays as HistoryRetentionDays)
        ? (parsed.historyRetentionDays as HistoryRetentionDays)
        : DEFAULT_SETTINGS.historyRetentionDays;

    return {
      filenamePrefix:
        typeof parsed.filenamePrefix === 'string' && parsed.filenamePrefix.trim().length > 0
          ? sanitizePrefix(parsed.filenamePrefix)
          : DEFAULT_SETTINGS.filenamePrefix,
      autoClearAfterDownload: Boolean(parsed.autoClearAfterDownload),
      kdfStrength: parsed.kdfStrength === 'high' ? 'high' : 'standard',
      showOutputPreview:
        typeof parsed.showOutputPreview === 'boolean'
          ? parsed.showOutputPreview
          : DEFAULT_SETTINGS.showOutputPreview,
      historyRetentionDays: retention,
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(settings: AppSettings): void {
  try {
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        ...settings,
        filenamePrefix: sanitizePrefix(settings.filenamePrefix),
      }),
    );
  } catch {
    // Ignore storage quota or private browsing errors gracefully.
  }
}

export function resetSettings(): AppSettings {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage errors gracefully.
  }
  return { ...DEFAULT_SETTINGS };
}

export function sanitizePrefix(input: string): string {
  const cleaned = input.trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 32);
  return cleaned || 'stegovault';
}

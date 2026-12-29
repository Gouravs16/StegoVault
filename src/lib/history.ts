import type { HistoryRetentionDays } from './settings';
import { sanitizeRecoveredFileName } from './stego';

export type HistoryOperation =
  | 'text_encode'
  | 'text_decode'
  | 'file_encode'
  | 'file_decode';

export type HistoryStatus = 'success' | 'failure';

/**
 * Strictly metadata-only activity record stored locally in IndexedDB.
 * NEVER includes secret messages, passwords, encryption keys, or decrypted content.
 */
export interface HistoryEventRecord {
  id: string;
  operation: HistoryOperation;
  status: HistoryStatus;
  timestamp: number;
  fileName?: string;
  reason?: string;
}

export interface RecordHistoryInput {
  operation: HistoryOperation;
  status: HistoryStatus;
  fileName?: string;
  reason?: string;
  timestamp?: number;
}

const DB_NAME = 'stegovault_history_db';
const DB_VERSION = 1;
const STORE_NAME = 'events';
const TIMESTAMP_INDEX = 'timestamp';
const DAY_MS = 24 * 60 * 60 * 1000;
const MAX_HISTORY_RECORDS = 500;
const MAX_REASON_LEN = 80;

// Short allowlisted labels prevent arbitrary user-entered secrets from ever being logged.
const SAFE_FAILURE_REASONS = new Set([
  'Invalid password or corrupted data',
  'Password required',
  'Image capacity exceeded',
  'Invalid or unsupported image',
  'Document size limit exceeded',
  'No hidden payload detected',
  'Unsupported file or payload',
  'Encoding failed',
  'Decoding failed',
]);

const OPERATION_LABELS: Record<string, string> = {
  text_encode: 'Text Encoding',
  text_decode: 'Text Decoding',
  file_encode: 'File Encoding',
  file_decode: 'File Decoding',
};

export function getOperationLabel(operation: HistoryOperation): string {
  return OPERATION_LABELS[operation] ?? 'Steganography Operation';
}

export function sanitizeFailureReason(raw?: string): string | undefined {
  if (!raw) return undefined;
  const trimmed = raw.trim().slice(0, MAX_REASON_LEN);
  if (SAFE_FAILURE_REASONS.has(trimmed)) {
    return trimmed;
  }
  const lower = trimmed.toLowerCase();
  if (lower.includes('password') || lower.includes('decryption failed')) {
    return 'Invalid password or corrupted data';
  }
  if (lower.includes('capacity') || lower.includes('too large')) {
    return 'Image capacity exceeded';
  }
  if (lower.includes('no valid stegovault') || lower.includes('no stegovault')) {
    return 'No hidden payload detected';
  }
  return 'Operation failed';
}

function createRecordId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

/**
 * Constructs a strictly sanitized, metadata-only record.
 * Guarantees no unexpected properties (such as message, password, or key) can enter IndexedDB.
 */
export function buildSafeHistoryRecord(input: RecordHistoryInput): HistoryEventRecord {
  const record: HistoryEventRecord = {
    id: createRecordId(),
    operation: input.operation,
    status: input.status,
    timestamp:
      typeof input.timestamp === 'number' && Number.isFinite(input.timestamp)
        ? input.timestamp
        : Date.now(),
  };

  if (typeof input.fileName === 'string' && input.fileName.trim().length > 0) {
    record.fileName = sanitizeRecoveredFileName(input.fileName);
  }

  if (input.status === 'failure' && input.reason) {
    record.reason = sanitizeFailureReason(input.reason);
  }

  return record;
}

export function isRecordExpired(
  timestamp: number,
  retentionDays: HistoryRetentionDays,
  now = Date.now(),
): boolean {
  if (retentionDays <= 0) return false;
  return now - timestamp > retentionDays * DAY_MS;
}

function openHistoryDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !window.indexedDB) {
      reject(new Error('IndexedDB is not available in this browser.'));
      return;
    }

    const request = window.indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, { keyPath: 'id' });
        store.createIndex(TIMESTAMP_INDEX, 'timestamp', { unique: false });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () =>
      reject(request.error ?? new Error('Could not open local activity history database.'));
  });
}

function awaitTx(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('IndexedDB transaction failed.'));
    tx.onabort = () => reject(tx.error ?? new Error('IndexedDB transaction aborted.'));
  });
}

export async function pruneExpiredHistory(retentionDays: HistoryRetentionDays): Promise<number> {
  if (retentionDays <= 0) return 0;

  try {
    const db = await openHistoryDb();
    const cutoff = Date.now() - retentionDays * DAY_MS;
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const index = store.index(TIMESTAMP_INDEX);
    const range = IDBKeyRange.upperBound(cutoff, true);
    let removed = 0;

    await new Promise<void>((resolve, reject) => {
      const cursorReq = index.openCursor(range);
      cursorReq.onsuccess = () => {
        const cursor = cursorReq.result;
        if (!cursor) {
          resolve();
          return;
        }
        cursor.delete();
        removed += 1;
        cursor.continue();
      };
      cursorReq.onerror = () => reject(cursorReq.error);
    });

    await awaitTx(tx);
    db.close();
    return removed;
  } catch {
    return 0;
  }
}

export async function recordHistoryEvent(
  input: RecordHistoryInput,
  retentionDays: HistoryRetentionDays = 30,
): Promise<HistoryEventRecord | null> {
  const safeRecord = buildSafeHistoryRecord(input);

  try {
    const db = await openHistoryDb();
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    store.put(safeRecord);

    // Keep total stored history bounded.
    const countReq = store.count();
    countReq.onsuccess = () => {
      const excess = countReq.result - MAX_HISTORY_RECORDS;
      if (excess > 0) {
        const index = store.index(TIMESTAMP_INDEX);
        let toRemove = excess;
        const cursorReq = index.openCursor(null, 'next');
        cursorReq.onsuccess = () => {
          const cursor = cursorReq.result;
          if (!cursor || toRemove <= 0) return;
          cursor.delete();
          toRemove -= 1;
          cursor.continue();
        };
      }
    };

    await awaitTx(tx);
    db.close();

    if (retentionDays > 0) {
      void pruneExpiredHistory(retentionDays);
    }

    return safeRecord;
  } catch {
    // Gracefully skip history recording when IndexedDB is blocked (e.g., strict private mode).
    return null;
  }
}

export async function listHistoryEvents(
  retentionDays: HistoryRetentionDays = 30,
): Promise<HistoryEventRecord[]> {
  if (retentionDays > 0) {
    await pruneExpiredHistory(retentionDays);
  }

  const db = await openHistoryDb();
  const tx = db.transaction(STORE_NAME, 'readonly');
  const store = tx.objectStore(STORE_NAME);
  const index = store.index(TIMESTAMP_INDEX);

  const items: HistoryEventRecord[] = await new Promise((resolve, reject) => {
    const result: HistoryEventRecord[] = [];
    const cursorReq = index.openCursor(null, 'prev');
    cursorReq.onsuccess = () => {
      const cursor = cursorReq.result;
      if (!cursor) {
        resolve(result);
        return;
      }
      result.push(cursor.value as HistoryEventRecord);
      cursor.continue();
    };
    cursorReq.onerror = () => reject(cursorReq.error);
  });

  await awaitTx(tx);
  db.close();
  return items;
}

export async function deleteHistoryEvent(id: string): Promise<void> {
  const db = await openHistoryDb();
  const tx = db.transaction(STORE_NAME, 'readwrite');
  tx.objectStore(STORE_NAME).delete(id);
  await awaitTx(tx);
  db.close();
}

export async function clearAllHistory(): Promise<void> {
  const db = await openHistoryDb();
  const tx = db.transaction(STORE_NAME, 'readwrite');
  tx.objectStore(STORE_NAME).clear();
  await awaitTx(tx);
  db.close();
}

export function formatHistoryTimestamp(timestamp: number): string {
  try {
    return new Intl.DateTimeFormat(undefined, {
      year: 'numeric',
      month: 'short',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    }).format(new Date(timestamp));
  } catch {
    return new Date(timestamp).toLocaleString();
  }
}

import {
  AlertCircle,
  CheckCircle2,
  Clock,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { StatusBanner } from '../components/StatusBanner';
import {
  clearAllHistory,
  deleteHistoryEvent,
  formatHistoryTimestamp,
  getOperationLabel,
  listHistoryEvents,
  type HistoryEventRecord,
} from '../lib/history';
import type { AppSettings, HistoryRetentionDays } from '../lib/settings';

interface HistoryPageProps {
  settings: AppSettings;
  onUpdateSettings: (next: AppSettings) => void;
}

type StatusFilter = 'all' | 'success' | 'failure';

const RETENTION_OPTIONS: { value: HistoryRetentionDays; label: string }[] = [
  { value: 7, label: '7 days' },
  { value: 30, label: '30 days' },
  { value: 90, label: '90 days' },
  { value: 0, label: 'Never' },
];

export function HistoryPage({ settings, onUpdateSettings }: HistoryPageProps) {
  const [events, setEvents] = useState<HistoryEventRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<StatusFilter>('all');
  const [confirmClear, setConfirmClear] = useState(false);
  const [notice, setNotice] = useState<{ tone: 'success' | 'error' | 'info'; message: string } | null>(
    null,
  );

  const loadRecords = useCallback(async () => {
    setLoading(true);
    try {
      const items = await listHistoryEvents(settings.historyRetentionDays);
      setEvents(items);
    } catch {
      setNotice({
        tone: 'error',
        message: 'Local IndexedDB history is unavailable in this browser session.',
      });
    } finally {
      setLoading(false);
    }
  }, [settings.historyRetentionDays]);

  useEffect(() => {
    void loadRecords();
  }, [loadRecords]);

  const filteredEvents = useMemo(() => {
    if (filter === 'all') return events;
    return events.filter((event) => event.status === filter);
  }, [events, filter]);

  const handleDeleteOne = async (id: string) => {
    try {
      await deleteHistoryEvent(id);
      setEvents((prev) => prev.filter((item) => item.id !== id));
      setNotice({ tone: 'success', message: 'Record deleted from local history.' });
    } catch {
      setNotice({ tone: 'error', message: 'Could not delete the selected record.' });
    }
  };

  const handleClearAll = async () => {
    try {
      await clearAllHistory();
      setEvents([]);
      setConfirmClear(false);
      setNotice({ tone: 'success', message: 'All local activity history has been cleared.' });
    } catch {
      setNotice({ tone: 'error', message: 'Could not clear local history.' });
    }
  };

  const handleRetentionChange = (days: HistoryRetentionDays) => {
    onUpdateSettings({ ...settings, historyRetentionDays: days });
    setNotice({
      tone: 'info',
      message:
        days === 0
          ? 'Automatic expiration disabled. Records stay until you clear them.'
          : `Records older than ${days} days are automatically removed.`,
    });
  };

  return (
    <div className="mx-auto max-w-6xl px-5 pt-10 pb-8 sm:px-8 animate-vault-in">
      <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-end">
        <div className="max-w-2xl">
          <p className="text-xs font-medium text-[#c4b5fd]">
            Stored locally in IndexedDB · Metadata only
          </p>
          <h1 className="mt-2 font-display text-3xl font-extrabold tracking-tight text-[#e6edf6] sm:text-4xl">
            Local Activity History
          </h1>
          <p className="mt-2.5 text-base text-[#8b9bb0]">
            Review timestamps, filenames, and outcomes for your operations. Secret messages, passwords, encryption keys, and decrypted text are never recorded.
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {confirmClear ? (
            <div className="flex items-center gap-2 rounded-xl border border-[#f43f5e]/40 bg-[#0e141d] px-3 py-2">
              <span className="text-xs text-[#fda4af]">Delete all records?</span>
              <button
                type="button"
                onClick={handleClearAll}
                className="rounded-lg bg-[#f43f5e] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#fb7185]"
              >
                Confirm
              </button>
              <button
                type="button"
                onClick={() => setConfirmClear(false)}
                className="rounded-lg border border-[#1e2a3a] px-3 py-1.5 text-xs font-medium text-[#8b9bb0] hover:text-[#e6edf6]"
              >
                Cancel
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmClear(true)}
              disabled={events.length === 0}
              className="inline-flex h-10 items-center gap-2 whitespace-nowrap rounded-lg border border-[#1e2a3a] bg-[#0e141d] px-4 text-sm font-medium text-[#e6edf6] transition-colors hover:border-[#f43f5e]/50 hover:text-[#fda4af] disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Trash2 className="h-4 w-4" />
              Clear All
            </button>
          )}
        </div>
      </div>

      {/* Controls bar */}
      <div className="mt-8 flex flex-col justify-between gap-4 rounded-2xl border border-[#1e2a3a] bg-[#0e141d] p-4 sm:flex-row sm:items-center">
        <div
          role="group"
          aria-label="Filter history by status"
          className="inline-flex w-fit items-center rounded-lg border border-[#1e2a3a] bg-[#0b1018] p-1"
        >
          {(
            [
              { id: 'all', label: `All (${events.length})` },
              {
                id: 'success',
                label: `Success (${events.filter((e) => e.status === 'success').length})`,
              },
              {
                id: 'failure',
                label: `Failed (${events.filter((e) => e.status === 'failure').length})`,
              },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setFilter(item.id)}
              className={`whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium tabular-nums transition-colors ${
                filter === item.id
                  ? 'bg-[#00e5ff] text-[#061018]'
                  : 'text-[#8b9bb0] hover:text-[#e6edf6]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2.5 text-xs">
          <span className="text-[#8b9bb0]">Auto-expire after</span>
          <div className="inline-flex items-center rounded-lg border border-[#1e2a3a] bg-[#0b1018] p-1">
            {RETENTION_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => handleRetentionChange(opt.value)}
                className={`whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                  settings.historyRetentionDays === opt.value
                    ? 'bg-[#8b5cf6] text-white'
                    : 'text-[#8b9bb0] hover:text-[#e6edf6]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {notice && (
        <div className="mt-4">
          <StatusBanner tone={notice.tone} message={notice.message} />
        </div>
      )}

      {/* Records table */}
      <section className="mt-6 overflow-hidden rounded-2xl border border-[#1e2a3a] bg-[#0e141d]">
        {loading ? (
          <div className="px-6 py-16 text-center text-sm text-[#8b9bb0]">
            Loading local activity records...
          </div>
        ) : filteredEvents.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
            <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-[#141c28] text-[#8b9bb0]">
              <Clock className="h-6 w-6" />
            </div>
            <p className="text-sm font-semibold text-[#e6edf6]">
              {events.length === 0 ? 'No activity recorded yet' : 'No matching records'}
            </p>
            <p className="mt-1 max-w-md text-xs text-[#8b9bb0]">
              {events.length === 0
                ? 'Encode, decode, and file operations will appear here with timestamps and status only.'
                : 'Try switching the status filter above to see other entries.'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead className="border-b border-[#1e2a3a] bg-[#0b1018] text-xs font-medium text-[#8b9bb0]">
                <tr>
                  <th className="px-5 py-3.5">Operation</th>
                  <th className="px-5 py-3.5">Date &amp; Time</th>
                  <th className="px-5 py-3.5">Filename</th>
                  <th className="px-5 py-3.5">Status</th>
                  <th className="px-5 py-3.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1e2a3a]/80">
                {filteredEvents.map((event) => (
                  <tr
                    key={event.id}
                    className="transition-colors hover:bg-[#141c28]/50"
                  >
                    <td className="px-5 py-4 font-medium text-[#e6edf6] whitespace-nowrap">
                      {getOperationLabel(event.operation)}
                    </td>
                    <td className="px-5 py-4 font-mono text-xs text-[#8b9bb0] tabular-nums whitespace-nowrap">
                      {formatHistoryTimestamp(event.timestamp)}
                    </td>
                    <td className="max-w-[220px] truncate px-5 py-4 text-xs text-[#a0b0c4]">
                      {event.fileName || '—'}
                    </td>
                    <td className="px-5 py-4">
                      <div className="flex flex-col">
                        <span
                          className={`inline-flex items-center gap-1.5 text-xs font-medium ${
                            event.status === 'success'
                              ? 'text-[#6ee7b7]'
                              : 'text-[#fda4af]'
                          }`}
                        >
                          {event.status === 'success' ? (
                            <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                          ) : (
                            <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                          )}
                          {event.status === 'success' ? 'Success' : 'Failed'}
                        </span>
                        {event.reason && (
                          <span className="mt-0.5 text-xs text-[#8b9bb0]">{event.reason}</span>
                        )}
                      </div>
                    </td>
                    <td className="px-5 py-4 text-right">
                      <button
                        type="button"
                        onClick={() => handleDeleteOne(event.id)}
                        aria-label={`Delete ${getOperationLabel(event.operation)} record`}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#1e2a3a] text-[#8b9bb0] transition-colors hover:border-[#f43f5e]/50 hover:text-[#fda4af]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <div className="mt-6 flex items-start gap-3 rounded-xl border border-[#1e2a3a] bg-[#0b1018] px-4 py-3.5 text-xs text-[#8b9bb0]">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#10b981]" />
        <p className="leading-relaxed">
          History is stored exclusively in this browser&apos;s IndexedDB and is never sent to any server.
          Only operation type, timestamp, sanitized filename (if used), and pass/fail status are recorded.
        </p>
      </div>
    </div>
  );
}

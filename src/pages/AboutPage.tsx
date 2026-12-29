import { Lock, RotateCcw, Shield, ShieldCheck } from 'lucide-react';
import { useState } from 'react';
import { LsbDiagramIllustration } from '../components/Illustrations';
import { StatusBanner } from '../components/StatusBanner';
import {
  sanitizePrefix,
  type AppSettings,
  type HistoryRetentionDays,
  type KdfStrength,
} from '../lib/settings';

interface AboutPageProps {
  settings: AppSettings;
  onUpdateSettings: (next: AppSettings) => void;
  onResetSettings: () => void;
}

export function AboutPage({
  settings,
  onUpdateSettings,
  onResetSettings,
}: AboutPageProps) {
  const [prefixInput, setPrefixInput] = useState(settings.filenamePrefix);
  const [savedNote, setSavedNote] = useState<string | null>(null);

  const notify = (text: string) => {
    setSavedNote(text);
    window.setTimeout(() => setSavedNote(null), 2400);
  };

  const handlePrefixBlur = () => {
    const cleaned = sanitizePrefix(prefixInput);
    setPrefixInput(cleaned);
    if (cleaned !== settings.filenamePrefix) {
      onUpdateSettings({ ...settings, filenamePrefix: cleaned });
      notify('Output filename prefix saved.');
    }
  };

  const handleToggle = (key: 'autoClearAfterDownload' | 'showOutputPreview') => {
    onUpdateSettings({ ...settings, [key]: !settings[key] });
    notify('Setting updated.');
  };

  const handleKdfChange = (kdfStrength: KdfStrength) => {
    onUpdateSettings({ ...settings, kdfStrength });
    notify('Encryption strength updated for future encodes.');
  };

  const handleRetentionChange = (historyRetentionDays: HistoryRetentionDays) => {
    onUpdateSettings({ ...settings, historyRetentionDays });
    notify('Activity history expiration updated.');
  };

  const handleReset = () => {
    onResetSettings();
    setPrefixInput('stegovault');
    notify('Settings restored to defaults.');
  };

  return (
    <div className="mx-auto max-w-5xl px-5 pt-10 pb-8 sm:px-8 animate-vault-in">
      <div className="max-w-2xl">
        <h1 className="font-display text-3xl font-extrabold tracking-tight text-[#e6edf6] sm:text-4xl">
          About & Settings
        </h1>
        <p className="mt-2.5 text-base text-[#8b9bb0]">
          Understand how StegoVault protects your data and customize your browser preferences.
        </p>
      </div>

      {/* What is Image Steganography */}
      <section className="mt-10 rounded-2xl border border-[#1e2a3a] bg-[#0e141d] p-7 sm:p-8">
        <h2 className="font-display text-2xl font-bold text-[#e6edf6]">
          What is image steganography?
        </h2>
        <p className="mt-3 max-w-3xl text-sm leading-relaxed text-[#a0b0c4] sm:text-base">
          Every pixel in a digital photo stores red, green, and blue color numbers from 0 to 255.
          StegoVault replaces only the single least significant bit (LSB) of each opaque color
          channel. Because shifting a value by 1 is too subtle for human vision, the image looks
          unchanged while quietly carrying your hidden message or document.
        </p>

        <div className="mt-6">
          <LsbDiagramIllustration />
        </div>
      </section>

      {/* Encryption vs Hiding */}
      <section className="mt-6 grid gap-6 md:grid-cols-2">
        <div className="rounded-2xl border border-[#1e2a3a] bg-[#0e141d] p-7">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#00e5ff]/12 text-[#00e5ff]">
            <Lock className="h-5 w-5" />
          </div>
          <h3 className="mt-5 font-display text-xl font-bold text-[#e6edf6]">
            Encryption protects meaning
          </h3>
          <p className="mt-2.5 text-sm leading-relaxed text-[#94a6bc]">
            Encryption scrambles your text so it looks like random noise without the password.
            StegoVault uses the browser&apos;s native Web Crypto API with AES-256-GCM and a salted
            PBKDF2 key, ensuring both privacy and tamper detection.
          </p>
        </div>

        <div className="rounded-2xl border border-[#1e2a3a] bg-[#0e141d] p-7">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#8b5cf6]/15 text-[#c4b5fd]">
            <Shield className="h-5 w-5" />
          </div>
          <h3 className="mt-5 font-display text-xl font-bold text-[#e6edf6]">
            Hiding conceals existence
          </h3>
          <p className="mt-2.5 text-sm leading-relaxed text-[#94a6bc]">
            Steganography hides the fact that a secret is even being sent. Using both together
            gives you two layers of protection: the image appears ordinary, and even if someone
            inspects its pixels, the payload remains locked without your password.
          </p>
        </div>
      </section>

      {/* Privacy & PNG note */}
      <section className="mt-6 rounded-2xl border border-[#1e2a3a] bg-[#0e141d] p-7 sm:p-8">
        <div className="flex items-center gap-3">
          <ShieldCheck className="h-5 w-5 text-[#10b981]" />
          <h2 className="font-display text-xl font-bold text-[#e6edf6]">
            Privacy and best practices
          </h2>
        </div>

        <div className="mt-4 grid gap-5 text-sm leading-relaxed text-[#94a6bc] sm:grid-cols-2">
          <div>
            <p className="font-semibold text-[#e6edf6]">Zero uploads, zero external requests</p>
            <p className="mt-1">
              All image reading, encryption, bit embedding, and decoding run strictly inside your
              browser memory using local system fonts—no images, passwords, messages, or font
              requests ever leave your device.
            </p>
          </div>
          <div>
            <p className="font-semibold text-[#e6edf6]">Always share as lossless PNG</p>
            <p className="mt-1">
              Social networks and messaging apps often re-compress photos as JPEG or resize them.
              Send the encoded PNG as a file attachment or over email so every pixel stays intact.
            </p>
          </div>
        </div>
      </section>

      {/* Application Settings */}
      <section className="mt-6 rounded-2xl border border-[#1e2a3a] bg-[#0e141d] p-7 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#1e2a3a] pb-5">
          <div>
            <h2 className="font-display text-xl font-bold text-[#e6edf6]">
              Application settings
            </h2>
            <p className="mt-1 text-sm text-[#8b9bb0]">
              Saved only in this browser&apos;s local storage.
            </p>
          </div>

          <button
            type="button"
            onClick={handleReset}
            className="inline-flex h-9 items-center gap-2 rounded-lg border border-[#1e2a3a] px-3.5 text-xs font-medium text-[#8b9bb0] transition-colors hover:border-[#2c3e55] hover:text-[#e6edf6]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset defaults
          </button>
        </div>

        <div className="divide-y divide-[#1e2a3a]">
          {/* Filename prefix */}
          <div className="flex flex-col gap-3 py-5 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <label htmlFor="setting-prefix" className="text-sm font-medium text-[#e6edf6]">
                Default output filename prefix
              </label>
              <p className="mt-0.5 text-xs text-[#8b9bb0]">
                Used when saving encoded PNG files to your device.
              </p>
            </div>
            <input
              id="setting-prefix"
              type="text"
              value={prefixInput}
              onChange={(e) => setPrefixInput(e.target.value)}
              onBlur={handlePrefixBlur}
              maxLength={32}
              className="h-10 w-full rounded-lg border border-[#1e2a3a] bg-[#0b1018] px-3 font-mono text-sm text-[#e6edf6] focus:border-[#00e5ff] focus:outline-none sm:w-52"
            />
          </div>

          {/* KDF Strength */}
          <div className="flex flex-col gap-3 py-5 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm font-medium text-[#e6edf6]">Password key derivation strength</p>
              <p className="mt-0.5 text-xs text-[#8b9bb0]">
                Defaults to 600,000 PBKDF2-SHA256 iterations (OWASP guideline). Older v1 images (100k/250k) remain readable.
              </p>
            </div>
            <div className="inline-flex shrink-0 rounded-lg border border-[#1e2a3a] bg-[#0b1018] p-1">
              <button
                type="button"
                onClick={() => handleKdfChange('standard')}
                className={`whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                  settings.kdfStrength === 'standard'
                    ? 'bg-[#00e5ff] text-[#061018]'
                    : 'text-[#8b9bb0] hover:text-[#e6edf6]'
                }`}
              >
                Standard (600k)
              </button>
              <button
                type="button"
                onClick={() => handleKdfChange('high')}
                className={`whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                  settings.kdfStrength === 'high'
                    ? 'bg-[#00e5ff] text-[#061018]'
                    : 'text-[#8b9bb0] hover:text-[#e6edf6]'
                }`}
              >
                High (900k)
              </button>
            </div>
          </div>

          {/* Auto clear after download */}
          <div className="flex items-center justify-between gap-4 py-5">
            <div>
              <p className="text-sm font-medium text-[#e6edf6]">Auto-clear secret inputs after download</p>
              <p className="mt-0.5 text-xs text-[#8b9bb0]">
                Wipes your message, document selection, and password right after saving the PNG.
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={settings.autoClearAfterDownload}
              aria-label="Toggle auto-clear secret inputs after download"
              onClick={() => handleToggle('autoClearAfterDownload')}
              className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${
                settings.autoClearAfterDownload ? 'bg-[#00e5ff]' : 'bg-[#263447]'
              }`}
            >
              <span
                className={`absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-[#080c12] transition-transform ${
                  settings.autoClearAfterDownload ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          {/* Show output preview */}
          <div className="flex items-center justify-between gap-4 py-5">
            <div>
              <p className="text-sm font-medium text-[#e6edf6]">Show encoded image preview</p>
              <p className="mt-0.5 text-xs text-[#8b9bb0]">
                Display a preview of the generated PNG alongside the download button.
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={settings.showOutputPreview}
              aria-label="Toggle encoded image preview"
              onClick={() => handleToggle('showOutputPreview')}
              className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${
                settings.showOutputPreview ? 'bg-[#00e5ff]' : 'bg-[#263447]'
              }`}
            >
              <span
                className={`absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-[#080c12] transition-transform ${
                  settings.showOutputPreview ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          {/* Automatic history expiration */}
          <div className="flex flex-col gap-3 py-5 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm font-medium text-[#e6edf6]">Local activity history expiration</p>
              <p className="mt-0.5 text-xs text-[#8b9bb0]">
                Automatically deletes metadata-only history records stored in IndexedDB.
              </p>
            </div>
            <div className="inline-flex shrink-0 rounded-lg border border-[#1e2a3a] bg-[#0b1018] p-1">
              {(
                [
                  { value: 7, label: '7d' },
                  { value: 30, label: '30d' },
                  { value: 90, label: '90d' },
                  { value: 0, label: 'Never' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => handleRetentionChange(opt.value)}
                  className={`whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                    settings.historyRetentionDays === opt.value
                      ? 'bg-[#00e5ff] text-[#061018]'
                      : 'text-[#8b9bb0] hover:text-[#e6edf6]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {savedNote && (
          <div className="mt-4">
            <StatusBanner tone="success" message={savedNote} />
          </div>
        )}
      </section>
    </div>
  );
}

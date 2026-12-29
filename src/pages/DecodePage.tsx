import {
  Check,
  Copy,
  Download,
  FileDown,
  RotateCcw,
  ScanSearch,
  Trash2,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { FileDropzone } from '../components/FileDropzone';
import type { PageId } from '../components/Navbar';
import { PasswordInput } from '../components/PasswordInput';
import { ProgressBar } from '../components/ProgressBar';
import { StatusBanner } from '../components/StatusBanner';
import { recordHistoryEvent } from '../lib/history';
import type { AppSettings } from '../lib/settings';
import {
  decodeFromImage,
  formatBytes,
  inspectStegoImage,
  loadValidatedImageFile,
  MAX_IMAGE_FILE_BYTES,
  sanitizeRecoveredFileName,
  type DecodedFileResult,
  type StegoHeaderInspection,
} from '../lib/stego';

interface DecodePageProps {
  onNavigate: (page: PageId) => void;
  settings: AppSettings;
}

export function DecodePage({ onNavigate, settings }: DecodePageProps) {
  const imageRef = useRef<HTMLImageElement | null>(null);
  const [selectedMeta, setSelectedMeta] = useState<{
    name: string;
    size: number;
    width: number;
    height: number;
    dataUrl: string;
  } | null>(null);
  const [inspection, setInspection] = useState<StegoHeaderInspection | null>(null);
  const [password, setPassword] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState({ pct: 0, label: '' });
  const [recoveredText, setRecoveredText] = useState<string | null>(null);
  const [recoveredFile, setRecoveredFile] = useState<{
    result: DecodedFileResult;
    url: string;
  } | null>(null);
  const [copied, setCopied] = useState(false);
  const [status, setStatus] = useState<{
    tone: 'success' | 'error' | 'info';
    title?: string;
    message: string;
  } | null>(null);

  useEffect(() => {
    return () => {
      if (recoveredFile?.url) {
        URL.revokeObjectURL(recoveredFile.url);
      }
    };
  }, [recoveredFile]);

  const clearRecovered = () => {
    setRecoveredText(null);
    setCopied(false);
    if (recoveredFile?.url) {
      URL.revokeObjectURL(recoveredFile.url);
    }
    setRecoveredFile(null);
  };

  const handleImageSelect = async (file: File) => {
    clearRecovered();
    setStatus(null);
    setInspection(null);

    try {
      const { image, dataUrl, width, height } = await loadValidatedImageFile(file);
      imageRef.current = image;

      setSelectedMeta({
        name: file.name,
        size: file.size,
        width,
        height,
        dataUrl,
      });

      const header = await inspectStegoImage(image);
      setInspection(header);

      if (header.found) {
        const kindLabel = header.isFile ? 'hidden document' : 'hidden message';
        const lockLabel = header.encrypted ? 'password encrypted' : 'not password protected';
        setStatus({
          tone: 'info',
          message: `Detected a StegoVault ${kindLabel} (${lockLabel}). ${
            header.encrypted ? 'Enter the password below to decrypt it.' : 'Click Extract Message to read it.'
          }`,
        });
      } else {
        setStatus({
          tone: 'info',
          message:
            'No StegoVault header was detected yet. If this image was converted to JPEG or resized by a messaging app, the hidden data may have been lost.',
        });
      }
    } catch (err) {
      imageRef.current = null;
      setSelectedMeta(null);
      setStatus({
        tone: 'error',
        title: 'Could not read image',
        message: err instanceof Error ? err.message : 'Please try another PNG file.',
      });
    }
  };

  const handleExtract = async () => {
    if (!imageRef.current || !selectedMeta) {
      setStatus({ tone: 'error', message: 'Please upload an encoded PNG first.' });
      return;
    }

    clearRecovered();
    setStatus(null);
    setIsProcessing(true);
    setProgress({ pct: 10, label: 'Reading image pixels...' });

    try {
      const result = await decodeFromImage({
        image: imageRef.current,
        password,
        onProgress: (pct, label) => setProgress({ pct, label }),
      });

      if (result.kind === 'file') {
        const blob = new Blob([result.data as BlobPart], { type: 'application/octet-stream' });
        const url = URL.createObjectURL(blob);
        setRecoveredFile({ result, url });
        setStatus({
          tone: 'success',
          title: 'Hidden document extracted',
          message: `Recovered "${result.fileName}" (${formatBytes(result.data.length)}). You can download it right here or manage documents in File Steganography.`,
        });
        void recordHistoryEvent(
          {
            operation: 'file_decode',
            status: 'success',
            fileName: result.fileName,
          },
          settings.historyRetentionDays,
        );
      } else {
        setRecoveredText(result.text);
        setStatus({
          tone: 'success',
          title: 'Message recovered',
          message: `Extracted ${result.text.length.toLocaleString()} characters${
            result.encrypted ? ' and verified AES-256-GCM integrity.' : '.'
          }`,
        });
        void recordHistoryEvent(
          {
            operation: 'text_decode',
            status: 'success',
            fileName: selectedMeta.name,
          },
          settings.historyRetentionDays,
        );
      }
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Extraction failed.';
      setStatus({
        tone: 'error',
        title: 'Could not extract message',
        message: errorMessage,
      });
      void recordHistoryEvent(
        {
          operation: inspection?.isFile ? 'file_decode' : 'text_decode',
          status: 'failure',
          fileName: selectedMeta.name,
          reason: errorMessage,
        },
        settings.historyRetentionDays,
      );
    } finally {
      setIsProcessing(false);
    }
  };

  const handleCopy = async () => {
    if (recoveredText === null) return;
    try {
      await navigator.clipboard.writeText(recoveredText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setStatus({
        tone: 'error',
        message: 'Clipboard access was blocked by your browser. Please select and copy the text manually.',
      });
    }
  };

  const handleDownloadRecoveredFile = () => {
    if (!recoveredFile) return;
    const anchor = document.createElement('a');
    anchor.href = recoveredFile.url;
    anchor.download = sanitizeRecoveredFileName(recoveredFile.result.fileName);
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
  };

  const handleReset = () => {
    clearRecovered();
    imageRef.current = null;
    setSelectedMeta(null);
    setInspection(null);
    setPassword('');
    setStatus(null);
    setProgress({ pct: 0, label: '' });
  };

  return (
    <div className="mx-auto max-w-6xl px-5 pt-10 pb-8 sm:px-8 animate-vault-in">
      <div className="max-w-2xl">
        <h1 className="font-display text-3xl font-extrabold tracking-tight text-[#e6edf6] sm:text-4xl">
          Decode Message
        </h1>
        <p className="mt-2.5 text-base text-[#8b9bb0]">
          Upload an encoded PNG image to extract and decrypt the secret message hidden inside.
        </p>
      </div>

      <div className="mt-8 grid items-start gap-6 lg:grid-cols-12">
        {/* Left: Upload & Preview */}
        <section className="rounded-2xl border border-[#1e2a3a] bg-[#0e141d] p-6 lg:col-span-5">
          <h2 className="font-display text-lg font-bold text-[#e6edf6]">
            1. Upload encoded PNG
          </h2>
          <p className="mt-1 mb-4 text-xs text-[#8b9bb0]">
            Use the original PNG file without screenshots or social media compression.
          </p>

          <FileDropzone
            id="decode-image-upload"
            accept="image/png,image/jpeg,image/webp,image/bmp"
            label="Upload encoded PNG"
            hint={`Click to browse or drag and drop (max ${formatBytes(MAX_IMAGE_FILE_BYTES)})`}
            mode="image"
            selectedFile={
              selectedMeta
                ? {
                    name: selectedMeta.name,
                    size: selectedMeta.size,
                    meta: `${selectedMeta.width} × ${selectedMeta.height}`,
                  }
                : null
            }
            onFileSelect={handleImageSelect}
            onClear={handleReset}
            disabled={isProcessing}
          />

          {selectedMeta && (
            <div className="mt-5 overflow-hidden rounded-xl border border-[#1e2a3a] bg-[#080c12] animate-vault-in">
              <img
                src={selectedMeta.dataUrl}
                alt="Uploaded encoded image preview"
                referrerPolicy="no-referrer"
                className="max-h-72 w-full object-contain"
              />
            </div>
          )}
        </section>

        {/* Right: Password, Extract, Output */}
        <section className="rounded-2xl border border-[#1e2a3a] bg-[#0e141d] p-6 lg:col-span-7">
          <h2 className="font-display text-lg font-bold text-[#e6edf6]">
            2. Extract content
          </h2>
          <p className="mt-1 mb-5 text-xs text-[#8b9bb0]">
            Enter the password if the message was encrypted when it was hidden.
          </p>

          <PasswordInput
            id="decode-password"
            label="Password"
            value={password}
            onChange={setPassword}
            required={Boolean(inspection?.found && inspection.encrypted)}
            placeholder={
              inspection?.found && inspection.encrypted
                ? 'Required for this encrypted image'
                : 'Optional (only needed if encrypted)'
            }
            disabled={isProcessing}
          />

          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[#1e2a3a] pt-5">
            <button
              type="button"
              onClick={handleReset}
              disabled={isProcessing}
              className="inline-flex h-11 items-center gap-2 rounded-lg border border-[#1e2a3a] px-4 text-sm font-medium text-[#8b9bb0] transition-colors hover:border-[#2c3e55] hover:text-[#e6edf6] disabled:opacity-50"
            >
              <RotateCcw className="h-4 w-4" />
              Reset
            </button>

            <button
              type="button"
              onClick={handleExtract}
              disabled={!selectedMeta || isProcessing}
              className="inline-flex h-11 items-center gap-2 rounded-lg bg-[#00e5ff] px-6 text-sm font-semibold text-[#061018] transition-colors duration-150 hover:bg-[#5ceeff] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00e5ff]/70 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ScanSearch className="h-4 w-4" />
              {isProcessing ? 'Extracting...' : 'Extract Message'}
            </button>
          </div>

          {isProcessing && (
            <div className="mt-5 rounded-xl border border-[#1e2a3a] bg-[#0b1018] p-4">
              <ProgressBar percent={progress.pct} label={progress.label} />
            </div>
          )}

          {status && (
            <div className="mt-5">
              <StatusBanner tone={status.tone} title={status.title} message={status.message} />
            </div>
          )}

          {/* Recovered Text Output */}
          {recoveredText !== null && (
            <div className="mt-6 rounded-xl border border-[#10b981]/35 bg-[#0b1018] p-5 animate-vault-in">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h3 className="font-display text-base font-bold text-[#e6edf6]">
                  Recovered message
                </h3>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleCopy}
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#1e2a3a] bg-[#141c28] px-3 text-xs font-medium text-[#e6edf6] transition-colors hover:border-[#00e5ff]/60 hover:text-[#00e5ff]"
                  >
                    {copied ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-[#10b981]" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        Copy Message
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={clearRecovered}
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#1e2a3a] px-3 text-xs font-medium text-[#8b9bb0] transition-colors hover:border-[#f43f5e]/50 hover:text-[#f43f5e]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Clear
                  </button>
                </div>
              </div>

              <div className="mt-4 max-h-80 overflow-y-auto rounded-lg border border-[#1e2a3a] bg-[#080c12] p-4 font-mono text-sm leading-relaxed whitespace-pre-wrap break-words text-[#6ee7b7]">
                {recoveredText}
              </div>
            </div>
          )}

          {/* Recovered File Fallback Output */}
          {recoveredFile && (
            <div className="mt-6 rounded-xl border border-[#8b5cf6]/40 bg-[#0b1018] p-5 animate-vault-in">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex min-w-0 items-center gap-3">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#8b5cf6]/15 text-[#c4b5fd]">
                    <FileDown className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-[#e6edf6]">
                      {recoveredFile.result.fileName}
                    </p>
                    <p className="text-xs text-[#8b9bb0] tabular-nums">
                      {formatBytes(recoveredFile.result.data.length)} · {recoveredFile.result.mimeType}
                    </p>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  <button
                    type="button"
                    onClick={handleDownloadRecoveredFile}
                    className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#8b5cf6] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#a78bfa]"
                  >
                    <Download className="h-4 w-4" />
                    Download
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate('files')}
                    className="inline-flex h-10 items-center rounded-lg border border-[#1e2a3a] px-3 text-xs font-medium text-[#8b9bb0] hover:text-[#e6edf6]"
                  >
                    File Mode
                  </button>
                </div>
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

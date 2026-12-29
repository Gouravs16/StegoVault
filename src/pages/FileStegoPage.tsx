import { Download, FileKey2, Lock, RotateCcw, ScanSearch } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { FileDropzone } from '../components/FileDropzone';
import { PasswordInput } from '../components/PasswordInput';
import { ProgressBar } from '../components/ProgressBar';
import { StatusBanner } from '../components/StatusBanner';
import { recordHistoryEvent } from '../lib/history';
import type { AppSettings } from '../lib/settings';
import {
  analyzeCoverImage,
  decodeFromImage,
  encodeFileToImage,
  estimateFileBundleSize,
  formatBytes,
  inspectStegoImage,
  loadValidatedImageFile,
  MAX_DOCUMENT_BYTES,
  MAX_IMAGE_FILE_BYTES,
  sanitizeRecoveredFileName,
  validateDocumentFile,
  type DecodedFileResult,
  type EncodedOutput,
  type ImageInfo,
  type StegoHeaderInspection,
} from '../lib/stego';

interface FileStegoPageProps {
  settings: AppSettings;
}

type FileTab = 'hide' | 'extract';

export function FileStegoPage({ settings }: FileStegoPageProps) {
  const [tab, setTab] = useState<FileTab>('hide');

  // Hide state
  const coverImageRef = useRef<HTMLImageElement | null>(null);
  const [coverInfo, setCoverInfo] = useState<ImageInfo | null>(null);
  const [docFile, setDocFile] = useState<File | null>(null);
  const [hidePassword, setHidePassword] = useState('');
  const [isHiding, setIsHiding] = useState(false);
  const [hideProgress, setHideProgress] = useState({ pct: 0, label: '' });
  const [hideOutput, setHideOutput] = useState<EncodedOutput | null>(null);
  const [hideStatus, setHideStatus] = useState<{
    tone: 'success' | 'error' | 'info';
    title?: string;
    message: string;
  } | null>(null);

  // Extract state
  const stegoImageRef = useRef<HTMLImageElement | null>(null);
  const [stegoMeta, setStegoMeta] = useState<{
    name: string;
    size: number;
    width: number;
    height: number;
    dataUrl: string;
  } | null>(null);
  const [inspection, setInspection] = useState<StegoHeaderInspection | null>(null);
  const [extractPassword, setExtractPassword] = useState('');
  const [isExtracting, setIsExtracting] = useState(false);
  const [extractProgress, setExtractProgress] = useState({ pct: 0, label: '' });
  const [recovered, setRecovered] = useState<{ result: DecodedFileResult; url: string } | null>(null);
  const [extractStatus, setExtractStatus] = useState<{
    tone: 'success' | 'error' | 'info';
    title?: string;
    message: string;
  } | null>(null);

  useEffect(() => {
    return () => {
      if (hideOutput?.url) URL.revokeObjectURL(hideOutput.url);
    };
  }, [hideOutput]);

  useEffect(() => {
    return () => {
      if (recovered?.url) URL.revokeObjectURL(recovered.url);
    };
  }, [recovered]);

  const estimatedBytes = useMemo(() => {
    if (!docFile) return 0;
    return estimateFileBundleSize(docFile, true);
  }, [docFile]);

  const capacityPercent = useMemo(() => {
    if (!coverInfo || coverInfo.maxBytes === 0) return 0;
    return Math.min(100, (estimatedBytes / coverInfo.maxBytes) * 100);
  }, [coverInfo, estimatedBytes]);

  const exceedsCapacity = Boolean(coverInfo && docFile && estimatedBytes > coverInfo.maxBytes);

  const handleCoverSelect = async (file: File) => {
    setHideStatus(null);
    if (hideOutput?.url) {
      URL.revokeObjectURL(hideOutput.url);
      setHideOutput(null);
    }

    try {
      const { image, info } = await analyzeCoverImage(file);
      coverImageRef.current = image;
      setCoverInfo(info);
    } catch (err) {
      coverImageRef.current = null;
      setCoverInfo(null);
      setHideStatus({
        tone: 'error',
        title: 'Could not load cover image',
        message: err instanceof Error ? err.message : 'Please select a valid image file.',
      });
    }
  };

  const handleHideFile = async () => {
    if (!docFile) {
      setHideStatus({ tone: 'error', message: 'Please upload the document you want to hide.' });
      return;
    }
    if (!hidePassword.trim()) {
      setHideStatus({
        tone: 'error',
        message: 'An encryption password is required for hiding documents.',
      });
      return;
    }
    if (!coverImageRef.current || !coverInfo) {
      setHideStatus({ tone: 'error', message: 'Please upload a cover image to carry the document.' });
      return;
    }
    if (exceedsCapacity) {
      setHideStatus({
        tone: 'error',
        title: 'Not enough image capacity',
        message: `Your encrypted document needs ${formatBytes(estimatedBytes)}, but this cover image holds up to ${formatBytes(coverInfo.maxBytes)}. Choose a higher-resolution cover image or a smaller document.`,
      });
      void recordHistoryEvent(
        {
          operation: 'file_encode',
          status: 'failure',
          fileName: docFile.name,
          reason: 'Image capacity exceeded',
        },
        settings.historyRetentionDays,
      );
      return;
    }

    if (hideOutput?.url) {
      URL.revokeObjectURL(hideOutput.url);
      setHideOutput(null);
    }

    setHideStatus(null);
    setIsHiding(true);
    setHideProgress({ pct: 5, label: 'Starting...' });

    try {
      const result = await encodeFileToImage({
        image: coverImageRef.current,
        file: docFile,
        password: hidePassword,
        kdfStrength: settings.kdfStrength,
        onProgress: (pct, label) => setHideProgress({ pct, label }),
      });

      setHideOutput(result);
      setHideStatus({
        tone: 'success',
        title: 'Document encrypted and embedded',
        message: `"${docFile.name}" (${formatBytes(result.bytesWritten)} encrypted) is now hidden inside the output PNG. Keep your password safe—there is no way to recover it without it.`,
      });
      void recordHistoryEvent(
        {
          operation: 'file_encode',
          status: 'success',
          fileName: docFile.name,
        },
        settings.historyRetentionDays,
      );
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Encoding failed.';
      setHideStatus({
        tone: 'error',
        title: 'Could not hide document',
        message: errorMessage,
      });
      void recordHistoryEvent(
        {
          operation: 'file_encode',
          status: 'failure',
          fileName: docFile.name,
          reason: errorMessage,
        },
        settings.historyRetentionDays,
      );
    } finally {
      setIsHiding(false);
    }
  };

  const handleDownloadPng = () => {
    if (!hideOutput) return;
    const anchor = document.createElement('a');
    anchor.href = hideOutput.url;
    anchor.download = `${settings.filenamePrefix}_file_${Date.now()}.png`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();

    if (settings.autoClearAfterDownload) {
      setDocFile(null);
      setHidePassword('');
    }
  };

  const resetHide = () => {
    if (hideOutput?.url) URL.revokeObjectURL(hideOutput.url);
    coverImageRef.current = null;
    setCoverInfo(null);
    setDocFile(null);
    setHidePassword('');
    setHideOutput(null);
    setHideStatus(null);
    setHideProgress({ pct: 0, label: '' });
  };

  const handleStegoSelect = async (file: File) => {
    if (recovered?.url) {
      URL.revokeObjectURL(recovered.url);
      setRecovered(null);
    }
    setExtractStatus(null);
    setInspection(null);

    try {
      const { image, dataUrl, width, height } = await loadValidatedImageFile(file);
      stegoImageRef.current = image;

      setStegoMeta({
        name: file.name,
        size: file.size,
        width,
        height,
        dataUrl,
      });

      const header = await inspectStegoImage(image);
      setInspection(header);

      if (header.found && header.isFile) {
        setExtractStatus({
          tone: 'info',
          message: `StegoVault document container detected${
            header.encrypted ? ' (AES-256-GCM encrypted)' : ''
          }. Enter your password and extract.`,
        });
      } else if (header.found && !header.isFile) {
        setExtractStatus({
          tone: 'info',
          message:
            'This PNG contains a hidden text message rather than a document. You can read it on the Decode page.',
        });
      } else {
        setExtractStatus({
          tone: 'info',
          message: 'No StegoVault file header was detected in this image.',
        });
      }
    } catch (err) {
      stegoImageRef.current = null;
      setStegoMeta(null);
      setExtractStatus({
        tone: 'error',
        title: 'Could not read PNG',
        message: err instanceof Error ? err.message : 'Please select a valid PNG file.',
      });
    }
  };

  const handleExtractFile = async () => {
    if (!stegoImageRef.current || !stegoMeta) {
      setExtractStatus({ tone: 'error', message: 'Please upload an encoded PNG image first.' });
      return;
    }

    if (recovered?.url) {
      URL.revokeObjectURL(recovered.url);
      setRecovered(null);
    }

    setExtractStatus(null);
    setIsExtracting(true);
    setExtractProgress({ pct: 10, label: 'Scanning image...' });

    try {
      const decoded = await decodeFromImage({
        image: stegoImageRef.current,
        password: extractPassword,
        onProgress: (pct, label) => setExtractProgress({ pct, label }),
      });

      if (decoded.kind !== 'file') {
        setExtractStatus({
          tone: 'info',
          title: 'Text payload found',
          message: 'This image contains a text message instead of a file. Use the Decode page to view it.',
        });
        return;
      }

      const blob = new Blob([decoded.data as BlobPart], { type: 'application/octet-stream' });
      const url = URL.createObjectURL(blob);
      setRecovered({ result: decoded, url });
      setExtractStatus({
        tone: 'success',
        title: 'Document recovered',
        message: `"${decoded.fileName}" (${formatBytes(decoded.data.length)}) has been decrypted and is ready to download.`,
      });
      void recordHistoryEvent(
        {
          operation: 'file_decode',
          status: 'success',
          fileName: decoded.fileName,
        },
        settings.historyRetentionDays,
      );
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Could not extract the hidden file.';
      setExtractStatus({
        tone: 'error',
        title: 'Extraction failed',
        message: errorMessage,
      });
      void recordHistoryEvent(
        {
          operation: 'file_decode',
          status: 'failure',
          fileName: stegoMeta.name,
          reason: errorMessage,
        },
        settings.historyRetentionDays,
      );
    } finally {
      setIsExtracting(false);
    }
  };

  const handleDownloadRecovered = () => {
    if (!recovered) return;
    const anchor = document.createElement('a');
    anchor.href = recovered.url;
    anchor.download = sanitizeRecoveredFileName(recovered.result.fileName);
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
  };

  const resetExtract = () => {
    if (recovered?.url) URL.revokeObjectURL(recovered.url);
    stegoImageRef.current = null;
    setStegoMeta(null);
    setInspection(null);
    setExtractPassword('');
    setRecovered(null);
    setExtractStatus(null);
    setExtractProgress({ pct: 0, label: '' });
  };

  const canHide = Boolean(
    docFile && coverInfo && hidePassword.trim().length > 0 && !exceedsCapacity && !isHiding,
  );

  return (
    <div className="mx-auto max-w-6xl px-5 pt-10 pb-8 sm:px-8 animate-vault-in">
      <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-end">
        <div className="max-w-2xl">
          <p className="text-xs font-medium text-[#c4b5fd]">
            Advanced feature · Local AES-256-GCM container
          </p>
          <h1 className="mt-2 font-display text-3xl font-extrabold tracking-tight text-[#e6edf6] sm:text-4xl">
            File Steganography
          </h1>
          <p className="mt-2.5 text-base text-[#8b9bb0]">
            Encrypt any small document and conceal it inside a high-resolution PNG image while preserving its original filename.
          </p>
        </div>

        {/* Mode segmented control */}
        <div
          role="tablist"
          aria-label="File steganography mode"
          className="inline-flex shrink-0 items-center rounded-xl border border-[#1e2a3a] bg-[#0e141d] p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'hide'}
            onClick={() => setTab('hide')}
            className={`whitespace-nowrap rounded-lg px-4 py-2 text-sm font-medium transition-colors ${
              tab === 'hide'
                ? 'bg-[#8b5cf6] text-white'
                : 'text-[#8b9bb0] hover:text-[#e6edf6]'
            }`}
          >
            Hide Document
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'extract'}
            onClick={() => setTab('extract')}
            className={`whitespace-nowrap rounded-lg px-4 py-2 text-sm font-medium transition-colors ${
              tab === 'extract'
                ? 'bg-[#8b5cf6] text-white'
                : 'text-[#8b9bb0] hover:text-[#e6edf6]'
            }`}
          >
            Extract Document
          </button>
        </div>
      </div>

      {tab === 'hide' ? (
        <div className="mt-8 grid items-start gap-6 lg:grid-cols-12">
          {/* Document + Password */}
          <section className="space-y-6 rounded-2xl border border-[#1e2a3a] bg-[#0e141d] p-6 lg:col-span-6">
            <div>
              <h2 className="font-display text-lg font-bold text-[#e6edf6]">
                1. Upload document
              </h2>
              <p className="mt-1 mb-4 text-xs text-[#8b9bb0]">
                PDFs, text notes, keys, or small archives work best. A 1920 × 1080 image holds roughly 770 KB.
              </p>

              <FileDropzone
                id="file-stego-doc-upload"
                label="Choose document to hide"
                hint={`Any file type up to ${formatBytes(MAX_DOCUMENT_BYTES)} · Encrypted before embedding`}
                mode="file"
                selectedFile={docFile ? { name: docFile.name, size: docFile.size } : null}
                onFileSelect={(file) => {
                  try {
                    validateDocumentFile(file);
                    setDocFile(file);
                    setHideStatus(null);
                    if (hideOutput?.url) {
                      URL.revokeObjectURL(hideOutput.url);
                      setHideOutput(null);
                    }
                  } catch (err) {
                    setDocFile(null);
                    setHideStatus({
                      tone: 'error',
                      title: 'Document rejected',
                      message:
                        err instanceof Error ? err.message : 'Please select a smaller document.',
                    });
                  }
                }}
                onClear={() => setDocFile(null)}
                disabled={isHiding}
              />
            </div>

            <div className="border-t border-[#1e2a3a] pt-5">
              <h2 className="mb-3 font-display text-lg font-bold text-[#e6edf6]">
                2. Encryption password
              </h2>
              <PasswordInput
                id="file-stego-password"
                label="Password"
                value={hidePassword}
                onChange={setHidePassword}
                required
                showStrength
                disabled={isHiding}
                placeholder="Create a strong password to lock this file"
                helperText="Your document is encrypted with AES-256-GCM before a single pixel is modified."
              />
            </div>
          </section>

          {/* Cover Image + Capacity + Export */}
          <section className="rounded-2xl border border-[#1e2a3a] bg-[#0e141d] p-6 lg:col-span-6">
            <h2 className="font-display text-lg font-bold text-[#e6edf6]">
              3. Cover image and output
            </h2>
            <p className="mt-1 mb-4 text-xs text-[#8b9bb0]">
              Select a cover image with enough pixels to carry the encrypted document.
            </p>

            <FileDropzone
              id="file-stego-cover-upload"
              accept="image/png,image/jpeg,image/webp,image/bmp"
              label="Upload cover image"
              hint="High-resolution PNG, JPG, or WebP recommended"
              mode="image"
              selectedFile={
                coverInfo
                  ? {
                      name: coverInfo.fileName,
                      size: coverInfo.fileSize,
                      meta: `${coverInfo.width} × ${coverInfo.height}`,
                    }
                  : null
              }
              onFileSelect={handleCoverSelect}
              onClear={() => {
                coverImageRef.current = null;
                setCoverInfo(null);
              }}
              disabled={isHiding}
            />

            {/* Capacity comparison */}
            {(coverInfo || docFile) && (
              <div className="mt-5 rounded-xl border border-[#1e2a3a] bg-[#0b1018] p-4">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-[#e6edf6]">Available capacity</span>
                  <span
                    className={`font-mono tabular-nums ${
                      exceedsCapacity ? 'text-[#f43f5e]' : 'text-[#00e5ff]'
                    }`}
                  >
                    {coverInfo ? formatBytes(coverInfo.maxBytes) : 'Select cover image'}
                  </span>
                </div>

                <div className="mt-2 flex items-center justify-between text-xs">
                  <span className="text-[#8b9bb0]">Encrypted document size</span>
                  <span className="font-mono text-[#e6edf6] tabular-nums">
                    {docFile ? formatBytes(estimatedBytes) : 'Select document'}
                  </span>
                </div>

                {coverInfo && (
                  <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-[#1a2433]">
                    <div
                      className={`h-full origin-left rounded-full transition-transform duration-150 ${
                        exceedsCapacity
                          ? 'bg-[#f43f5e]'
                          : capacityPercent > 85
                            ? 'bg-[#f59e0b]'
                            : 'bg-[#8b5cf6]'
                      }`}
                      style={{ transform: `scaleX(${Math.min(1, capacityPercent / 100)})` }}
                    />
                  </div>
                )}

                {exceedsCapacity && (
                  <p className="mt-2.5 text-xs text-[#fda4af]">
                    This document is too large for the selected image. Choose a larger image or a smaller file.
                  </p>
                )}
              </div>
            )}

            <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[#1e2a3a] pt-5">
              <button
                type="button"
                onClick={resetHide}
                disabled={isHiding}
                className="inline-flex h-11 items-center gap-2 rounded-lg border border-[#1e2a3a] px-4 text-sm font-medium text-[#8b9bb0] transition-colors hover:border-[#2c3e55] hover:text-[#e6edf6] disabled:opacity-50"
              >
                <RotateCcw className="h-4 w-4" />
                Reset
              </button>

              <button
                type="button"
                onClick={handleHideFile}
                disabled={!canHide}
                className="inline-flex h-11 items-center gap-2 rounded-lg bg-[#00e5ff] px-6 text-sm font-semibold text-[#061018] transition-colors hover:bg-[#5ceeff] disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Lock className="h-4 w-4" />
                {isHiding ? 'Encrypting...' : 'Encrypt and Hide'}
              </button>
            </div>

            {isHiding && (
              <div className="mt-5 rounded-xl border border-[#1e2a3a] bg-[#0b1018] p-4">
                <ProgressBar percent={hideProgress.pct} label={hideProgress.label} />
              </div>
            )}

            {hideStatus && (
              <div className="mt-5">
                <StatusBanner
                  tone={hideStatus.tone}
                  title={hideStatus.title}
                  message={hideStatus.message}
                />
              </div>
            )}

            {hideOutput && (
              <div className="mt-5 flex flex-col gap-3 rounded-xl border border-[#10b981]/35 bg-[#0b1018] p-4 sm:flex-row sm:items-center sm:justify-between animate-vault-in">
                <div>
                  <p className="font-semibold text-[#e6edf6]">Output PNG ready</p>
                  <p className="text-xs text-[#8b9bb0] tabular-nums">
                    {hideOutput.width} × {hideOutput.height} · {formatBytes(hideOutput.blob.size)}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={handleDownloadPng}
                  className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-lg bg-[#10b981] px-4 text-sm font-semibold text-[#04140e] transition-colors hover:bg-[#34d399]"
                >
                  <Download className="h-4 w-4" />
                  Download Output PNG
                </button>
              </div>
            )}
          </section>
        </div>
      ) : (
        <div className="mt-8 grid items-start gap-6 lg:grid-cols-12">
          {/* Upload Stego PNG */}
          <section className="rounded-2xl border border-[#1e2a3a] bg-[#0e141d] p-6 lg:col-span-5">
            <h2 className="font-display text-lg font-bold text-[#e6edf6]">
              1. Upload stego PNG
            </h2>
            <p className="mt-1 mb-4 text-xs text-[#8b9bb0]">
              Choose the PNG image created with File Steganography.
            </p>

            <FileDropzone
              id="file-stego-extract-upload"
              accept="image/png,image/jpeg,image/webp,image/bmp"
              label="Upload encoded PNG"
              hint={`Click to browse or drag and drop (max ${formatBytes(MAX_IMAGE_FILE_BYTES)})`}
              mode="image"
              selectedFile={
                stegoMeta
                  ? {
                      name: stegoMeta.name,
                      size: stegoMeta.size,
                      meta: `${stegoMeta.width} × ${stegoMeta.height}`,
                    }
                  : null
              }
              onFileSelect={handleStegoSelect}
              onClear={resetExtract}
              disabled={isExtracting}
            />

            {stegoMeta && (
              <div className="mt-5 overflow-hidden rounded-xl border border-[#1e2a3a] bg-[#080c12]">
                <img
                  src={stegoMeta.dataUrl}
                  alt="Encoded file container preview"
                  referrerPolicy="no-referrer"
                  className="max-h-64 w-full object-contain"
                />
              </div>
            )}
          </section>

          {/* Decrypt & Download */}
          <section className="rounded-2xl border border-[#1e2a3a] bg-[#0e141d] p-6 lg:col-span-7">
            <h2 className="font-display text-lg font-bold text-[#e6edf6]">
              2. Unlock document
            </h2>
            <p className="mt-1 mb-5 text-xs text-[#8b9bb0]">
              Enter the password that was used when encrypting the file.
            </p>

            <PasswordInput
              id="file-stego-extract-password"
              label="Decryption password"
              value={extractPassword}
              onChange={setExtractPassword}
              required={Boolean(inspection?.found && inspection.encrypted)}
              disabled={isExtracting}
              placeholder="Enter password to extract document"
            />

            <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[#1e2a3a] pt-5">
              <button
                type="button"
                onClick={resetExtract}
                disabled={isExtracting}
                className="inline-flex h-11 items-center gap-2 rounded-lg border border-[#1e2a3a] px-4 text-sm font-medium text-[#8b9bb0] transition-colors hover:border-[#2c3e55] hover:text-[#e6edf6] disabled:opacity-50"
              >
                <RotateCcw className="h-4 w-4" />
                Reset
              </button>

              <button
                type="button"
                onClick={handleExtractFile}
                disabled={!stegoMeta || isExtracting}
                className="inline-flex h-11 items-center gap-2 rounded-lg bg-[#00e5ff] px-6 text-sm font-semibold text-[#061018] transition-colors hover:bg-[#5ceeff] disabled:cursor-not-allowed disabled:opacity-40"
              >
                <ScanSearch className="h-4 w-4" />
                {isExtracting ? 'Decrypting...' : 'Extract Document'}
              </button>
            </div>

            {isExtracting && (
              <div className="mt-5 rounded-xl border border-[#1e2a3a] bg-[#0b1018] p-4">
                <ProgressBar percent={extractProgress.pct} label={extractProgress.label} />
              </div>
            )}

            {extractStatus && (
              <div className="mt-5">
                <StatusBanner
                  tone={extractStatus.tone}
                  title={extractStatus.title}
                  message={extractStatus.message}
                />
              </div>
            )}

            {recovered && (
              <div className="mt-5 flex flex-col gap-4 rounded-xl border border-[#10b981]/35 bg-[#0b1018] p-5 sm:flex-row sm:items-center sm:justify-between animate-vault-in">
                <div className="flex min-w-0 items-center gap-3">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#10b981]/15 text-[#6ee7b7]">
                    <FileKey2 className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-[#e6edf6]">
                      {recovered.result.fileName}
                    </p>
                    <p className="text-xs text-[#8b9bb0] tabular-nums">
                      {formatBytes(recovered.result.data.length)} · {recovered.result.mimeType}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleDownloadRecovered}
                  className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-lg bg-[#10b981] px-4 text-sm font-semibold text-[#04140e] transition-colors hover:bg-[#34d399]"
                >
                  <Download className="h-4 w-4" />
                  Download File
                </button>
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}

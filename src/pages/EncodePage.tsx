import { Download, Lock, RotateCcw, ShieldCheck } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { FileDropzone } from '../components/FileDropzone';
import { PasswordInput } from '../components/PasswordInput';
import { ProgressBar } from '../components/ProgressBar';
import { StatusBanner } from '../components/StatusBanner';
import { ENCRYPTION_OVERHEAD_BYTES } from '../lib/crypto';
import { recordHistoryEvent } from '../lib/history';
import type { AppSettings } from '../lib/settings';
import {
  analyzeCoverImage,
  encodeTextToImage,
  formatBytes,
  getTextByteLength,
  MAX_IMAGE_FILE_BYTES,
  type EncodedOutput,
  type ImageInfo,
} from '../lib/stego';

interface EncodePageProps {
  settings: AppSettings;
}

export function EncodePage({ settings }: EncodePageProps) {
  const imageRef = useRef<HTMLImageElement | null>(null);
  const [imageInfo, setImageInfo] = useState<ImageInfo | null>(null);
  const [message, setMessage] = useState('');
  const [password, setPassword] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState({ pct: 0, label: '' });
  const [output, setOutput] = useState<EncodedOutput | null>(null);
  const [status, setStatus] = useState<{
    tone: 'success' | 'error' | 'info';
    title?: string;
    message: string;
  } | null>(null);

  useEffect(() => {
    return () => {
      if (output?.url) {
        URL.revokeObjectURL(output.url);
      }
    };
  }, [output]);

  const messageBytes = useMemo(() => getTextByteLength(message), [message]);
  const requiredBytes = useMemo(() => {
    if (messageBytes === 0) return 0;
    return messageBytes + (password.length > 0 ? ENCRYPTION_OVERHEAD_BYTES : 0);
  }, [messageBytes, password.length]);

  const capacityPercent = useMemo(() => {
    if (!imageInfo || imageInfo.maxBytes === 0) return 0;
    return Math.min(100, (requiredBytes / imageInfo.maxBytes) * 100);
  }, [imageInfo, requiredBytes]);

  const exceedsCapacity = Boolean(imageInfo && requiredBytes > imageInfo.maxBytes);

  const handleImageSelect = async (file: File) => {
    setStatus(null);
    if (output?.url) {
      URL.revokeObjectURL(output.url);
      setOutput(null);
    }

    try {
      const { image, info } = await analyzeCoverImage(file);
      imageRef.current = image;
      setImageInfo(info);

      if (info.maxBytes < 64) {
        setStatus({
          tone: 'error',
          title: 'Image too small',
          message:
            'This image has very few opaque pixels and cannot safely store a hidden message. Try a larger photo.',
        });
      } else if (file.type !== 'image/png') {
        setStatus({
          tone: 'info',
          message:
            'Cover image loaded. StegoVault will export the encoded result as a lossless PNG so your hidden bits stay intact.',
        });
      }
    } catch (err) {
      imageRef.current = null;
      setImageInfo(null);
      setStatus({
        tone: 'error',
        title: 'Could not load image',
        message: err instanceof Error ? err.message : 'Please select a supported image file.',
      });
    }
  };

  const handleEncode = async () => {
    if (!imageRef.current || !imageInfo) {
      setStatus({ tone: 'error', message: 'Please upload a cover image first.' });
      return;
    }
    if (message.trim().length === 0) {
      setStatus({ tone: 'error', message: 'Please enter a secret message to hide.' });
      return;
    }
    if (exceedsCapacity) {
      setStatus({
        tone: 'error',
        title: 'Message exceeds capacity',
        message: `This image holds up to ${formatBytes(imageInfo.maxBytes)}, but your payload requires ${formatBytes(requiredBytes)}. Choose a higher-resolution image or shorten your message.`,
      });
      void recordHistoryEvent(
        {
          operation: 'text_encode',
          status: 'failure',
          fileName: imageInfo.fileName,
          reason: 'Image capacity exceeded',
        },
        settings.historyRetentionDays,
      );
      return;
    }

    if (output?.url) {
      URL.revokeObjectURL(output.url);
      setOutput(null);
    }

    setStatus(null);
    setIsProcessing(true);
    setProgress({ pct: 5, label: 'Starting...' });

    try {
      const result = await encodeTextToImage({
        image: imageRef.current,
        message,
        password,
        kdfStrength: settings.kdfStrength,
        onProgress: (pct, label) => setProgress({ pct, label }),
      });

      setOutput(result);
      setStatus({
        tone: 'success',
        title: result.encrypted ? 'Message encrypted and hidden' : 'Message hidden successfully',
        message: `${formatBytes(result.bytesWritten)} embedded inside ${result.width} × ${result.height} pixels. Download the PNG below and share it without resizing or converting to JPEG.`,
      });
      void recordHistoryEvent(
        {
          operation: 'text_encode',
          status: 'success',
          fileName: imageInfo.fileName,
        },
        settings.historyRetentionDays,
      );
    } catch (err) {
      setStatus({
        tone: 'error',
        title: 'Encoding failed',
        message: err instanceof Error ? err.message : 'An unexpected error occurred while encoding.',
      });
      void recordHistoryEvent(
        {
          operation: 'text_encode',
          status: 'failure',
          fileName: imageInfo.fileName,
          reason: 'Encoding failed',
        },
        settings.historyRetentionDays,
      );
    } finally {
      setIsProcessing(false);
    }
  };

  const handleDownload = () => {
    if (!output) return;
    const anchor = document.createElement('a');
    anchor.href = output.url;
    anchor.download = `${settings.filenamePrefix}_message_${Date.now()}.png`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();

    if (settings.autoClearAfterDownload) {
      setMessage('');
      setPassword('');
    }
  };

  const handleReset = () => {
    if (output?.url) {
      URL.revokeObjectURL(output.url);
    }
    imageRef.current = null;
    setImageInfo(null);
    setMessage('');
    setPassword('');
    setOutput(null);
    setStatus(null);
    setProgress({ pct: 0, label: '' });
  };

  const canEncode = Boolean(imageInfo && message.length > 0 && !exceedsCapacity && !isProcessing);

  return (
    <div className="mx-auto max-w-6xl px-5 pt-10 pb-8 sm:px-8 animate-vault-in">
      <div className="max-w-2xl">
        <h1 className="font-display text-3xl font-extrabold tracking-tight text-[#e6edf6] sm:text-4xl">
          Encode Message
        </h1>
        <p className="mt-2.5 text-base text-[#8b9bb0]">
          Hide a secret text note inside any image. Add a password to protect it with AES-256-GCM encryption.
        </p>
      </div>

      <div className="mt-8 grid items-start gap-6 lg:grid-cols-12">
        {/* Left Column: Cover Image & Capacity */}
        <section className="rounded-2xl border border-[#1e2a3a] bg-[#0e141d] p-6 lg:col-span-5">
          <h2 className="font-display text-lg font-bold text-[#e6edf6]">
            1. Cover image
          </h2>
          <p className="mt-1 mb-4 text-xs text-[#8b9bb0]">
            Larger images hold longer messages. PNG is preferred, and JPG/WebP are exported as PNG.
          </p>

          <FileDropzone
            id="encode-cover-upload"
            accept="image/png,image/jpeg,image/webp,image/bmp"
            label="Upload cover image"
            hint={`Click to browse or drag and drop (PNG, JPG, WebP · max ${formatBytes(MAX_IMAGE_FILE_BYTES)})`}
            mode="image"
            selectedFile={
              imageInfo
                ? {
                    name: imageInfo.fileName,
                    size: imageInfo.fileSize,
                    meta: `${imageInfo.width} × ${imageInfo.height}`,
                  }
                : null
            }
            onFileSelect={handleImageSelect}
            onClear={handleReset}
            disabled={isProcessing}
          />

          {imageInfo && (
            <div className="mt-5 space-y-4 animate-vault-in">
              <div className="overflow-hidden rounded-xl border border-[#1e2a3a] bg-[#080c12]">
                <img
                  src={imageInfo.dataUrl}
                  alt="Selected cover image preview"
                  referrerPolicy="no-referrer"
                  className="max-h-64 w-full object-contain"
                />
              </div>

              {/* Capacity indicator */}
              <div className="rounded-xl border border-[#1e2a3a] bg-[#0b1018] p-4">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-[#e6edf6]">Image capacity</span>
                  <span
                    className={`font-mono tabular-nums ${
                      exceedsCapacity
                        ? 'text-[#f43f5e]'
                        : capacityPercent > 80
                          ? 'text-[#f59e0b]'
                          : 'text-[#00e5ff]'
                    }`}
                  >
                    {formatBytes(requiredBytes)} / {formatBytes(imageInfo.maxBytes)}
                  </span>
                </div>

                <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-[#1a2433]">
                  <div
                    className={`h-full origin-left rounded-full transition-transform duration-150 ${
                      exceedsCapacity
                        ? 'bg-[#f43f5e]'
                        : capacityPercent > 80
                          ? 'bg-[#f59e0b]'
                          : 'bg-[#00e5ff]'
                    }`}
                    style={{ transform: `scaleX(${Math.min(1, capacityPercent / 100)})` }}
                  />
                </div>

                <p className="mt-2 text-xs text-[#8b9bb0] tabular-nums">
                  {imageInfo.opaquePixels.toLocaleString()} usable pixels
                  {password.length > 0 ? ' · Includes 44 B encryption header' : ''}
                </p>
              </div>
            </div>
          )}
        </section>

        {/* Right Column: Message, Password, Encode & Download */}
        <section className="rounded-2xl border border-[#1e2a3a] bg-[#0e141d] p-6 lg:col-span-7">
          <h2 className="font-display text-lg font-bold text-[#e6edf6]">
            2. Secret message
          </h2>
          <p className="mt-1 mb-4 text-xs text-[#8b9bb0]">
            Write the message you want to conceal. It never leaves this device.
          </p>

          <div>
            <div className="mb-2 flex items-center justify-between">
              <label htmlFor="encode-secret-message" className="text-sm font-medium text-[#e6edf6]">
                Message text
              </label>
              <span className="font-mono text-xs text-[#8b9bb0] tabular-nums">
                {message.length.toLocaleString()} chars · {formatBytes(messageBytes)}
              </span>
            </div>
            <textarea
              id="encode-secret-message"
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              disabled={isProcessing}
              placeholder="Type your secret message, recovery note, or private text here..."
              rows={6}
              className="w-full resize-y rounded-xl border border-[#1e2a3a] bg-[#0b1018] p-4 font-mono text-sm leading-relaxed text-[#e6edf6] placeholder:text-[#5d6f85] transition-colors focus:border-[#00e5ff] focus:outline-none focus:ring-2 focus:ring-[#00e5ff]/20 disabled:opacity-50"
            />
          </div>

          <div className="mt-5">
            <PasswordInput
              id="encode-password"
              label="Encryption password"
              value={password}
              onChange={setPassword}
              placeholder="Leave blank to hide without a password"
              showStrength
              disabled={isProcessing}
              helperText="Recommended: Without a password, anyone using StegoVault can read the hidden message."
            />
          </div>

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
              onClick={handleEncode}
              disabled={!canEncode}
              className="inline-flex h-11 items-center gap-2 rounded-lg bg-[#00e5ff] px-6 text-sm font-semibold text-[#061018] transition-colors duration-150 hover:bg-[#5ceeff] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00e5ff]/70 disabled:cursor-not-allowed disabled:opacity-40"
            >
              {password.length > 0 ? (
                <Lock className="h-4 w-4" />
              ) : (
                <ShieldCheck className="h-4 w-4" />
              )}
              {isProcessing ? 'Processing...' : password.length > 0 ? 'Encrypt and Hide' : 'Hide Message'}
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

          {output && (
            <div className="mt-6 rounded-xl border border-[#10b981]/30 bg-[#0b1018] p-5 animate-vault-in">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h3 className="font-display text-base font-bold text-[#e6edf6]">
                    Encoded PNG ready
                  </h3>
                  <p className="mt-0.5 text-xs text-[#8b9bb0] tabular-nums">
                    {output.width} × {output.height} · {formatBytes(output.blob.size)} PNG file
                  </p>
                </div>

                <button
                  type="button"
                  onClick={handleDownload}
                  className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-lg bg-[#10b981] px-5 text-sm font-semibold text-[#04140e] transition-colors hover:bg-[#34d399]"
                >
                  <Download className="h-4 w-4" />
                  Download Encoded PNG
                </button>
              </div>

              {settings.showOutputPreview && (
                <div className="mt-4 overflow-hidden rounded-lg border border-[#1e2a3a] bg-[#080c12]">
                  <img
                    src={output.url}
                    alt="Encoded PNG output preview"
                    referrerPolicy="no-referrer"
                    className="max-h-56 w-full object-contain"
                  />
                </div>
              )}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

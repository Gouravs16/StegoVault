import { FileUp, ImagePlus, X } from 'lucide-react';
import { useRef, useState } from 'react';
import { formatBytes } from '../lib/stego';

interface FileDropzoneProps {
  id: string;
  accept?: string;
  label: string;
  hint: string;
  mode?: 'image' | 'file';
  selectedFile?: { name: string; size: number; meta?: string } | null;
  onFileSelect: (file: File) => void;
  onClear?: () => void;
  disabled?: boolean;
}

export function FileDropzone({
  id,
  accept,
  label,
  hint,
  mode = 'image',
  selectedFile,
  onFileSelect,
  onClear,
  disabled = false,
}: FileDropzoneProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);

  const openPicker = () => {
    if (!disabled) {
      inputRef.current?.click();
    }
  };

  const handleFiles = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    onFileSelect(files[0]);
    if (inputRef.current) {
      inputRef.current.value = '';
    }
  };

  const Icon = mode === 'image' ? ImagePlus : FileUp;

  return (
    <div>
      <input
        ref={inputRef}
        id={id}
        type="file"
        accept={accept}
        disabled={disabled}
        onChange={(e) => handleFiles(e.target.files)}
        className="sr-only"
      />

      {selectedFile ? (
        <div className="flex items-center justify-between gap-4 rounded-xl border border-[#1e2a3a] bg-[#0b1018] px-4 py-3.5">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#00e5ff]/10 text-[#00e5ff]">
              <Icon className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-[#e6edf6]">{selectedFile.name}</p>
              <p className="text-xs text-[#8b9bb0] tabular-nums">
                {formatBytes(selectedFile.size)}
                {selectedFile.meta ? ` · ${selectedFile.meta}` : ''}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={openPicker}
              disabled={disabled}
              className="rounded-lg border border-[#1e2a3a] px-3 py-1.5 text-xs font-medium text-[#e6edf6] transition-colors hover:border-[#2c3e55] disabled:opacity-50"
            >
              Change
            </button>
            {onClear && (
              <button
                type="button"
                onClick={onClear}
                disabled={disabled}
                aria-label="Remove selected file"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#1e2a3a] text-[#8b9bb0] transition-colors hover:border-[#f43f5e]/50 hover:text-[#f43f5e] disabled:opacity-50"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={openPicker}
          disabled={disabled}
          onDragOver={(e) => {
            e.preventDefault();
            if (!disabled) setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            if (!disabled) handleFiles(e.dataTransfer.files);
          }}
          className={`flex w-full flex-col items-center justify-center rounded-xl border-2 border-dashed px-6 py-10 text-center transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00e5ff]/60 disabled:opacity-50 ${
            dragging
              ? 'border-[#00e5ff] bg-[#00e5ff]/8'
              : 'border-[#263447] bg-[#0b1018]/70 hover:border-[#00e5ff]/60 hover:bg-[#0e1520]'
          }`}
        >
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-[#141c28] text-[#00e5ff]">
            <Icon className="h-6 w-6" />
          </div>
          <span className="text-sm font-semibold text-[#e6edf6]">{label}</span>
          <span className="mt-1 text-xs text-[#8b9bb0]">{hint}</span>
        </button>
      )}
    </div>
  );
}

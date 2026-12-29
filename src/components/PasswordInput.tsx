import { Eye, EyeOff, Lock } from 'lucide-react';
import { useState } from 'react';
import { evaluatePasswordStrength } from '../lib/crypto';

interface PasswordInputProps {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  showStrength?: boolean;
  required?: boolean;
  disabled?: boolean;
  helperText?: string;
}

const TONE_COLOR = {
  dim: 'text-[#8b9bb0]',
  danger: 'text-[#f43f5e]',
  warn: 'text-[#f59e0b]',
  cyan: 'text-[#00e5ff]',
  success: 'text-[#10b981]',
} as const;

const BAR_COLOR = {
  dim: 'bg-[#1e2a3a]',
  danger: 'bg-[#f43f5e]',
  warn: 'bg-[#f59e0b]',
  cyan: 'bg-[#00e5ff]',
  success: 'bg-[#10b981]',
} as const;

export function PasswordInput({
  id,
  label,
  value,
  onChange,
  placeholder = 'Enter encryption password',
  showStrength = false,
  required = false,
  disabled = false,
  helperText,
}: PasswordInputProps) {
  const [visible, setVisible] = useState(false);
  const strength = showStrength ? evaluatePasswordStrength(value) : null;

  return (
    <div>
      <div className="mb-2 flex items-center justify-between gap-2">
        <label htmlFor={id} className="flex items-center gap-1.5 text-sm font-medium text-[#e6edf6]">
          <Lock className="h-3.5 w-3.5 text-[#8b9bb0]" />
          <span>{label}</span>
          {!required && <span className="text-xs font-normal text-[#8b9bb0]">(optional)</span>}
        </label>
        {strength && value.length > 0 && (
          <span className={`text-xs font-medium ${TONE_COLOR[strength.tone]}`}>
            {strength.label}
          </span>
        )}
      </div>

      <div className="relative">
        <input
          id={id}
          type={visible ? 'text' : 'password'}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          disabled={disabled}
          autoComplete="off"
          className="h-11 w-full rounded-lg border border-[#1e2a3a] bg-[#0b1018] pl-3.5 pr-11 text-sm text-[#e6edf6] placeholder:text-[#5d6f85] transition-colors focus:border-[#00e5ff] focus:outline-none focus:ring-2 focus:ring-[#00e5ff]/20 disabled:opacity-50"
        />
        <button
          type="button"
          onClick={() => setVisible((prev) => !prev)}
          aria-label={visible ? 'Hide password' : 'Show password'}
          className="absolute right-1.5 top-1.5 inline-flex h-8 w-8 items-center justify-center rounded-md text-[#8b9bb0] transition-colors hover:bg-[#141c28] hover:text-[#e6edf6]"
        >
          {visible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
        </button>
      </div>

      {strength && value.length > 0 && (
        <div className="mt-2 grid grid-cols-4 gap-1.5" aria-hidden="true">
          {[1, 2, 3, 4].map((step) => (
            <div
              key={step}
              className={`h-1 rounded-full transition-colors ${
                step <= strength.score ? BAR_COLOR[strength.tone] : 'bg-[#1e2a3a]'
              }`}
            />
          ))}
        </div>
      )}

      {helperText && <p className="mt-1.5 text-xs text-[#8b9bb0]">{helperText}</p>}
    </div>
  );
}

import { AlertCircle, CheckCircle2, Info } from 'lucide-react';

interface StatusBannerProps {
  tone: 'success' | 'error' | 'info';
  title?: string;
  message: string;
}

export function StatusBanner({ tone, title, message }: StatusBannerProps) {
  const styles =
    tone === 'success'
      ? 'border-[#10b981]/35 bg-[#10b981]/10 text-[#6ee7b7]'
      : tone === 'error'
        ? 'border-[#f43f5e]/35 bg-[#f43f5e]/10 text-[#fda4af]'
        : 'border-[#00e5ff]/30 bg-[#00e5ff]/8 text-[#a5f3fc]';

  const Icon =
    tone === 'success' ? CheckCircle2 : tone === 'error' ? AlertCircle : Info;

  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      className={`flex items-start gap-3 rounded-xl border px-4 py-3.5 text-sm animate-vault-in ${styles}`}
    >
      <Icon className="mt-0.5 h-4.5 w-4.5 shrink-0" />
      <div className="min-w-0 leading-relaxed">
        {title && <p className="font-semibold text-[#e6edf6]">{title}</p>}
        <p className={title ? 'mt-0.5' : ''}>{message}</p>
      </div>
    </div>
  );
}

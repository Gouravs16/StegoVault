import { Menu, X } from 'lucide-react';
import { useState } from 'react';

export type PageId = 'home' | 'encode' | 'decode' | 'files' | 'history' | 'about';

interface NavbarProps {
  currentPage: PageId;
  onNavigate: (page: PageId) => void;
}

const NAV_ITEMS: { id: PageId; label: string }[] = [
  { id: 'home', label: 'Home' },
  { id: 'encode', label: 'Encode' },
  { id: 'decode', label: 'Decode' },
  { id: 'files', label: 'File Steganography' },
  { id: 'history', label: 'History' },
  { id: 'about', label: 'About' },
];

export function StegoLogoMark({ className = 'w-7 h-7' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <rect
        x="2"
        y="2"
        width="28"
        height="28"
        rx="7"
        fill="#0e141d"
        stroke="#00e5ff"
        strokeWidth="1.5"
      />
      {/* Subtle pixel matrix inside the vault frame */}
      <rect x="8" y="8" width="4" height="4" rx="1" fill="#00e5ff" fillOpacity="0.28" />
      <rect x="14" y="8" width="4" height="4" rx="1" fill="#8b5cf6" fillOpacity="0.55" />
      <rect x="20" y="8" width="4" height="4" rx="1" fill="#00e5ff" fillOpacity="0.9" />
      <rect x="8" y="14" width="4" height="4" rx="1" fill="#8b5cf6" fillOpacity="0.35" />
      <rect x="14" y="14" width="4" height="4" rx="1" fill="#00e5ff" />
      <rect x="20" y="14" width="4" height="4" rx="1" fill="#00e5ff" fillOpacity="0.25" />
      <rect x="8" y="20" width="4" height="4" rx="1" fill="#00e5ff" fillOpacity="0.7" />
      <rect x="14" y="20" width="4" height="4" rx="1" fill="#8b5cf6" fillOpacity="0.85" />
      <rect x="20" y="20" width="4" height="4" rx="1" fill="#00e5ff" fillOpacity="0.3" />
    </svg>
  );
}

export function Navbar({ currentPage, onNavigate }: NavbarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleSelect = (page: PageId) => {
    onNavigate(page);
    setMobileOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <header className="sticky top-0 z-40 border-b border-[#1e2a3a]/80 bg-[#080c12]/85 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-8 px-5 sm:px-8">
        {/* Zone 1: Brand wordmark */}
        <button
          type="button"
          onClick={() => handleSelect('home')}
          className="flex shrink-0 items-center gap-2.5 whitespace-nowrap text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00e5ff]/60 rounded-lg"
        >
          <StegoLogoMark className="h-7 w-7 shrink-0" />
          <span className="font-display text-lg font-bold tracking-tight text-[#e6edf6]">
            Stego<span className="text-[#00e5ff]">Vault</span>
          </span>
        </button>

        {/* Zone 2: Desktop navigation links */}
        <nav aria-label="Main navigation" className="hidden lg:flex items-center gap-5">
          {NAV_ITEMS.map((item) => {
            const active = currentPage === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelect(item.id)}
                className={`relative whitespace-nowrap shrink-0 py-1.5 text-sm font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00e5ff]/60 rounded ${
                  active
                    ? 'text-[#00e5ff]'
                    : 'text-[#8b9bb0] hover:text-[#e6edf6]'
                }`}
              >
                {item.label}
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 -bottom-[17px] h-[2px] bg-[#00e5ff]"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Single primary CTA on desktop + mobile toggle */}
        <div className="flex shrink-0 items-center gap-3">
          <button
            type="button"
            onClick={() => handleSelect('encode')}
            className="hidden lg:inline-flex shrink-0 items-center whitespace-nowrap rounded-lg bg-[#00e5ff] px-4 py-2 text-sm font-semibold text-[#061018] transition-colors duration-150 hover:bg-[#5ceeff] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00e5ff]/70 focus-visible:ring-offset-2 focus-visible:ring-offset-[#080c12]"
          >
            Encode Message
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[#1e2a3a] text-[#e6edf6] transition-colors hover:border-[#2c3e55] lg:hidden"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile navigation drawer */}
      {mobileOpen && (
        <nav
          aria-label="Mobile navigation"
          className="border-t border-[#1e2a3a] bg-[#0b1018] px-5 py-3 lg:hidden animate-vault-in"
        >
          <div className="flex flex-col gap-1">
            {NAV_ITEMS.map((item) => {
              const active = currentPage === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelect(item.id)}
                  className={`flex h-11 items-center rounded-lg px-3 text-left text-sm font-medium transition-colors ${
                    active
                      ? 'bg-[#00e5ff]/10 text-[#00e5ff]'
                      : 'text-[#8b9bb0] hover:bg-[#141c28] hover:text-[#e6edf6]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>
        </nav>
      )}
    </header>
  );
}

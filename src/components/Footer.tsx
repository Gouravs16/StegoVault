import type { PageId } from './Navbar';

interface FooterProps {
  onNavigate: (page: PageId) => void;
}

export function Footer({ onNavigate }: FooterProps) {
  const go = (page: PageId) => {
    onNavigate(page);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <footer className="mt-20 border-t border-[#1e2a3a]/80 bg-[#080c12]">
      <div className="mx-auto flex max-w-6xl flex-col gap-6 px-5 py-10 sm:flex-row sm:items-center sm:justify-between sm:px-8">
        <div>
          <p className="font-display text-base font-bold text-[#e6edf6]">
            Stego<span className="text-[#00e5ff]">Vault</span>
          </p>
          <p className="mt-1 text-sm text-[#8b9bb0]">
            Hidden in Plain Sight. Everything stays in your browser.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-[#8b9bb0]">
          <button type="button" onClick={() => go('encode')} className="hover:text-[#e6edf6] transition-colors">
            Encode
          </button>
          <button type="button" onClick={() => go('decode')} className="hover:text-[#e6edf6] transition-colors">
            Decode
          </button>
          <button type="button" onClick={() => go('files')} className="hover:text-[#e6edf6] transition-colors">
            File Steganography
          </button>
          <button type="button" onClick={() => go('history')} className="hover:text-[#e6edf6] transition-colors">
            History
          </button>
          <button type="button" onClick={() => go('about')} className="hover:text-[#e6edf6] transition-colors">
            About & Settings
          </button>
        </div>
      </div>
    </footer>
  );
}

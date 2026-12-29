import { ArrowRight, FileKey2, Lock, ScanSearch, ShieldCheck } from 'lucide-react';
import { HeroVaultIllustration } from '../components/Illustrations';
import type { PageId } from '../components/Navbar';

interface HomePageProps {
  onNavigate: (page: PageId) => void;
}

const STEPS = [
  {
    number: '01',
    title: 'Write and encrypt',
    description:
      'Choose a cover image and type your secret message. Add an optional password to lock it with AES-256-GCM encryption before hiding.',
    icon: Lock,
  },
  {
    number: '02',
    title: 'Embed in pixels',
    description:
      'StegoVault swaps only the least significant bit of each opaque red, green, and blue pixel channel. The image looks identical to the original.',
    icon: ShieldCheck,
  },
  {
    number: '03',
    title: 'Share and decode',
    description:
      'Download the lossless PNG and send it anywhere that preserves PNG quality. Upload it on the Decode page anytime to reveal your message.',
    icon: ScanSearch,
  },
];

export function HomePage({ onNavigate }: HomePageProps) {
  return (
    <div className="animate-vault-in">
      {/* Hero section */}
      <section className="mx-auto max-w-6xl px-5 pt-14 pb-16 sm:px-8 lg:pt-20 lg:pb-24">
        <div className="grid items-center gap-12 lg:grid-cols-12 lg:gap-10">
          <div className="lg:col-span-6">
            <p className="text-sm font-medium text-[#00e5ff]">
              Hidden in Plain Sight
            </p>

            <h1 className="mt-4 font-display text-4xl font-extrabold leading-[1.06] tracking-tight text-[#e6edf6] text-balance sm:text-5xl lg:text-[3.5rem]">
              Hide Your Secrets in{' '}
              <span className="bg-gradient-to-r from-[#00e5ff] to-[#8b5cf6] bg-clip-text text-transparent">
                Plain Sight.
              </span>
            </h1>

            <p className="mt-6 max-w-xl text-base leading-relaxed text-[#a0b0c4] sm:text-lg">
              Image steganography lets you tuck private messages inside ordinary photos
              without changing how they look. StegoVault encrypts and hides your data
              right inside your browser—nothing is ever uploaded to a server.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3.5">
              <button
                type="button"
                onClick={() => onNavigate('encode')}
                className="inline-flex h-12 items-center gap-2 whitespace-nowrap rounded-lg bg-[#00e5ff] px-6 text-sm font-semibold text-[#061018] transition-colors duration-150 hover:bg-[#5ceeff] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00e5ff]/70"
              >
                Encode Message
                <ArrowRight className="h-4 w-4" />
              </button>

              <button
                type="button"
                onClick={() => onNavigate('decode')}
                className="inline-flex h-12 items-center gap-2 whitespace-nowrap rounded-lg border border-[#263447] bg-[#0e141d] px-6 text-sm font-semibold text-[#e6edf6] transition-colors duration-150 hover:border-[#00e5ff]/60 hover:text-[#00e5ff] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00e5ff]/60"
              >
                Decode Message
              </button>
            </div>

            <p className="mt-6 text-xs text-[#8b9bb0]">
              Runs locally in your browser · AES-256-GCM encryption · Lossless PNG output
            </p>
          </div>

          <div className="lg:col-span-6">
            <HeroVaultIllustration />
          </div>
        </div>
      </section>

      {/* Quiet divider */}
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <div className="h-px w-full bg-[#1e2a3a]" />
      </div>

      {/* How It Works */}
      <section className="mx-auto max-w-6xl px-5 py-16 sm:px-8 lg:py-22">
        <div className="max-w-2xl">
          <h2 className="font-display text-3xl font-bold tracking-tight text-[#e6edf6]">
            How it works
          </h2>
          <p className="mt-3 text-base text-[#8b9bb0]">
            Three straightforward steps to conceal a message inside an image and recover it later.
          </p>
        </div>

        <div className="mt-10 grid gap-6 md:grid-cols-3">
          {STEPS.map((step) => {
            const Icon = step.icon;
            return (
              <div
                key={step.number}
                className="rounded-2xl border border-[#1e2a3a] bg-[#0e141d] p-7 transition-colors duration-150 hover:border-[#2c3e55]"
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-sm font-bold text-[#00e5ff] tabular-nums">
                    {step.number}
                  </span>
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#141c28] text-[#8b5cf6]">
                    <Icon className="h-5 w-5" />
                  </div>
                </div>
                <h3 className="mt-6 font-display text-xl font-bold text-[#e6edf6]">
                  {step.title}
                </h3>
                <p className="mt-3 text-sm leading-relaxed text-[#94a6bc]">
                  {step.description}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Advanced Feature Callout */}
      <section className="mx-auto max-w-6xl px-5 sm:px-8">
        <div className="flex flex-col justify-between gap-6 rounded-2xl border border-[#1e2a3a] bg-[#0e141d] p-8 sm:flex-row sm:items-center">
          <div className="flex items-start gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#8b5cf6]/15 text-[#c4b5fd]">
              <FileKey2 className="h-6 w-6" />
            </div>
            <div>
              <h3 className="font-display text-xl font-bold text-[#e6edf6]">
                Need to hide a document instead of text?
              </h3>
              <p className="mt-1.5 max-w-xl text-sm leading-relaxed text-[#94a6bc]">
                Use File Steganography to encrypt a PDF, note, or small archive and embed it
                inside a high-resolution PNG with its original filename preserved.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onNavigate('files')}
            className="inline-flex h-11 shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-lg border border-[#8b5cf6]/50 bg-[#8b5cf6]/12 px-5 text-sm font-semibold text-[#ddd6fe] transition-colors duration-150 hover:bg-[#8b5cf6]/20"
          >
            Open File Mode
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </section>
    </div>
  );
}

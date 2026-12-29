# StegoVault

**Hidden in Plain Sight.**

StegoVault is a privacy-first, browser-side image steganography web application that lets you hide secret text messages and small documents inside ordinary images using **AES-256-GCM encryption** and **Least Significant Bit (LSB) steganography**. All image processing, encryption, decryption, and activity history stay entirely inside your browser—nothing is ever uploaded to a server.

---

## Screenshots

### Home Page
![StegoVault Home Page](docs/screenshots/01-home.png)

### Encode Message
![StegoVault Encode Message Page](docs/screenshots/02-encode.png)

### Decode Message
![StegoVault Decode Message Page](docs/screenshots/03-decode.png)

### File Steganography
![StegoVault File Steganography Page](docs/screenshots/04-file-steganography.png)

### Local Activity History
![StegoVault Local Activity History Page](docs/screenshots/05-history.png)

### About & Settings
![StegoVault About and Settings Page](docs/screenshots/06-about-settings.png)

### Mobile Layout
<img src="docs/screenshots/07-mobile-home.png" alt="StegoVault Mobile Home Layout" width="320" />

---

## Features

- **Text Steganography (Encode & Decode)**: Hide plain or password-encrypted UTF-8 messages inside PNG, JPG, WebP, or BMP cover images and export as lossless PNG. Live capacity indicator accounts for encryption overhead.
- **File Steganography**: Advanced mode for encrypting and embedding documents (PDFs, notes, keys, small archives up to 10 MB) inside high-resolution images with filename preservation and safe sanitization on extraction.
- **Local Activity History (IndexedDB)**: Tracks operation type, timestamp, sanitized filename, and pass/fail status locally in IndexedDB with filtering, single-record deletion, bulk clear, and configurable automatic expiration (`7d`, `30d`, `90d`, or `Never`). Never stores secret messages, passwords, encryption keys, or decrypted text.
- **Configurable Settings**: Customize output filename prefix, PBKDF2 key derivation strength (`600,000` Standard / `900,000` High), auto-clear after download, encoded image preview, and history expiration.
- **Zero External Requests**: Uses local system font stacks with no external font or analytics requests.

---

## Security Highlights

- **Encryption**: Web Crypto API `AES-256-GCM` with 16-byte random salt, 12-byte random IV, and 128-bit authentication tag.
- **Key Derivation**: `PBKDF2-HMAC-SHA256` defaulting to **600,000 iterations** (with a **900,000** high-strength option) for new `v2` payloads; legacy `v1` payloads (`100,000` / `250,000`) remain decryptable.
- **Binary Frame & Bounds Safety**: Custom `SVLT` header (magic bytes, version, flags, payload length). Payload lengths and reserved flag bits are strictly validated against both a 12 MB hard cap and actual opaque pixel capacity **before** allocating decode buffers.
- **Opaque Pixel Masking**: Only embeds/reads RGB LSBs on strictly opaque pixels (`alpha === 255`) so browser alpha premultiplication cannot corrupt hidden data.
- **Upload & Download Safeguards**:
  - Image allowlist: `PNG`, `JPG`, `WebP`, `BMP` (SVG blocked).
  - Limits: 20 MB max image file, 8,192 px max per side, 25 MP max resolution, 10 MB max hidden document.
  - Recovered filenames are sanitized against path traversal, control characters, bidirectional overrides, and reserved Windows device names.
  - Extracted files download as `application/octet-stream` blobs.

---

## Project Structure

```text
├── docs/screenshots/          # Application screenshots used in this README
├── index.html                 # HTML entry point (no external font/CDN links)
├── package.json               # Scripts and dependencies
└── src/
    ├── App.tsx                # Root layout and page routing
    ├── index.css              # Tailwind v4 theme tokens and system font stacks
    ├── main.tsx               # React entry point
    ├── components/
    │   ├── FileDropzone.tsx   # Drag-and-drop file/image upload component
    │   ├── Footer.tsx         # App footer with navigation shortcuts
    │   ├── Illustrations.tsx  # Inline SVG security and LSB diagrams
    │   ├── Navbar.tsx         # Responsive navigation bar
    │   ├── PasswordInput.tsx  # Password field with visibility toggle and strength meter
    │   ├── ProgressBar.tsx    # Operation progress indicator
    │   └── StatusBanner.tsx   # Accessible success, error, and info banners
    ├── lib/
    │   ├── crypto.ts          # AES-256-GCM encryption & PBKDF2-HMAC-SHA256 derivation
    │   ├── history.ts         # Metadata-only IndexedDB Local Activity History
    │   ├── settings.ts        # localStorage preferences and retention helpers
    │   └── stego.ts           # LSB encoding/decoding, validation, and sanitization
    └── pages/
        ├── HomePage.tsx       # Landing page and How It Works overview
        ├── EncodePage.tsx     # Text encoding workflow
        ├── DecodePage.tsx     # Text/file extraction workflow
        ├── FileStegoPage.tsx  # Document hiding and extraction
        ├── HistoryPage.tsx    # Local Activity History viewer and controls
        └── AboutPage.tsx      # Steganography explainer, privacy notes, and settings
```

---

## Tech Stack

- **UI & Build**: React 19, TypeScript, Vite, Tailwind CSS v4, Lucide Icons
- **Cryptography**: Native Web Crypto API (`AES-256-GCM`, `PBKDF2-HMAC-SHA256`)
- **Image Processing**: HTML5 Canvas 2D API
- **Local Persistence**: IndexedDB (activity metadata) & `localStorage` (settings)

---

## Getting Started

### Prerequisites
- Node.js 20.19+ or 22.12+ (or Bun)

### Install Dependencies
```bash
npm install
```

### Run Development Server
```bash
npm run dev
```
The app runs at `http://localhost:3000`.

### Type-Check & Production Build
```bash
npm run lint     # Runs tsc --noEmit
npm run build    # Builds production bundle into dist/
npm run preview  # Previews the built app locally
```

### Publish with GitHub Pages
The GitHub Actions workflow in `.github/workflows/deploy.yml` builds and deploys the site whenever changes are pushed to `main`.

1. Push this project to a GitHub repository.
2. In the repository, open **Settings → Pages** and set the source to **GitHub Actions**.
3. Push to `main` or manually run **Deploy to GitHub Pages** from the **Actions** tab.

The workflow configures Vite for the repository's Pages URL automatically.

---

## Important Usage Note

Always share encoded images as **lossless PNG attachments** (email, file transfer, or cloud drive). Social media platforms and messaging apps frequently resize or re-compress photos to JPEG, which destroys the least significant bits and erases hidden messages.

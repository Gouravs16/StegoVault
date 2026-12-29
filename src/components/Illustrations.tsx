export function HeroVaultIllustration() {
  return (
    <div className="relative mx-auto w-full max-w-md select-none">
      <svg
        viewBox="0 0 460 360"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        role="img"
        aria-label="Illustration showing a secret message encrypted and embedded inside image pixels"
        className="h-auto w-full drop-shadow-[0_24px_48px_rgba(0,0,0,0.45)]"
      >
        <defs>
          <linearGradient id="sv-frame-grad" x1="40" y1="30" x2="420" y2="330" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#141c28" />
            <stop offset="100%" stopColor="#0b1018" />
          </linearGradient>
          <linearGradient id="sv-horizon" x1="72" y1="165" x2="388" y2="275" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#00e5ff" stopOpacity="0.22" />
            <stop offset="55%" stopColor="#8b5cf6" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#0e141d" stopOpacity="0.1" />
          </linearGradient>
          <linearGradient id="sv-mountain-1" x1="80" y1="145" x2="270" y2="270" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#1f2e42" />
            <stop offset="100%" stopColor="#0e1520" />
          </linearGradient>
          <linearGradient id="sv-mountain-2" x1="210" y1="120" x2="388" y2="270" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#26334d" />
            <stop offset="100%" stopColor="#101826" />
          </linearGradient>
          <linearGradient id="sv-beam" x1="120" y1="104" x2="340" y2="104" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#00e5ff" stopOpacity="0.1" />
            <stop offset="50%" stopColor="#00e5ff" stopOpacity="0.85" />
            <stop offset="100%" stopColor="#8b5cf6" stopOpacity="0.15" />
          </linearGradient>
        </defs>

        {/* Outer carrier PNG frame */}
        <rect
          x="28"
          y="24"
          width="404"
          height="312"
          rx="18"
          fill="url(#sv-frame-grad)"
          stroke="#1e2a3a"
          strokeWidth="1.5"
        />

        {/* Top chrome bar */}
        <line x1="28" y1="62" x2="432" y2="62" stroke="#1e2a3a" strokeWidth="1" />
        <circle cx="52" cy="43" r="4" fill="#2c3e55" />
        <circle cx="67" cy="43" r="4" fill="#2c3e55" />
        <circle cx="82" cy="43" r="4" fill="#2c3e55" />
        <text
          x="104"
          y="47"
          fill="#8b9bb0"
          fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
          fontSize="11"
        >
          cover_photo.png
        </text>
        <text
          x="408"
          y="47"
          textAnchor="end"
          fill="#00e5ff"
          fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
          fontSize="10"
        >
          AES-256-GCM
        </text>

        {/* Image viewport inside frame */}
        <rect x="48" y="82" width="364" height="196" rx="10" fill="#0b111b" stroke="#1e2a3a" strokeWidth="1" />
        <rect x="48" y="82" width="364" height="196" rx="10" fill="url(#sv-horizon)" />

        {/* Subtle geometric sun / moon */}
        <circle cx="122" cy="132" r="24" fill="#00e5ff" fillOpacity="0.14" />
        <circle cx="122" cy="132" r="14" fill="#00e5ff" fillOpacity="0.28" />

        {/* Landscape silhouettes representing a normal cover image */}
        <path d="M48 242 L138 164 L212 222 L292 142 L396 232 L412 248 L412 278 L48 278 Z" fill="url(#sv-mountain-1)" />
        <path d="M182 278 L286 154 L368 232 L412 198 L412 278 Z" fill="url(#sv-mountain-2)" opacity="0.88" />

        {/* Horizontal scan line */}
        <line x1="48" y1="184" x2="412" y2="184" stroke="url(#sv-beam)" strokeWidth="1.5" />

        {/* Magnified pixel matrix overlay card */}
        <g transform="translate(132, 134)">
          <rect width="196" height="96" rx="10" fill="#0a0f17" fillOpacity="0.94" stroke="#00e5ff" strokeOpacity="0.55" strokeWidth="1.2" />
          <text x="14" y="21" fill="#8b9bb0" fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace" fontSize="9">
            LSB Pixel Channel Data
          </text>
          {/* Row 1 */}
          <rect x="14" y="31" width="52" height="18" rx="4" fill="#141c28" stroke="#1e2a3a" />
          <text x="20" y="43" fill="#8b9bb0" fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace" fontSize="9">
            R 10110
          </text>
          <text x="56" y="43" fill="#00e5ff" fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace" fontSize="9" fontWeight="700">
            1
          </text>
          <rect x="72" y="31" width="52" height="18" rx="4" fill="#141c28" stroke="#1e2a3a" />
          <text x="78" y="43" fill="#8b9bb0" fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace" fontSize="9">
            G 01101
          </text>
          <text x="114" y="43" fill="#00e5ff" fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace" fontSize="9" fontWeight="700">
            0
          </text>
          <rect x="130" y="31" width="52" height="18" rx="4" fill="#141c28" stroke="#1e2a3a" />
          <text x="136" y="43" fill="#8b9bb0" fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace" fontSize="9">
            B 11001
          </text>
          <text x="172" y="43" fill="#8b5cf6" fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace" fontSize="9" fontWeight="700">
            1
          </text>

          {/* Row 2 */}
          <rect x="14" y="55" width="52" height="18" rx="4" fill="#141c28" stroke="#1e2a3a" />
          <text x="20" y="67" fill="#8b9bb0" fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace" fontSize="9">
            R 01001
          </text>
          <text x="56" y="67" fill="#8b5cf6" fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace" fontSize="9" fontWeight="700">
            0
          </text>
          <rect x="72" y="55" width="52" height="18" rx="4" fill="#141c28" stroke="#1e2a3a" />
          <text x="78" y="67" fill="#8b9bb0" fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace" fontSize="9">
            G 10011
          </text>
          <text x="114" y="67" fill="#00e5ff" fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace" fontSize="9" fontWeight="700">
            1
          </text>
          <rect x="130" y="55" width="52" height="18" rx="4" fill="#141c28" stroke="#1e2a3a" />
          <text x="136" y="67" fill="#8b9bb0" fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace" fontSize="9">
            B 00110
          </text>
          <text x="172" y="67" fill="#00e5ff" fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace" fontSize="9" fontWeight="700">
            0
          </text>

          <text x="14" y="87" fill="#67f0ff" fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace" fontSize="8.5">
            Changed by ±1 color value · Invisible to eye
          </text>
        </g>

        {/* Bottom metadata bar */}
        <text x="48" y="308" fill="#8b9bb0" fontFamily="system-ui, -apple-system, sans-serif" fontSize="12">
          Plaintext → Encrypted bytes → RGB least significant bits
        </text>
      </svg>
    </div>
  );
}

export function LsbDiagramIllustration() {
  return (
    <svg
      viewBox="0 0 640 164"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label="Diagram comparing an original RGB byte and a modified RGB byte with a single hidden bit"
      className="h-auto w-full"
    >
      <rect x="1" y="1" width="638" height="162" rx="12" fill="#0b1018" stroke="#1e2a3a" />

      {/* Left box: Original Pixel */}
      <text x="28" y="34" fill="#8b9bb0" fontFamily="system-ui, -apple-system, sans-serif" fontSize="12" fontWeight="600">
        Original Red Channel (Value: 182)
      </text>
      <g transform="translate(28, 48)">
        {['1', '0', '1', '1', '0', '1', '1', '0'].map((bit, idx) => (
          <g key={idx} transform={`translate(${idx * 28}, 0)`}>
            <rect
              width="24"
              height="32"
              rx="5"
              fill={idx === 7 ? '#1e2a3a' : '#141c28'}
              stroke={idx === 7 ? '#8b5cf6' : '#263447'}
            />
            <text
              x="12"
              y="21"
              textAnchor="middle"
              fill={idx === 7 ? '#c4b5fd' : '#e6edf6'}
              fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
              fontSize="13"
              fontWeight="700"
            >
              {bit}
            </text>
          </g>
        ))}
        <rect x="0" y="44" width="220" height="28" rx="6" fill="rgb(182, 92, 130)" />
        <text x="110" y="62" textAnchor="middle" fill="#080c12" fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace" fontSize="10" fontWeight="700">
          RGB(182, 92, 130)
        </text>
      </g>

      {/* Arrow */}
      <g transform="translate(278, 56)">
        <line x1="0" y1="8" x2="72" y2="8" stroke="#00e5ff" strokeWidth="1.5" strokeDasharray="4 4" />
        <path d="M68 2 L78 8 L68 14" stroke="#00e5ff" strokeWidth="1.5" fill="none" />
        <text x="39" y="-2" textAnchor="middle" fill="#00e5ff" fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace" fontSize="10">
          Hide bit 1
        </text>
      </g>

      {/* Right box: Encoded Pixel */}
      <text x="386" y="34" fill="#e6edf6" fontFamily="system-ui, -apple-system, sans-serif" fontSize="12" fontWeight="600">
        Modified Red Channel (Value: 183)
      </text>
      <g transform="translate(386, 48)">
        {['1', '0', '1', '1', '0', '1', '1', '1'].map((bit, idx) => (
          <g key={idx} transform={`translate(${idx * 28}, 0)`}>
            <rect
              width="24"
              height="32"
              rx="5"
              fill={idx === 7 ? 'rgba(0,229,255,0.16)' : '#141c28'}
              stroke={idx === 7 ? '#00e5ff' : '#263447'}
            />
            <text
              x="12"
              y="21"
              textAnchor="middle"
              fill={idx === 7 ? '#00e5ff' : '#e6edf6'}
              fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
              fontSize="13"
              fontWeight="700"
            >
              {bit}
            </text>
          </g>
        ))}
        <rect x="0" y="44" width="220" height="28" rx="6" fill="rgb(183, 92, 130)" />
        <text x="110" y="62" textAnchor="middle" fill="#080c12" fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace" fontSize="10" fontWeight="700">
          RGB(183, 92, 130)
        </text>
      </g>

      <text x="320" y="144" textAnchor="middle" fill="#8b9bb0" fontFamily="system-ui, -apple-system, sans-serif" fontSize="12">
        A difference of 1 out of 255 shades is impossible for the human eye to detect.
      </text>
    </svg>
  );
}

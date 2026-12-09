interface CoachAvatarProps {
  size?: number;
  className?: string;
}

/**
 * Illustrated Coach avatar SVG styled for Blindspot's dark charcoal + brass palette.
 */
export function CoachAvatar({ size = 56, className = "" }: CoachAvatarProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      className={`shrink-0 ${className}`}
      role="img"
      aria-label="Chess Coach avatar"
    >
      {/* Outer badge frame */}
      <circle cx="32" cy="32" r="30" fill="var(--bg-surface-elevated)" stroke="var(--border-strong)" strokeWidth="2" />
      <circle cx="32" cy="32" r="27" fill="var(--bg-canvas)" opacity="0.55" />

      {/* Shoulders / tweed jacket */}
      <path
        d="M14 55C16.2 45.2 23 41 32 41C41 41 47.8 45.2 50 55"
        fill="#334155"
      />
      <path
        d="M25.5 41.5L32 50L38.5 41.5"
        fill="var(--text-primary)"
        opacity="0.92"
      />
      {/* Brass tie / collar pin */}
      <path d="M32 45L34 52L32 55L30 52L32 45Z" fill="var(--accent-brass)" />

      {/* Neck & Head */}
      <rect x="28" y="34" width="8" height="8" rx="3" fill="#dfbaa0" />
      <circle cx="32" cy="27" r="11" fill="#ecc9b0" />

      {/* Hair & beard (distinguished tactician look) */}
      <path
        d="M21 25C21 17.8 25.8 14 32 14C38.2 14 43 17.8 43 25C41.5 21.5 37.8 19.8 32 19.8C26.2 19.8 22.5 21.5 21 25Z"
        fill="#4b5563"
      />
      <path
        d="M23.5 30.5C24.5 35.4 27.9 38.5 32 38.5C36.1 38.5 39.5 35.4 40.5 30.5C38.6 32.8 35.6 33.8 32 33.8C28.4 33.8 25.4 32.8 23.5 30.5Z"
        fill="#4b5563"
      />

      {/* Glasses */}
      <circle cx="27.5" cy="26.8" r="3.4" stroke="var(--bg-canvas)" strokeWidth="1.6" fill="rgba(255,255,255,0.12)" />
      <circle cx="36.5" cy="26.8" r="3.4" stroke="var(--bg-canvas)" strokeWidth="1.6" fill="rgba(255,255,255,0.12)" />
      <line x1="30.9" y1="26.8" x2="33.1" y2="26.8" stroke="var(--bg-canvas)" strokeWidth="1.6" />

      {/* Eyes */}
      <circle cx="27.5" cy="26.8" r="1.05" fill="var(--bg-canvas)" />
      <circle cx="36.5" cy="26.8" r="1.05" fill="var(--bg-canvas)" />

      {/* Subtle warm smile */}
      <path
        d="M29.5 32.2C30.4 33.1 33.6 33.1 34.5 32.2"
        stroke="#9a6e54"
        strokeWidth="1.4"
        strokeLinecap="round"
      />

      {/* Small green active dot */}
      <circle cx="52" cy="50" r="5" fill="var(--accent-primary)" stroke="var(--bg-surface)" strokeWidth="2" />
    </svg>
  );
}

export function BlindspotMark({ size = 28 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      fill="none"
      role="img"
      aria-label="Blindspot emblem"
      className="shrink-0"
    >
      <defs>
        <mask id="bs-sightline-gap">
          <rect width="100" height="100" fill="#FFFFFF" />
          <line x1="10" y1="90" x2="90" y2="10" stroke="#000000" strokeWidth="5.5" />
        </mask>
      </defs>
      <rect width="100" height="100" rx="22" fill="#14161A" />
      <g mask="url(#bs-sightline-gap)">
        <g>
          <path d="M24 75 C14 60 14 38 29 20 C23 35 23 58 28 71 Z" fill="#F4F3EF" />
          <path d="M22 34 C32 15 57 10 75 23 L70 27 C55 17 34 21 22 34 Z" fill="#F4F3EF" />
          <path d="M31 25 C43 18 58 19 69 27 L66 29 C56 22 43 22 31 25 Z" fill="#F4F3EF" />
        </g>
        <g transform="rotate(180 50 50)">
          <path d="M24 75 C14 60 14 38 29 20 C23 35 23 58 28 71 Z" fill="#F4F3EF" />
          <path d="M22 34 C32 15 57 10 75 23 L70 27 C55 17 34 21 22 34 Z" fill="#F4F3EF" />
          <path d="M31 25 C43 18 58 19 69 27 L66 29 C56 22 43 22 31 25 Z" fill="#F4F3EF" />
        </g>
      </g>
      <polygon points="12,88 48.8,48.8 88,12 51.2,51.2" fill="#D49A45" />
      <g transform="translate(50 50) rotate(45)">
        <rect x="-13.5" y="-13.5" width="12.2" height="12.2" fill="#F4F3EF" />
        <rect x="1.3" y="-13.5" width="12.2" height="12.2" fill="#D49A45" />
        <rect x="-12.5" y="2.3" width="10.2" height="10.2" fill="#14161A" stroke="#F4F3EF" strokeWidth="2" />
        <rect x="1.3" y="1.3" width="12.2" height="12.2" fill="#F4F3EF" />
      </g>
    </svg>
  );
}

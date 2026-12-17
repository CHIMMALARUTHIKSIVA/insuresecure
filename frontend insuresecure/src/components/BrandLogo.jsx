export default function BrandLogo({ size = 36 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      style={{ flexShrink: 0 }}
    >
      <defs>
        <linearGradient id="insuresaveLogoGrad" x1="4" y1="4" x2="44" y2="44" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#002970" />
          <stop offset="100%" stopColor="#00baf2" />
        </linearGradient>
      </defs>
      <rect x="2" y="2" width="44" height="44" rx="12" fill="url(#insuresaveLogoGrad)" />
      {/* Shield outline */}
      <path
        d="M24 10L35 14.5V23.2C35 30.1 30.3 35.8 24 38C17.7 35.8 13 30.1 13 23.2V14.5L24 10Z"
        fill="rgba(255,255,255,0.16)"
        stroke="#ffffff"
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      {/* Checkmark + QR spark */}
      <path
        d="M19.2 24.2L22.5 27.5L29.2 20.5"
        stroke="#ffffff"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

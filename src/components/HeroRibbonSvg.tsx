export function HeroRibbonSvg() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 640 240"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="pointer-events-none select-none h-full w-full opacity-95"
      preserveAspectRatio="xMaxYMid slice"
    >
      <defs>
        <linearGradient id="tl-ribbon-1" x1="120" y1="10" x2="620" y2="220" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#1E5C48" stopOpacity="0.92" />
          <stop offset="52%" stopColor="#0F3D2E" stopOpacity="0.96" />
          <stop offset="100%" stopColor="#091E18" stopOpacity="1" />
        </linearGradient>
        <linearGradient id="tl-ribbon-2" x1="200" y1="0" x2="580" y2="180" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#2A7A61" stopOpacity="0.48" />
          <stop offset="55%" stopColor="#134234" stopOpacity="0.62" />
          <stop offset="100%" stopColor="#0B221B" stopOpacity="0.2" />
        </linearGradient>
        <linearGradient id="tl-sheen" x1="260" y1="12" x2="540" y2="132" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#D6EFE6" stopOpacity="0.42" />
          <stop offset="45%" stopColor="#77BAA3" stopOpacity="0.14" />
          <stop offset="100%" stopColor="#0F3D2E" stopOpacity="0" />
        </linearGradient>
      </defs>

      <path
        d="M170 218C268 158 312 68 424 46C504 30 568 62 640 20V240H170V218Z"
        fill="url(#tl-ribbon-1)"
      />
      <path
        d="M235 240C318 164 388 106 492 78C554 61 604 72 640 60V162C572 178 486 174 398 240H235Z"
        fill="url(#tl-ribbon-2)"
      />
      <path
        d="M214 198C302 132 356 60 456 42C522 30 578 48 640 16"
        stroke="url(#tl-sheen)"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <path
        d="M312 240C392 172 458 134 550 112C586 103 616 104 640 98"
        stroke="url(#tl-sheen)"
        strokeWidth="1.25"
        strokeLinecap="round"
        strokeOpacity="0.7"
      />
    </svg>
  );
}

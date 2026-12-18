// Small hand-drawn illustrations for each product (plain SVG, no images needed).
// Colours come from CSS variables, so they follow the palette.
const ink = "var(--ink)";
const line = { fill: "none", stroke: ink, strokeWidth: 2.2, strokeLinecap: "round", strokeLinejoin: "round" };

function Notebook() {
  return (
    <>
      <rect x="16" y="10" width="34" height="44" rx="4" fill="var(--stone)" stroke={ink} strokeWidth="2.2" />
      <rect x="16" y="10" width="8" height="44" rx="3" fill="var(--taupe)" stroke={ink} strokeWidth="2.2" />
      <path d="M30 22h13M30 29h13M30 36h8" {...line} />
      <path d="M44 54v6l3-2 3 2v-6" fill="var(--no)" stroke={ink} strokeWidth="1.6" strokeLinejoin="round" />
    </>
  );
}

function PenPack() {
  return (
    <>
      <rect x="12" y="30" width="40" height="24" rx="5" fill="var(--stone)" stroke={ink} strokeWidth="2.2" />
      {/* five pens sticking out of the box */}
      {[18, 25, 32, 39, 46].map((x, i) => (
        <g key={x} transform={`rotate(${(i - 2) * 6} ${x} 40)`}>
          <rect x={x - 2.5} y="8" width="5" height="26" rx="1.5" fill={i % 2 ? "var(--taupe)" : "var(--paper)"} stroke={ink} strokeWidth="1.8" />
          <path d={`M${x - 2.5} 8 L${x} 3 L${x + 2.5} 8`} fill={ink} />
        </g>
      ))}
      <path d="M12 38h40" {...line} />
    </>
  );
}

function Backpack() {
  return (
    <>
      <path d="M24 14a8 8 0 0 1 16 0" {...line} />
      <path d="M14 30a12 12 0 0 1 12-12h12a12 12 0 0 1 12 12v22a4 4 0 0 1-4 4H18a4 4 0 0 1-4-4z" fill="var(--taupe)" stroke={ink} strokeWidth="2.2" />
      <rect x="20" y="36" width="24" height="14" rx="3" fill="var(--stone)" stroke={ink} strokeWidth="2" />
      <path d="M20 41h24M32 38v6" {...line} strokeWidth="1.8" />
    </>
  );
}

function DeskLamp() {
  return (
    <>
      {/* light glow */}
      <path d="M38 24 L56 50 H30 Z" fill="var(--sand)" opacity="0.9" />
      <path d="M18 56h26" {...line} strokeWidth="3" />
      <path d="M24 56 L20 36 L34 22" {...line} />
      <circle cx="20" cy="36" r="2.6" fill={ink} />
      <path d="M30 16 L46 12 L50 28 Z" fill="var(--stone)" stroke={ink} strokeWidth="2.2" strokeLinejoin="round" />
    </>
  );
}

const ICONS = { P100: Notebook, P101: PenPack, P102: Backpack, P103: DeskLamp };

export default function ProductIcon({ productId, size = 64 }) {
  const Icon = ICONS[productId];
  return (
    <svg viewBox="0 0 64 64" width={size} height={size} aria-hidden="true">
      {Icon && <Icon />}
    </svg>
  );
}
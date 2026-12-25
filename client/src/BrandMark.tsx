// Recognisable app/brand marks, drawn as bundled inline SVG (no hotlinked
// images, so nothing can expire or break). A subscription's logo is detected
// from its name; unknown names fall back to the coloured letter mark.

import type { ReactNode } from "react";

export type BrandId =
  | "spotify"
  | "youtube"
  | "netflix"
  | "jio"
  | "act"
  | "icici"
  | "policybazaar"
  | "swiggy"
  | "lic"
  | "google-one"
  | "notion"
  | "figma"
  | "dropbox"
  | "amazon-prime"
  | "amazon"
  | "hotstar"
  | "apple"
  | "chatgpt"
  | "insurance"
  | "card"
  | "wifi";

export const BRAND_LABELS: Record<BrandId, string> = {
  spotify: "Spotify",
  youtube: "YouTube",
  netflix: "Netflix",
  jio: "Jio",
  act: "ACT Fibernet",
  icici: "ICICI Bank",
  policybazaar: "Policybazaar",
  swiggy: "Swiggy",
  lic: "LIC",
  "google-one": "Google",
  notion: "Notion",
  figma: "Figma",
  dropbox: "Dropbox",
  "amazon-prime": "Amazon Prime",
  amazon: "Amazon",
  hotstar: "Disney+ Hotstar",
  apple: "Apple",
  chatgpt: "ChatGPT",
  insurance: "Insurance shield",
  card: "Credit card",
  wifi: "Wi-Fi",
};

/** The brand a subscription name refers to, or null for a custom entry. */
export function detectBrand(name: string): BrandId | null {
  const n = name.toLowerCase();
  if (/\bicici\b/.test(n)) return "icici";
  if (/policy\s*bazaar/.test(n)) return "policybazaar";
  // The user's term insurance is through Policybazaar, so that entry carries
  // its logo even though the name doesn't say so.
  if (n.replace(/\s+/g, " ").trim() === "term insurance") return "policybazaar";
  if (n.includes("swiggy")) return "swiggy";
  if (/\blic\b/.test(n)) return "lic";
  if (n.includes("spotify")) return "spotify";
  if (/you\s*tube/.test(n)) return "youtube";
  if (n.includes("netflix")) return "netflix";
  if (/\bjio\b/.test(n)) return "jio";
  if (/\bact\b/.test(n) || n.includes("actfibernet")) return "act";
  if (/google\s*one/.test(n) || /\bgoogle\b/.test(n)) return "google-one";
  if (n.includes("notion")) return "notion";
  if (n.includes("figma")) return "figma";
  if (n.includes("dropbox")) return "dropbox";
  if (/amazon\s*prime|prime\s*video|\bprime\b/.test(n)) return "amazon-prime";
  if (n.includes("amazon")) return "amazon";
  if (/hotstar|disney/.test(n)) return "hotstar";
  if (/\bapple\b|icloud|itunes/.test(n)) return "apple";
  if (/chat\s*gpt|open\s*ai/.test(n)) return "chatgpt";
  if (n.includes("insurance")) return "insurance";
  if (/credit\s*card/.test(n)) return "card";
  if (/wi-?fi|broadband|fibernet/.test(n)) return "wifi";
  return null;
}

function Tile({ fill }: { fill: string }) {
  return <rect width="48" height="48" fill={fill} />;
}

function CardGlyph({ stroke = "#ffffff", accent = "#f58220" }: { stroke?: string; accent?: string }) {
  return (
    <g fill="none" stroke={stroke} strokeWidth="3">
      <rect x="8" y="15" width="32" height="21" rx="4" />
      <path d="M8 21.5h32" />
      <rect x="13" y="27" width="7" height="5" rx="1.5" fill={accent} stroke="none" />
      <path d="M26 30h9" strokeLinecap="round" />
    </g>
  );
}

const ICONS: Record<BrandId, () => ReactNode> = {
  spotify: () => (
    <>
      <Tile fill="#121212" />
      <circle cx="24" cy="24" r="15.5" fill="#1db954" />
      <g fill="none" stroke="#121212" strokeWidth="3.2" strokeLinecap="round">
        <path d="M14.5 19.5c6-2.9 13-2.9 19 0" />
        <path d="M16 24.6c5-2.3 11-2.3 16 0" />
        <path d="M17.6 29.4c4-1.8 8.8-1.8 12.8 0" />
      </g>
    </>
  ),
  youtube: () => (
    <>
      <Tile fill="#ffffff" />
      <rect x="5" y="11.5" width="38" height="25" rx="7" fill="#ff0000" />
      <path d="M20.5 18.2 31 24l-10.5 5.8Z" fill="#ffffff" />
    </>
  ),
  netflix: () => (
    <>
      <Tile fill="#000000" />
      <rect x="15" y="9" width="6" height="30" fill="#b00610" />
      <rect x="27" y="9" width="6" height="30" fill="#b00610" />
      <path d="M15 9h6l12 30h-6Z" fill="#e50914" />
    </>
  ),
  jio: () => (
    <>
      <Tile fill="#0a3dcc" />
      <circle cx="24" cy="24" r="16" fill="#1256e8" />
      <text
        x="24"
        y="30.5"
        textAnchor="middle"
        fontFamily="Arial, Helvetica, sans-serif"
        fontSize="17"
        fontWeight="800"
        fontStyle="italic"
        letterSpacing="-0.5"
        fill="#ffffff"
      >
        Jio
      </text>
    </>
  ),
  act: () => (
    <>
      <Tile fill="#243b9b" />
      <text
        x="24"
        y="28"
        textAnchor="middle"
        fontFamily="Arial, Helvetica, sans-serif"
        fontSize="16"
        fontWeight="800"
        letterSpacing="0.5"
        fill="#ffffff"
      >
        ACT
      </text>
      <path
        d="M11 33.5c8.5 4 17.5 4 26 0"
        fill="none"
        stroke="#f58220"
        strokeWidth="3"
        strokeLinecap="round"
      />
    </>
  ),
  icici: () => (
    <>
      {/* ICICI Bank symbol: white "i" in a tilted maroon oval with an orange
          swoosh, on the bank's orange. */}
      <Tile fill="#f58220" />
      <ellipse
        cx="22.5"
        cy="26"
        rx="15.5"
        ry="10.5"
        transform="rotate(-28 22.5 26)"
        fill="#f9a11b"
      />
      <ellipse
        cx="25"
        cy="23"
        rx="15.5"
        ry="10.5"
        transform="rotate(-28 25 23)"
        fill="#ae282e"
      />
      <circle cx="25" cy="16.5" r="3.1" fill="#ffffff" />
      <path
        d="M25 21.5v8.5"
        fill="none"
        stroke="#ffffff"
        strokeWidth="4.6"
        strokeLinecap="round"
      />
    </>
  ),
  policybazaar: () => (
    <>
      {/* Policybazaar app mark: lowercase blue serif "pb" on white. */}
      <Tile fill="#ffffff" />
      <text
        x="24"
        y="34"
        textAnchor="middle"
        fontFamily="Georgia, 'Times New Roman', serif"
        fontSize="29"
        fontWeight="700"
        letterSpacing="-1.5"
        fill="#0065ff"
      >
        pb
      </text>
    </>
  ),
  swiggy: () => (
    <>
      {/* Swiggy app mark: white location pin with an orange "S" cut through
          it, on Swiggy orange. */}
      <Tile fill="#fc8019" />
      <path
        d="M24 42.5C24 42.5 11.5 30.6 11.5 19.8a12.5 12.5 0 1 1 25 0C36.5 30.6 24 42.5 24 42.5Z"
        fill="#ffffff"
      />
      <path
        d="M29.2 15.8c-1.3-1.7-3.1-2.5-5.2-2.5-3.1 0-5.3 1.7-5.3 4.1 0 5.1 10.6 3.1 10.6 8.1 0 2.8-2.3 4.5-5.3 4.5-2.2 0-4.1-1-5.4-2.7"
        fill="none"
        stroke="#fc8019"
        strokeWidth="3.7"
        strokeLinecap="round"
      />
    </>
  ),
  lic: () => (
    <>
      {/* LIC mark: white hands cradling a lit lamp on LIC blue, over the
          yellow band with blue "LIC" lettering. */}
      <Tile fill="#004b8d" />
      <rect y="31" width="48" height="17" fill="#ffcf00" />
      <path
        d="M24 4.8c2.3 2.8 2.7 5.3 0 7.7-2.7-2.4-2.3-4.9 0-7.7Z"
        fill="#ffffff"
      />
      <path
        d="M15.2 15.2h17.6c-.7 3.7-4.1 5.9-8.8 5.9s-8.1-2.2-8.8-5.9Z"
        fill="#ffffff"
      />
      <path
        d="M8.8 20.2c2 5.2 6.2 8.3 10.9 9.1l-.5-3.6c-3.3-.8-6-2.9-7.7-6.2Z"
        fill="#ffffff"
      />
      <path
        d="M39.2 20.2c-2 5.2-6.2 8.3-10.9 9.1l.5-3.6c3.3-.8 6-2.9 7.7-6.2Z"
        fill="#ffffff"
      />
      <text
        x="24"
        y="44.6"
        textAnchor="middle"
        fontFamily="Arial, Helvetica, sans-serif"
        fontSize="15.5"
        fontWeight="900"
        letterSpacing="1"
        fill="#004b8d"
      >
        LIC
      </text>
    </>
  ),
  "google-one": () => (
    <>
      <Tile fill="#ffffff" />
      <g fill="none" strokeWidth="5.2">
        <path d="M11 24a13 13 0 0 1 24-7" stroke="#ea4335" />
        <path d="M11 24a13 13 0 0 0 4.2 10.4" stroke="#fbbc05" />
        <path d="M15.2 34.4A13 13 0 0 0 35 31" stroke="#34a853" />
        <path d="M35 31a13 13 0 0 0 0-14" stroke="#4285f4" />
        <path d="M24 24h13" stroke="#4285f4" />
      </g>
    </>
  ),
  notion: () => (
    <>
      <Tile fill="#111111" />
      <text
        x="24"
        y="34"
        textAnchor="middle"
        fontFamily="Georgia, 'Times New Roman', serif"
        fontSize="30"
        fontWeight="700"
        fill="#ffffff"
      >
        N
      </text>
    </>
  ),
  figma: () => (
    <>
      <Tile fill="#1e1e1e" />
      <path d="M24 9h-5a5 5 0 0 0 0 10h5Z" fill="#f24e1e" />
      <path d="M24 9h5a5 5 0 0 1 0 10h-5Z" fill="#ff7262" />
      <path d="M24 19h-5a5 5 0 0 0 0 10h5Z" fill="#a259ff" />
      <circle cx="29" cy="24" r="5" fill="#1abcfe" />
      <path d="M24 29v10c-5.5 0-10-2.2-10-5s4.5-5 10-5Z" fill="#0fa958" />
    </>
  ),
  dropbox: () => (
    <>
      <Tile fill="#0061ff" />
      <g fill="#ffffff">
        <path d="M24 10.5 10.5 18 18 23.5 24 20Z" />
        <path d="M24 10.5 37.5 18 30 23.5 24 20Z" />
        <path d="M10.5 28.5 18 24.5 24 28 17 33.5Z" />
        <path d="M37.5 28.5 30 24.5 24 28l7 5.5Z" />
        <path d="M17 35.5 24 39.5l7-4-7-3.5Z" />
      </g>
    </>
  ),
  "amazon-prime": () => (
    <>
      <Tile fill="#00a8e1" />
      <text
        x="24"
        y="27"
        textAnchor="middle"
        fontFamily="Arial, Helvetica, sans-serif"
        fontSize="14.5"
        fontWeight="800"
        letterSpacing="-0.3"
        fill="#ffffff"
      >
        prime
      </text>
      <path
        d="M13 31.5c7 4.6 15 4.6 21.5-.5"
        fill="none"
        stroke="#ffffff"
        strokeWidth="2.8"
        strokeLinecap="round"
      />
      <path d="M30.5 27.8 35.6 30.6l-5.4 1.6Z" fill="#ffffff" />
    </>
  ),
  amazon: () => (
    <>
      <Tile fill="#131921" />
      <text
        x="24"
        y="29"
        textAnchor="middle"
        fontFamily="Arial, Helvetica, sans-serif"
        fontSize="24"
        fontWeight="800"
        fill="#ffffff"
      >
        a
      </text>
      <path
        d="M13 33.5c7 4.4 15 4.4 21.5-.5"
        fill="none"
        stroke="#ff9900"
        strokeWidth="2.8"
        strokeLinecap="round"
      />
      <path d="M30.5 29.8 35.6 32.6l-5.4 1.6Z" fill="#ff9900" />
    </>
  ),
  hotstar: () => (
    <>
      <Tile fill="#0c1b4d" />
      <path
        d="M9 19c8-8.5 22-8.5 30 0"
        fill="none"
        stroke="#7dd3fc"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <path
        d="M24 20.5l2.2 6 6.3.2-5 3.9 1.8 6.1-5.3-3.6-5.3 3.6 1.8-6.1-5-3.9 6.3-.2Z"
        fill="#f5c518"
      />
    </>
  ),
  apple: () => (
    <>
      <Tile fill="#000000" />
      <path
        d="M24.5 14.5c-.6-4 1.9-7 6-7.5.5 4-2 7-6 7.5Z"
        fill="#ffffff"
      />
      <path
        d="M24 17.5c1.5-1.9 4-2.7 6.6-2 3 .8 5 3.4 5 6.8 0 2-.8 3.6-1.6 5.4-.9 2-2 5.8-4.3 5.8-1.7 0-2.4-1-4.7-1s-3 1-4.7 1c-2.3 0-3.4-3.8-4.3-5.8-.8-1.8-1.6-3.4-1.6-5.4 0-3.4 2-6 5-6.8 2.6-.7 5.1.1 6.6 2Z"
        fill="#ffffff"
      />
      <circle cx="36.5" cy="24" r="4.6" fill="#000000" />
    </>
  ),
  chatgpt: () => (
    <>
      <Tile fill="#10a37f" />
      <g fill="none" stroke="#ffffff" strokeWidth="2.7">
        <rect x="19" y="9" width="10" height="30" rx="5" />
        <rect x="19" y="9" width="10" height="30" rx="5" transform="rotate(60 24 24)" />
        <rect x="19" y="9" width="10" height="30" rx="5" transform="rotate(120 24 24)" />
      </g>
    </>
  ),
  insurance: () => (
    <>
      <Tile fill="#0f766e" />
      <path
        d="M24 8.5 36.5 13v11c0 8.2-5.2 13.4-12.5 16.5C16.7 37.4 11.5 32.2 11.5 24V13Z"
        fill="#ffffff"
      />
      <path
        d="M17.5 24.2l4.4 4.4 8.6-9.4"
        fill="none"
        stroke="#0f766e"
        strokeWidth="3.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </>
  ),
  card: () => (
    <>
      <Tile fill="#475569" />
      <CardGlyph accent="#fbbf24" />
    </>
  ),
  wifi: () => (
    <>
      <Tile fill="#2563eb" />
      <g fill="none" stroke="#ffffff" strokeWidth="3.6" strokeLinecap="round">
        <path d="M11 19.5c7.5-6.5 18.5-6.5 26 0" />
        <path d="M16 26c4.8-4 11.2-4 16 0" />
      </g>
      <circle cx="24" cy="33" r="3.2" fill="#ffffff" />
    </>
  ),
};

/** A brand's logo tile. Fills its container; the container clips the corners. */
export function BrandIcon({ brand, className }: { brand: BrandId; className?: string }) {
  const draw = ICONS[brand];
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden="true" focusable="false">
      {draw()}
    </svg>
  );
}

import type { Medal } from "@/lib/awards";
import type { PatchName } from "@/lib/journey";

const PATCH: Record<PatchName, { ring: string; foot: string; cloth: string }> = {
  study: { ring: "INFORMATICS", foot: "UKDW", cloth: "#2468cf" },
  teach: { ring: "TEACHING CREW", foot: "UKDW", cloth: "#0e1a3a" },
  build: { ring: "FULL-STACK AND IOT", foot: "SOLO", cloth: "#3d7a66" },
};

/** What is stitched in the middle of each patch, on a 200 by 200 cloth. */
const ART: Record<PatchName, React.ReactNode> = {
  study: (
    <>
      <path d="M100 82C88 72 70 70 56 74V124C70 120 88 122 100 131C112 122 130 120 144 124V74C130 70 112 72 100 82Z" fill="#fff" />
      <path d="M100 82V131M66 86c8-1 16 0 23 4M66 98c8-1 16 0 23 4M134 86c-8-1-16 0-23 4M134 98c-8-1-16 0-23 4" fill="none" stroke="#2468cf" strokeWidth="4" strokeLinecap="round" />
    </>
  ),
  teach: (
    <>
      <rect x="54" y="68" width="92" height="62" rx="4" fill="#2d6a56" stroke="#e9c893" strokeWidth="6" />
      <path d="M86 84c-8 0-4 12-12 15 8 3 4 15 12 15M114 84c8 0 4 12 12 15-8 3-4 15-12 15" fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round" />
      <path d="M95 99h10" stroke="#ffc83d" strokeWidth="6" strokeLinecap="round" />
    </>
  ),
  build: (
    <>
      <path d="M100 60a29 29 0 0 0-17 52c4 4 5 7 5 12h24c0-5 1-8 5-12a29 29 0 0 0-17-52Z" fill="#ffc83d" />
      <path d="M89 130h22M92 139h16" stroke="#fff" strokeWidth="6" strokeLinecap="round" />
      <path d="M93 112V96l7 6 7-6v16" fill="none" stroke="#7a4b00" strokeWidth="4" strokeLinejoin="round" strokeLinecap="round" />
      <path d="M60 72a46 46 0 0 0 0 36M140 72a46 46 0 0 1 0 36" fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round" />
    </>
  ),
};

/** A squadron patch: cloth, a stitched border, the unit's name round the edge and its emblem in the middle. */
export function Patch({ name }: { name: PatchName }) {
  const p = PATCH[name];
  return (
    <svg viewBox="0 0 200 200" className="h-full w-full" aria-hidden>
      <circle cx="100" cy="100" r="98" fill="#f4f8fd" />
      <circle cx="100" cy="100" r="98" fill="none" stroke="#c3d1e6" strokeWidth="2" />
      <circle cx="100" cy="100" r="88" fill={p.cloth} />
      <circle cx="100" cy="100" r="93" fill="none" stroke="#b9c8df" strokeWidth="6" strokeDasharray="2 2.4" />
      <circle cx="100" cy="100" r="56" fill="none" stroke="#fff" strokeOpacity=".55" strokeWidth="1.6" strokeDasharray="5 4" />
      <path id={`up-${name}`} d="M34.5 100a65.5 65.5 0 0 1 131 0" fill="none" />
      <path id={`down-${name}`} d="M23 100a77 77 0 0 0 154 0" fill="none" />
      <g fill="#fff" className="wide" fontSize="16.5" textAnchor="middle" style={{ fontWeight: 700, letterSpacing: "0.04em" }}>
        <text><textPath href={`#up-${name}`} startOffset="50%">{p.ring}</textPath></text>
        <text><textPath href={`#down-${name}`} startOffset="50%">{p.foot}</textPath></text>
      </g>
      {ART[name]}
    </svg>
  );
}

const METAL = {
  gold: { rim: "#c98700", star: "#ffc83d", face: "#ffe07a", ink: "#7a4b00" },
  bronze: { rim: "#8a4314", star: "#d9803a", face: "#f2ab6c", ink: "#5d2a08" },
};

/** A medal on its ribbon, drawn flat: the stripes, a clasp, and a sixteen-point star behind the disc. */
export function MedalArt({ medal }: { medal: Medal }) {
  const m = METAL[medal.metal];
  const w = 132 / medal.stripes.length;
  const star = Array.from({ length: 32 }, (_, i) => {
    const r = i % 2 === 0 ? 98 : 78;
    const a = (i / 32) * Math.PI * 2 - Math.PI / 2;
    return `${(120 + Math.cos(a) * r).toFixed(1)},${(292 + Math.sin(a) * r).toFixed(1)}`;
  }).join(" ");
  const clip = `ribbon-${medal.mark}`;
  return (
    <svg viewBox="16 0 208 396" className="medal h-full w-auto saturate-[.85]" aria-hidden>
      <clipPath id={clip}><path d="M54 0 H186 V150 L120 196 L54 150 Z" /></clipPath>
      <g clipPath={`url(#${clip})`}>
        {medal.stripes.map((c, i) => <rect key={i} x={54 + i * w} width={w + 0.5} height={200} fill={c} />)}
        <path d="M54 0 H186 V22 H54 Z" fill="#000" opacity=".18" />
      </g>
      <circle cx="120" cy="196" r="13" fill="none" stroke={m.rim} strokeWidth="7" />
      <polygon points={star} fill={m.rim} transform="translate(0 5)" />
      <polygon points={star} fill={m.star} />
      <circle cx="120" cy="292" r="64" fill={m.rim} />
      <circle cx="120" cy="290" r="59" fill={m.face} />
      {medal.mark === "wave" ? (
        <g fill="none" stroke={m.ink} strokeWidth="10" strokeLinecap="round" strokeLinejoin="round">
          <path d="M80 276 q13 -18 27 0 t27 0 t27 0" />
          <path d="M80 302 q13 -18 27 0 t27 0 t27 0" />
        </g>
      ) : medal.mark === "cap" ? (
        <g fill={m.ink}>
          <path d="M120 254 74 275l46 21 46-21Z" />
          <path d="M92 290v20c0 8 13 15 28 15s28-7 28-15v-20l-28 13Z" />
          <path d="M160 277v27" fill="none" stroke={m.ink} strokeWidth="5" strokeLinecap="round" />
          <circle cx="160" cy="310" r="6" />
        </g>
      ) : (
        <text x="120" y="321" textAnchor="middle" fontSize="88" className="wide" style={{ fontWeight: 800 }} fill={m.ink}>{medal.mark}</text>
      )}
    </svg>
  );
}

export function Ribbon({ stripes }: { stripes: string[] }) {
  return (
    <span aria-hidden className="flex h-8 w-[72px] shrink-0 overflow-hidden saturate-[.75]">
      {stripes.map((c, i) => <span key={i} className="h-full" style={{ backgroundColor: c, flexGrow: i === 1 ? 1.6 : 1 }} />)}
    </span>
  );
}

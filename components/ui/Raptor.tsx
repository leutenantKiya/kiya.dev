/** The F-22 seen from above, nose to the right. The same aircraft marks the way in the navbar and leads the jobs. */
export function Raptor({ className = "" }: { className?: string }) {
  const half = "M100 36 91 33.2 78 30.6 69 27.4 62 26.6 37.5 2.5 29.5 1.5 24.5 22 20.5 24 7.5 9.5 1 9 3.5 27.5 0 31 2.5 36Z";
  return (
    <svg viewBox="0 0 100 72" className={className} aria-hidden>
      <g fill="#dfe6ee">
        <path d={half} />
        <path d={half} transform="matrix(1 0 0 -1 0 72)" />
      </g>
      {/* fins and spine, in the darker grey of the real paint */}
      <path d="M22 25 34 21.6 36.5 24 23 28ZM22 47 34 50.4 36.5 48 23 44ZM6 35 66 34.2V37.8L6 37Z" fill="#8e9aa9" />
      <path d="M88 36C85 33.4 78 32.8 72 34.2V37.8C78 39.2 85 38.6 88 36Z" fill="#f0a81c" />
    </svg>
  );
}

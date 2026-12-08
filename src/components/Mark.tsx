/** VAIS mark — geometry copied verbatim from research-portfolio/src/components/VaisMark.astro. */
export function Mark({ size = 24 }: { size?: number }) {
  return (
    <svg
      className="mark"
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M6 8L20 34L34 8M12 8L20 23L28 8" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
      <circle cx="20" cy="7" r="2.5" fill="currentColor" />
      <path d="M4 24C12 29 28 29 36 24" stroke="currentColor" strokeWidth="1.2" opacity=".55" />
    </svg>
  );
}

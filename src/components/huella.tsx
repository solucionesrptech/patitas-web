/** Ícono de huella (decorativo). */
export function Huella({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" aria-hidden="true" className={className} fill="currentColor">
      <ellipse cx="14" cy="26" rx="7" ry="9" />
      <ellipse cx="26" cy="13" rx="7" ry="9" />
      <ellipse cx="38" cy="13" rx="7" ry="9" />
      <ellipse cx="50" cy="26" rx="7" ry="9" />
      <path d="M32 30c-9 0-18 11-18 20 0 6 5 9 10 8 3-1 5-3 8-3s5 2 8 3c5 1 10-2 10-8 0-9-9-20-18-20z" />
    </svg>
  );
}

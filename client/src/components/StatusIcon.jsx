/**
 * Compact semantic status icons so classification never relies on color alone.
 */
export default function StatusIcon({ status, className = 'h-3 w-3 shrink-0' }) {
  if (status === 'CONFIRMED' || status === 'Confirmed' || status === 'answered') {
    return (
      <svg className={className} viewBox="0 0 16 16" fill="none" aria-hidden="true">
        <path
          d="M13.25 4.75L6.5 11.5L3 8"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }

  if (status === 'UNCLEAR' || status === 'Needs clarification' || status === 'pending') {
    return (
      <svg className={className} viewBox="0 0 16 16" fill="none" aria-hidden="true">
        <circle cx="8" cy="8" r="5.75" stroke="currentColor" strokeWidth="1.6" />
        <path d="M8 5.25V8.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
        <circle cx="8" cy="11" r="0.85" fill="currentColor" />
      </svg>
    );
  }

  // MISSING / To be confirmed / unstated
  return (
    <svg className={className} viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <circle
        cx="8"
        cy="8"
        r="5.75"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeDasharray="2.5 2"
      />
      <path d="M5.5 8H10.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

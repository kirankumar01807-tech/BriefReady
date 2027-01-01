export default function BrandLogo() {
  return (
    <div className="inline-flex items-center gap-2.5 select-none">
      <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-navy-900 to-navy-800 shadow-[0_2px_6px_rgba(15,31,61,0.18)] ring-1 ring-navy-950/10 dark:from-blue-600 dark:to-blue-700 dark:shadow-[0_2px_10px_rgba(59,130,246,0.3)] dark:ring-blue-400/30">
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-hidden="true"
        >
          <path
            d="M7 4.5H14.5L18.5 8.5V19.5C18.5 20.0523 18.0523 20.5 17.5 20.5H7C6.44772 20.5 6 20.0523 6 19.5V5.5C6 4.94772 6.44772 4.5 7 4.5Z"
            stroke="#FFFFFF"
            strokeWidth="1.75"
            strokeLinejoin="round"
          />
          <path
            d="M9.5 11.25H15"
            stroke="#93C5FD"
            strokeWidth="1.75"
            strokeLinecap="round"
          />
          <path
            d="M9.5 14.5L11.2 16.2L15.2 12.2"
            stroke="#FFFFFF"
            strokeWidth="1.85"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </div>
      <div className="flex flex-col leading-none">
        <span className="text-[18px] font-bold tracking-[-0.025em] text-navy-900 dark:text-slate-100">
          Brief<span className="text-blue-600 dark:text-blue-400">Ready</span>
        </span>
      </div>
    </div>
  );
}

import BrandLogo from './BrandLogo.jsx';

export default function Header({ theme, onToggleTheme }) {
  const isDark = theme === 'dark';

  return (
    <header className="sticky top-0 z-20 border-b border-slate-200/80 bg-white/85 backdrop-blur-md transition-colors duration-200 dark:border-[#293449] dark:bg-[#0B1120]/85">
      <div className="mx-auto flex h-[68px] max-w-6xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <BrandLogo />

        <div className="flex items-center gap-3 sm:gap-4">
          <p className="hidden text-xs font-medium tracking-wide text-slate-500 sm:block dark:text-slate-400">
            Evidence-backed project briefs
          </p>

          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
            title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200/90 bg-white text-slate-600 shadow-xs transition-all duration-150 hover:border-slate-300 hover:bg-slate-50 hover:text-navy-900 focus:outline-none focus:ring-2 focus:ring-blue-500/40 dark:border-[#293449] dark:bg-[#172033] dark:text-amber-300 dark:hover:border-slate-500 dark:hover:bg-[#1e2a42] dark:hover:text-amber-200"
          >
            {isDark ? (
              <svg
                className="h-[18px] w-[18px]"
                viewBox="0 0 24 24"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
                aria-hidden="true"
              >
                <circle cx="12" cy="12" r="4.25" stroke="currentColor" strokeWidth="1.8" />
                <path
                  d="M12 2.75V5M12 19V21.25M4.75 12H2.5M21.5 12H19.25M18.54 5.46L16.95 7.05M7.05 16.95L5.46 18.54M18.54 18.54L16.95 16.95M7.05 7.05L5.46 5.46"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                />
              </svg>
            ) : (
              <svg
                className="h-[18px] w-[18px]"
                viewBox="0 0 24 24"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
                aria-hidden="true"
              >
                <path
                  d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            )}
          </button>
        </div>
      </div>
    </header>
  );
}

interface TooloraLogoProps {
  showWordmark?: boolean;
  size?: 'sm' | 'md';
}

export function TooloraLogo({ showWordmark = true, size = 'md' }: TooloraLogoProps) {
  const iconDimensions = size === 'sm' ? 'h-7 w-7' : 'h-8 w-8';
  const textClass = size === 'sm' ? 'text-lg' : 'text-xl';

  return (
    <span className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0">
      <svg
        viewBox="0 0 36 36"
        fill="none"
        className={`${iconDimensions} shrink-0`}
        aria-hidden="true"
      >
        <rect
          width="36"
          height="36"
          rx="9"
          className="fill-indigo-700 dark:fill-indigo-600"
        />
        <rect x="7" y="8" width="22" height="5.5" rx="2" fill="#FFFFFF" />
        <rect x="15.25" y="15.5" width="5.5" height="13" rx="2" fill="#FFFFFF" />
        <rect x="7" y="16" width="5.5" height="5.5" rx="1.75" className="fill-blue-300" />
        <rect x="23.5" y="22.5" width="5.5" height="5.5" rx="1.75" className="fill-blue-300" />
      </svg>
      {showWordmark && (
        <span
          className={`font-display ${textClass} font-bold tracking-tight text-slate-950 dark:text-white`}
        >
          Toolora
        </span>
      )}
    </span>
  );
}

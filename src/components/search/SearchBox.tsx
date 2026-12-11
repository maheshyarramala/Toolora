import { ArrowRight, Search, X } from 'lucide-react';
import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { CATEGORY_MAP } from '../../categories/categories';
import { getStatusLabel, searchTools, TOTAL_TOOLS_COUNT } from '../../registry/toolRegistry';
import { ToolIcon } from '../ui/ToolIcon';

interface SearchBoxProps {
  placeholder?: string;
  initialQuery?: string;
  size?: 'md' | 'lg';
  autoFocus?: boolean;
  onSelectComplete?: () => void;
}

const SUGGESTED_QUERIES = ['PDF Merger', 'Image Compressor', 'JSON Formatter', 'GST Invoice', 'QR Code'];

export function SearchBox({
  placeholder = `Search ${TOTAL_TOOLS_COUNT} tools by name, category, or task (e.g., PDF, JSON, EMI)...`,
  initialQuery = '',
  size = 'lg',
  autoFocus = false,
  onSelectComplete,
}: SearchBoxProps) {
  const [query, setQuery] = useState(initialQuery);
  const [prevInitialQuery, setPrevInitialQuery] = useState(initialQuery);
  const [isOpen, setIsOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listboxId = useId();
  const navigate = useNavigate();

  if (initialQuery !== prevInitialQuery) {
    setPrevInitialQuery(initialQuery);
    setQuery(initialQuery);
  }

  useEffect(() => {
    const handleOutsideClick = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  const suggestions = useMemo(() => {
    if (!query.trim()) return [];
    return searchTools(query, { limit: 7 });
  }, [query]);

  const handleSubmit = (searchValue: string) => {
    const trimmed = searchValue.trim();
    setIsOpen(false);
    if (trimmed) {
      navigate(`/search?q=${encodeURIComponent(trimmed)}`);
    } else {
      navigate('/tools');
    }
    onSelectComplete?.();
  };

  const handleSelectTool = (slug: string) => {
    setIsOpen(false);
    navigate(`/tools/${slug}`);
    onSelectComplete?.();
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (!isOpen && (event.key === 'ArrowDown' || event.key === 'ArrowUp')) {
      setIsOpen(true);
      return;
    }

    if (event.key === 'ArrowDown') {
      event.preventDefault();
      if (suggestions.length > 0) {
        setActiveIndex((prev) => (prev + 1) % suggestions.length);
      }
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      if (suggestions.length > 0) {
        setActiveIndex((prev) => (prev <= 0 ? suggestions.length - 1 : prev - 1));
      }
    } else if (event.key === 'Enter') {
      event.preventDefault();
      if (isOpen && activeIndex >= 0 && suggestions[activeIndex]) {
        handleSelectTool(suggestions[activeIndex].slug);
      } else {
        handleSubmit(query);
      }
    } else if (event.key === 'Escape') {
      setIsOpen(false);
      setActiveIndex(-1);
    }
  };

  const inputHeightClass = size === 'lg' ? 'h-14 pl-12 pr-28 text-base' : 'h-11 pl-10 pr-24 text-sm';

  return (
    <div ref={containerRef} className="relative w-full">
      <div className="relative">
        <Search
          className={`pointer-events-none absolute top-1/2 -translate-y-1/2 text-slate-400 dark:text-slate-500 ${
            size === 'lg' ? 'left-4 h-5 w-5' : 'left-3.5 h-4 w-4'
          }`}
          aria-hidden="true"
        />
        <input
          ref={inputRef}
          type="search"
          role="combobox"
          aria-expanded={isOpen && query.trim().length > 0}
          aria-controls={listboxId}
          aria-autocomplete="list"
          aria-activedescendant={
            activeIndex >= 0 && suggestions[activeIndex]
              ? `${listboxId}-option-${activeIndex}`
              : undefined
          }
          aria-label="Search Toolora tools"
          autoFocus={autoFocus}
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setIsOpen(true);
            setActiveIndex(-1);
          }}
          onFocus={() => setIsOpen(true)}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          className={`w-full rounded-xl border border-slate-300 bg-white text-slate-900 placeholder:text-slate-400 transition-colors focus:border-indigo-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-indigo-400 ${inputHeightClass}`}
        />

        <div className="absolute top-1/2 right-2 flex -translate-y-1/2 items-center gap-1">
          {query && (
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setActiveIndex(-1);
                inputRef.current?.focus();
              }}
              aria-label="Clear search"
              className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
          <button
            type="button"
            onClick={() => handleSubmit(query)}
            className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-indigo-700 px-4 text-sm font-semibold text-white transition-colors hover:bg-indigo-800 whitespace-nowrap shrink-0 dark:bg-indigo-600 dark:hover:bg-indigo-500"
          >
            Search
          </button>
        </div>
      </div>

      {isOpen && query.trim().length > 0 && (
        <div
          id={listboxId}
          role="listbox"
          aria-label="Tool search suggestions"
          className="absolute right-0 left-0 z-40 mt-2 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl dark:border-slate-700 dark:bg-slate-900"
        >
          {suggestions.length > 0 ? (
            <>
              <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                {suggestions.map((tool, index) => {
                  const category = CATEGORY_MAP[tool.category];
                  const isActive = index === activeIndex;
                  return (
                    <li
                      key={tool.id}
                      id={`${listboxId}-option-${index}`}
                      role="option"
                      aria-selected={isActive}
                    >
                      <button
                        type="button"
                        onMouseEnter={() => setActiveIndex(index)}
                        onClick={() => handleSelectTool(tool.slug)}
                        className={`flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors ${
                          isActive
                            ? 'bg-indigo-50 dark:bg-indigo-950/60'
                            : 'hover:bg-slate-50 dark:hover:bg-slate-800/60'
                        }`}
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <span
                            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${category.accentClass}`}
                          >
                            <ToolIcon name={tool.iconName} className="h-4 w-4" />
                          </span>
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
                              {tool.name}
                            </p>
                            <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                              {category.name} · {getStatusLabel(tool.status)}
                            </p>
                          </div>
                        </div>
                        <ArrowRight
                          className="h-4 w-4 shrink-0 text-slate-400 dark:text-slate-500"
                          aria-hidden="true"
                        />
                      </button>
                    </li>
                  );
                })}
              </ul>
              <button
                type="button"
                onClick={() => handleSubmit(query)}
                className="flex w-full items-center justify-between border-t border-slate-200 bg-slate-50 px-4 py-2.5 text-xs font-semibold text-indigo-700 transition-colors hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-950 dark:text-indigo-400 dark:hover:bg-slate-800"
              >
                <span>View all search results for &ldquo;{query.trim()}&rdquo;</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </>
          ) : (
            <div className="p-5 text-center">
              <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                No matching tools found for &ldquo;{query.trim()}&rdquo;
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Try a broader keyword or explore one of these popular tools:
              </p>
              <div className="mt-3 flex flex-wrap justify-center gap-2">
                {SUGGESTED_QUERIES.map((suggestion) => (
                  <button
                    key={suggestion}
                    type="button"
                    onClick={() => {
                      setQuery(suggestion);
                      setActiveIndex(-1);
                    }}
                    className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 transition-colors hover:border-indigo-300 hover:text-indigo-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:border-indigo-500"
                  >
                    {suggestion}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

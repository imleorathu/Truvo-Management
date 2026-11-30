"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { Search } from "lucide-react";
import { useDebounce } from "@/hooks";
import { APPLE_SPRING_SNAPPY } from "@/utils/motion";
import type { SearchResult } from "@/types";

export function GlobalSearch({ pathname }: { pathname: string }) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [results, setResults] = useState<SearchResult[]>([]);
  const debounced = useDebounce(query.trim(), 180);

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        inputRef.current?.focus();
        setOpen(true);
      } else if (e.key === "Escape") {
        setOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const blurTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (blurTimerRef.current) clearTimeout(blurTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (debounced.length < 2) {
      setResults([]);
      return;
    }
    const controller = new AbortController();
    fetch(`/api/search?q=${encodeURIComponent(debounced)}`, {
      signal: controller.signal,
    })
      .then((r) => (r.ok ? r.json() : { results: [] }))
      .then((data: { results?: SearchResult[] }) => {
        if (!controller.signal.aborted) setResults(data.results ?? []);
      })
      .catch(() => {
        if (!controller.signal.aborted) setResults([]);
      });
    return () => {
      controller.abort();
    };
  }, [debounced]);

  return (
    <div className="relative hidden w-64 md:block xl:w-72">
      <Search
        className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted"
        size={16}
        strokeWidth={1.5}
      />
      <input
        ref={inputRef}
        value={query}
        onFocus={() => setOpen(true)}
        onBlur={() => {
          if (blurTimerRef.current) clearTimeout(blurTimerRef.current);
          blurTimerRef.current = setTimeout(() => setOpen(false), 180);
        }}
        onChange={(e) => {
          setQuery(e.target.value);
          setOpen(true);
        }}
        placeholder="Search"
        className="h-9 w-full rounded-[8px] border border-line bg-surface pl-9 pr-11 text-[13px] text-ink outline-none transition-colors placeholder:text-muted focus:border-ink/40"
      />
      <kbd className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 rounded-[5px] border border-line bg-surface-muted px-1.5 py-0.5 font-mono text-[11px] text-muted">
        ⌘K
      </kbd>

      <AnimatePresence>
        {open && query.trim().length >= 2 && (
          <motion.div
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={APPLE_SPRING_SNAPPY}
            className="studio-popover absolute left-0 right-0 top-full z-40 mt-2 overflow-hidden rounded-[12px]"
          >
            {results.length === 0 ? (
              <div className="px-4 py-3 text-[13px] text-muted">
                No matches for &ldquo;{query}&rdquo;
              </div>
            ) : (
              <div className="divide-y divide-line">
                {results.map((res) => (
                  <Link
                    key={`${res.type}-${res.id}`}
                    href={res.href}
                    className="flex items-center justify-between px-3 py-2.5 text-[13px] hover:bg-surface-muted"
                  >
                    <div className="min-w-0">
                      <div className="truncate font-medium text-ink">{res.title}</div>
                      {res.subtitle && (
                        <div className="truncate text-[12px] text-muted">
                          {res.subtitle.replaceAll("_", " ")}
                        </div>
                      )}
                    </div>
                    <span className="ml-2 shrink-0 font-mono text-[11px] text-muted">
                      {res.type}
                    </span>
                  </Link>
                ))}
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

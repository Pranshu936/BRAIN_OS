"use client";

import { useState, useEffect, useRef } from "react";

export default function SpotlightPage() {
  const [query, setQuery] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  useEffect(() => {
    const handleKey = async (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        window.close();
        return;
      }

      if (e.key === "Enter" && !query.trim()) {
        await window.electronAPI?.app?.showMainWindow();
        window.close();
        return;
      }
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [query]);

  return (
    <div className="flex h-screen w-screen items-center justify-center bg-transparent">
      {/* Search Container */}
      <div className="relative w-[680px] overflow-hidden rounded-2xl border border-white/[0.08] bg-[#121216]/85 backdrop-blur-3xl">

        {/* Input Section */}
        <div className={`flex items-center gap-3 px-5 py-[18px] transition-colors ${query ? 'border-b border-white/[0.06]' : ''}`}>
          <svg
            className="h-5 w-5 shrink-0 text-white/40"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <circle cx="11" cy="11" r="8" />
            <path d="m21 21-4.35-4.35" />
          </svg>

          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search BrainOS..."
            className="flex-1 bg-transparent text-[18px] font-normal tracking-tight text-white/90 outline-none placeholder:text-white/20"
          />

          {query && (
            <button
              onClick={() => setQuery("")}
              className="rounded-md bg-white/10 px-2 py-1 text-[11px] font-medium text-white/50 transition-colors hover:bg-white/20 hover:text-white/80"
            >
              Clear
            </button>
          )}
        </div>

        {/* Dynamic Content Area */}
        <div className="min-h-0">
          {!query ? (
            /* Empty State Hints */
            <div className="flex gap-5 px-5 py-4 text-[13px] font-medium text-white/25">
              <div className="flex items-center gap-1.5">
                <kbd className="flex h-5 items-center justify-center rounded bg-white/[0.05] px-1.5 font-sans text-[11px] text-white/40 ring-1 ring-inset ring-white/10">↵</kbd>
                <span>Open</span>
              </div>
              <div className="flex items-center gap-1.5">
                <kbd className="flex h-5 items-center justify-center rounded bg-white/[0.05] px-1.5 font-sans text-[11px] text-white/40 ring-1 ring-inset ring-white/10">⎋</kbd>
                <span>Dismiss</span>
              </div>
            </div>
          ) : (
            /* Search Results Placeholder */
            <div className="flex flex-col items-center justify-center py-8 text-[13px] text-white/40">
              <div className="mb-2 h-4 w-4 animate-spin rounded-full border-2 border-white/10 border-t-white/40" />
              <p>
                Searching for <span className="text-white/70 italic">&quot;{query}&quot;</span>...
              </p>
            </div>
          )}
        </div>

        {/* Sub-pixel Glow (Top Highlight) */}
        <div className="pointer-events-none absolute inset-0 rounded-2xl ring-1 ring-inset ring-white/[0.05]" />
      </div>
    </div>
  );
}

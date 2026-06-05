"use client";

import { useState, useEffect, useRef } from "react";
import type { AppSearchResponse } from "@/types/global";

export default function SpotlightPage() {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<AppSearchResponse[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState(0);

  const inputRef = useRef<HTMLInputElement>(null);

  // Focus input on mount
  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  // Reset spotlight when reopened
  useEffect(() => {
    setQuery("");
    setResults([]);
    setSelectedIndex(0);

    inputRef.current?.focus();
  }, []);

  // Keyboard controls
  useEffect(() => {
    const handleKey = async (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        window.close();
        return;
      }

      if (!results.length && e.key !== "Enter") return;

      if (e.key === "ArrowDown") {
        e.preventDefault();

        setSelectedIndex((prev) =>
          prev >= results.length - 1 ? 0 : prev + 1
        );
      }

      if (e.key === "ArrowUp") {
        e.preventDefault();

        setSelectedIndex((prev) =>
          prev <= 0 ? results.length - 1 : prev - 1
        );
      }

      if (e.key === "Enter") {
        e.preventDefault();

        if (!results.length) {
          await window.electronAPI.app.showMainWindow();
          window.close();
          return;
        }

        const app = results[selectedIndex];

        if (!app) return;

        await window.electronAPI.spotlight.executeApp(app);

        window.close();
      }
    };

    window.addEventListener("keydown", handleKey);

    return () => window.removeEventListener("keydown", handleKey);
  }, [results, selectedIndex]);

  // Search apps
  useEffect(() => {
    if (!query.trim()) {
      setResults([]);
      setLoading(false);
      setSelectedIndex(0);

      return;
    }

    setLoading(true);

    const id = setTimeout(async () => {
      try {
        const res =
          await window.electronAPI.spotlight.searchApps(query);

        setResults(res);

        setSelectedIndex(0);
      } catch (err) {
        console.error(err);

        setResults([]);
      } finally {
        setLoading(false);
      }
    }, 150);

    return () => clearTimeout(id);
  }, [query]);

  const handleApplicationOpen = async (app: any) => {

    console.log(app)
    await window.electronAPI.spotlight.executeApp(app);

    window.close();
  }

  return (
    <div className="flex h-screen w-screen items-start justify-center bg-transparent pt-[12vh]">
      <div className="relative w-[680px] overflow-hidden rounded-2xl border border-white/[0.08] bg-[#121216]/90 shadow-2xl backdrop-blur-3xl">
        {/* Input */}
        <div
          className={`flex items-center gap-3 px-5 py-[18px] transition-colors ${query ? "border-b border-white/[0.06]" : ""
            }`}
        >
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
            className="flex-1 bg-transparent text-[18px] tracking-tight text-white/90 outline-none placeholder:text-white/20"
          />

          {query && (
            <button
              onClick={() => {
                setQuery("");
                setResults([]);
              }}
              className="rounded-md bg-white/10 px-2 py-1 text-[11px] font-medium text-white/50 transition-colors hover:bg-white/20 hover:text-white/80"
            >
              Clear
            </button>
          )}
        </div>

        {/* Content */}
        <div className="min-h-0">
          {!query ? (
            <div className="flex gap-5 px-5 py-4 text-[13px] font-medium text-white/25">
              <div className="flex items-center gap-1.5">
                <kbd className="flex h-5 items-center justify-center rounded bg-white/[0.05] px-1.5 text-[11px] text-white/40 ring-1 ring-inset ring-white/10">
                  ↵
                </kbd>

                <span>Open</span>
              </div>

              <div className="flex items-center gap-1.5">
                <kbd className="flex h-5 items-center justify-center rounded bg-white/[0.05] px-1.5 text-[11px] text-white/40 ring-1 ring-inset ring-white/10">
                  ↑↓
                </kbd>

                <span>Navigate</span>
              </div>

              <div className="flex items-center gap-1.5">
                <kbd className="flex h-5 items-center justify-center rounded bg-white/[0.05] px-1.5 text-[11px] text-white/40 ring-1 ring-inset ring-white/10">
                  ⎋
                </kbd>

                <span>Dismiss</span>
              </div>
            </div>
          ) : (
            <div className="max-h-[420px] overflow-y-auto py-2">
              {loading ? (
                <div className="flex flex-col items-center justify-center py-8 text-[13px] text-white/40">
                  <div className="mb-2 h-4 w-4 animate-spin rounded-full border-2 border-white/10 border-t-white/40" />

                  <p>
                    Searching for{" "}
                    <span className="italic text-white/70">
                      "{query}"
                    </span>
                    ...
                  </p>
                </div>
              ) : results.length === 0 ? (
                <div className="flex items-center justify-center py-8 text-[13px] text-white/40">
                  <p>
                    No results found for{" "}
                    <span className="italic text-white/70">
                      "{query}"
                    </span>
                  </p>
                </div>
              ) : (
                results.map((app, index) => (
                  <button
                    key={app.id}
                    onClick={() => handleApplicationOpen(app)}
                    className={`flex w-full items-center gap-3 px-5 py-3 text-left transition-colors ${selectedIndex === index
                      ? "bg-white/[0.08]"
                      : "hover:bg-white/[0.05]"
                      }`}
                  >
                    {app.icon ? (
                      <img
                        src={`brainos-icon://${encodeURIComponent(
                          app.icon
                        )}`}
                        alt={app.name}
                        className="h-5 w-5 shrink-0"
                        onError={(e) => {
                          e.currentTarget.style.display = "none";
                        }}
                      />
                    ) : (
                      <div className="h-5 w-5 rounded bg-white/10" />
                    )}

                    <span className="text-[15px] text-white/90">
                      {app.name}
                    </span>
                  </button>
                ))
              )}
            </div>
          )}
        </div>

        {/* Glow */}
        <div className="pointer-events-none absolute inset-0 rounded-2xl ring-1 ring-inset ring-white/[0.05]" />
      </div>
    </div>
  );
}

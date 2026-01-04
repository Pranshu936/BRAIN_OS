"use client";

import React, { useEffect, useState } from "react";
import {
  Plus,
  MessageSquare,
  Calendar,
  Share2,
  FileText,
  StickyNote,
  Mic,
  Image,
  Download,
  Loader2,
  Menu,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "./ui/button";
import { cn } from "@/lib/utils";

interface NavProps {
  activeTab: string;
  setActiveTab: React.Dispatch<React.SetStateAction<string>>;
}

const Sidebar = ({ activeTab, setActiveTab }: NavProps) => {
  const views = [
    { id: "chat", label: "Chat", icon: MessageSquare },
    { id: "timeline", label: "Timeline", icon: Calendar },
    { id: "graph", label: "Knowledge Graph", icon: Share2 },
  ];

  const memoryTypes = [
    { id: "docs", label: "Documents", icon: FileText, count: 420 },
    { id: "notes", label: "Notes", icon: StickyNote, count: 1205 },
    { id: "voice", label: "Voice Memos", icon: Mic, count: 85 },
    { id: "images", label: "Images", icon: Image, count: 310 },
  ];

  const [files, setFiles] = useState<{ title: string; path: string; content: string }[] | null>(null);
  const [fileLoading, setFileLoading] = useState<boolean>(false);
  const [open, setOpen] = useState<boolean>(false);

  const requestDesktopAccess = async () => {
    if (!window.electronAPI) {
      alert("Electron preload not loaded");
      return;
    }

    setFileLoading(true);
    try {
      const files = await window.electronAPI.getDesktopFiles();
      setFiles(files);
      console.log("Scraped Files:", files);

      // Send to backend
      if (files) {
        await fetch("http://127.0.0.1:8000/insert", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(files),
        });
      }
    } catch (error) {
      console.error("Erorr from elctron", error);
    } finally {
      setFileLoading(false);
      setOpen(false);
    }
  };

  return (
    <aside className="fixed left-0 top-0 flex h-screen w-64 flex-col border-r border-zinc-800 bg-[#09090b] text-zinc-400">
      {/* Brand Header */}
      <div className="flex items-center gap-3 px-6 py-8">
        <div className="flex h-8 w-8 items-center justify-center rounded bg-cyan-500 text-xs font-bold text-black shadow-[0_0_15px_rgba(6,182,212,0.5)]">
          BOS
        </div>
        <h1 className="text-sm font-bold tracking-widest text-zinc-100">
          BRAIN OS
        </h1>
      </div>

      {/* Action Button */}
      <div className="px-4 pb-8">
        <button className="flex cursor-pointer w-full items-center justify-center gap-2 rounded-md bg-cyan-500 py-2.5 text-sm font-semibold text-black transition-transform hover:scale-[1.02] active:scale-[0.98]">
          <Plus className="h-4 w-4 stroke-[3px]" />
          New Query
        </button>
      </div>

      {/* Navigation Scroll Area */}
      <div className="flex-1 overflow-y-auto px-4 space-y-8">
        {/* Section: Views */}
        <div>
          <p className="mb-2 px-2 text-[10px] font-bold uppercase tracking-[0.2em] text-zinc-500">
            Views
          </p>
          <div className="space-y-1">
            {views.map((item) => (
              <SidebarItem
                key={item.id}
                icon={item.icon}
                label={item.label}
                isActive={activeTab === item.id}
                onClick={() => setActiveTab(item.id)}
              />
            ))}
          </div>
        </div>

        {/* Section: Recent Memories */}
        <div>
          <p className="mb-2 px-2 text-[10px] font-bold uppercase tracking-[0.2em] text-zinc-500">
            Recent Memories
          </p>
          <ul className="space-y-3 px-4 text-sm font-medium">
            <li className="cursor-pointer hover:text-zinc-200 transition-colors">
              • Project Alpha Proposal
            </li>
            <li className="cursor-pointer hover:text-zinc-200 transition-colors">
              • Q3 Financial Highlights
            </li>
            <li className="cursor-pointer hover:text-zinc-200 transition-colors">
              • Startup Monetization Ideas
            </li>
          </ul>
        </div>

        {/* Section: Memory Types */}
        <div>
          <p className="mb-2 px-2 text-[10px] font-bold uppercase tracking-[0.2em] text-zinc-500">
            Memory Types
          </p>
          <div className="space-y-1">
            {memoryTypes.map((item) => (
              <SidebarItem
                key={item.id}
                icon={item.icon}
                label={item.label}
                count={item.count}
                isActive={activeTab === item.id}
                onClick={() => setActiveTab(item.id)}
              />
            ))}
          </div>
        </div>
      </div>

      {/* Footer */}
      <div className="mt-auto border-t border-zinc-800 p-2">
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <button className="flex w-full cursor-pointer items-center gap-3 rounded-md px-3 py-2 text-sm font-medium hover:bg-zinc-800/50 transition-colors">
              <Download className="h-4 w-4 text-zinc-500" />
              Import Data
            </button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-md border-zinc-800 bg-zinc-950 text-zinc-100">
            <DialogHeader>
              <DialogTitle className="text-xl font-bold tracking-tight">
                Allow Desktop Access
              </DialogTitle>
              <DialogDescription className="text-zinc-400 pt-2">
                This app needs access to your Desktop files to continue. You
                will be asked to select your Desktop folder.
              </DialogDescription>
            </DialogHeader>

            <DialogFooter className="mt-6 flex sm:justify-end gap-3">
              <Button
                variant="ghost"
                onClick={() => setOpen(false)}
                className="text-zinc-400 cursor-pointer hover:text-zinc-100 hover:bg-zinc-800"
              >
                Cancel
              </Button>

              <Button
                onClick={requestDesktopAccess}
                className="bg-cyan-500 cursor-pointer text-black hover:bg-cyan-400 font-semibold shadow-[0_0_15px_rgba(6,182,212,0.3)]"
              >
                {fileLoading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  "Allow Access"
                )}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </aside>
  );
};

// Helper Component for consistency
const SidebarItem = ({ icon: Icon, label, count, isActive, onClick }) => (
  <Button
    onClick={onClick}
    variant="ghost"
    className={cn(
      "flex w-full cursor-pointer items-center justify-between rounded-md px-3 py-2 text-sm font-medium transition-all",
      isActive
        ? "bg-cyan-500/10 text-cyan-500"
        : "text-zinc-500 hover:bg-zinc-800/50 hover:text-zinc-300",
    )}
  >
    <div className="flex items-center gap-3">
      <Icon
        className={cn("h-4 w-4", isActive ? "text-cyan-500" : "text-zinc-500")}
      />
      {label}
    </div>
    {count && (
      <span className="text-[10px] tabular-nums opacity-60">{count}</span>
    )}
  </Button>
);

export default Sidebar;

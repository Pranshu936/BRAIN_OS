"use client";

import React, { useState, useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Plus,
  MessageSquare,
  Calendar,
  FileText,
  StickyNote,
  Mic,
  Image as ImageIcon,
  Download,
  Brain,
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
import { useRouter, usePathname } from "next/navigation";

const Sidebar = () => {
  const router = useRouter();
  const pathname = usePathname();
  const queryClient = useQueryClient();

  const [fileLoading, setFileLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const [scanProgress, setScanProgress] = useState<number | null>(null);
  const [currentScanFile, setCurrentScanFile] = useState<string>("");
  const [scanDone, setScanDone] = useState(false);
  const activeTab = pathname === "/" ? "home" : pathname.split("/")[1] || "home";

  const { data: filesCount = 0 } = useQuery({
    queryKey: ["files-count"],
    queryFn: async () => {
      const res = await window.electronAPI?.files?.getFilesCount?.();
      return res?.success && typeof res.count === "number" ? res.count : 0;
    },
    staleTime: 1000 * 60,
    gcTime: 1000 * 60 * 5,
  });

  const { data: imagesCount = 0 } = useQuery({
    queryKey: ["images-count"],
    queryFn: async () => {
      const res = await window.electronAPI?.files?.getImagesCount?.();
      return res?.success && typeof res.count === "number" ? res.count : 0;
    },
    staleTime: 1000 * 60,
    gcTime: 1000 * 60 * 5,
  });

  const refreshFilesCount = () => {
    queryClient.invalidateQueries({ queryKey: ["files-count"] });
    queryClient.invalidateQueries({ queryKey: ["images-count"] });
  };

  const handleNavigateHome = async () => {
    if (window.electronAPI?.search?.newChat) {
      await window.electronAPI.search.newChat();
    }
    if (pathname !== "/home") {
      router.push("/home");
    }
  };

  useEffect(() => {
    let handler: unknown;
    if (window.electronAPI?.files?.onScanProgress) {
      handler = window.electronAPI.files.onScanProgress((data) => {
        setScanProgress(data.progress);
        if (data.currentFile) setCurrentScanFile(data.currentFile);
      });
    }
    return () => {
      if (window.electronAPI?.files?.removeScanProgress) {
        window.electronAPI.files.removeScanProgress(handler);
      }
    };
  }, []);

  const handleCancelScan = async () => {
    if (window.electronAPI?.files?.cancelScan) {
      await window.electronAPI.files.cancelScan();
      setScanProgress(null);
      setCurrentScanFile("");
      setScanDone(false);
      setFileLoading(false);
    }
  };

  const handleDone = () => {
    setScanDone(false);
    setScanProgress(null);
    setCurrentScanFile("");
  };

  const views: SidebarItemConfig[] = [
    { id: "home", label: "Chat", icon: MessageSquare, path: "/home" },
    { id: "timeline", label: "Timeline", icon: Calendar, path: "/timeline" },
  ];

  const memoryTypes: SidebarItemConfig[] = [
    { id: "files", label: "Files", icon: FileText, count: filesCount, path: "/files" },
    { id: "notes", label: "Notes", icon: StickyNote, disabled: true },
    { id: "voice", label: "Voice Memos", icon: Mic, disabled: true },
    { id: "images", label: "Images", icon: ImageIcon, count: imagesCount, path: "/images" },
  ];

  const requestDesktopAccess = async () => {
    if (!window.electronAPI) {
      alert("Electron environment not detected.");
      return;
    }
    setOpen(false);
    setFileLoading(true);
    setScanProgress(0);
    setScanDone(false);
    try {
      const result = await window.electronAPI.files.getDesktopFiles();

      if (!result || result.canceled) {
        // User dismissed the folder picker.
        setScanProgress(null);
        setCurrentScanFile("");
        return;
      }

      console.log(
        `[BrainOS] Import complete - scanned: ${result.scanned}, failed: ${result.failed}, root: ${result.root}`
      );
      setScanProgress(100);
      setScanDone(true);
      refreshFilesCount();
    } catch (error) {
      console.error("Sync Error:", error);
      setScanProgress(null);
      setCurrentScanFile("");
    } finally {
      setFileLoading(false);
    }
  };

  const handleRedirect = (path: string) => {
    router.push(path);
  };

  return (
    <aside className="flex h-screen w-64 flex-col border-r border-white/5 bg-[#0a0c10] text-zinc-400">
      {/* Brand */}
      <div className="flex items-center gap-3 px-6 py-8">
        <div className="bg-cyan-400/20 p-2 rounded-lg">
          <Brain className="w-5 h-5 text-cyan-400" />
        </div>
        <div>
          <h1 className="text-sm font-bold tracking-[0.2em] text-white uppercase">
            Brain OS
          </h1>
          <p className="text-[9px] font-mono text-zinc-600 uppercase">
            v2.4.0
          </p>
        </div>
      </div>

      {/* New Query */}
      <div className="px-4 pb-6">
        <button
          onClick={handleNavigateHome}
          className="flex w-full items-center justify-center gap-2 rounded-xl border border-cyan-500/30 bg-cyan-950/20 py-2.5 text-sm font-medium text-cyan-400 transition-all hover:bg-cyan-950/40 active:scale-95"
        >
          <Plus size={16} strokeWidth={2.5} />
          New Query
        </button>
      </div>

      {/* Navigation */}
      <div className="flex-1 overflow-y-auto px-3 space-y-6 scrollbar-hide">
        <div>
          <p className="mb-3 px-3 text-[10px] font-bold uppercase tracking-[0.15em] text-zinc-600">
            Views
          </p>
          <div className="space-y-0.5">
            {views.map((item) => (
              <SidebarItem
                key={item.id}
                icon={item.icon}
                label={item.label}
                isActive={activeTab === item.id}
                disabled={item.disabled}
                onClick={() => {
                  if (item.path) handleRedirect(item.path);
                }}
              />
            ))}
          </div>
        </div>

        <div>
          <p className="mb-3 px-3 text-[10px] font-bold uppercase tracking-[0.15em] text-zinc-600">
            Memory Types
          </p>
          <div className="space-y-0.5">
            {memoryTypes.map((item) => (
              <SidebarItem
                key={item.id}
                icon={item.icon}
                label={item.label}
                count={item.count}
                isActive={activeTab === item.id}
                disabled={item.disabled}
                onClick={() => {
                  if (item.path) handleRedirect(item.path);
                }}
              />
            ))}
          </div>
        </div>
      </div>

      {/* Footer */}
      <div className="mt-auto border-t border-white/5 p-4 space-y-4">
        {(fileLoading || scanDone) && scanProgress !== null && (
          <div className="flex items-center justify-between bg-white/5 p-3 rounded-lg border border-white/10">
            <div className="flex flex-col gap-1 w-full mr-3 min-w-0">
              <div className="flex justify-between items-center text-xs text-zinc-400">
                <span className="truncate pr-2" title={currentScanFile}>
                  {scanDone ? "Complete" : (currentScanFile ? currentScanFile.split(/[/\\]/).pop() : "Scanning...")}
                </span>
                <span className="shrink-0">{scanProgress}%</span>
              </div>
              <div className="w-full bg-zinc-800 h-1.5 rounded-full overflow-hidden">
                <div
                  className="bg-cyan-400 h-full transition-all duration-300"
                  style={{ width: `${scanProgress}%` }}
                />
              </div>
            </div>
            {scanDone ? (
              <button
                onClick={handleDone}
                className="text-xs text-cyan-400 hover:text-cyan-300 transition-colors px-2 py-1 rounded hover:bg-cyan-400/10"
              >
                Done
              </button>
            ) : (
              <button
                onClick={handleCancelScan}
                className="text-xs text-zinc-500 hover:text-red-400 transition-colors px-2 py-1 rounded hover:bg-white/5"
              >
                Cancel
              </button>
            )}
          </div>
        )}

        <Dialog open={open} onOpenChange={(val) => {
            if (fileLoading) return;
            if (val) {
               setScanDone(false);
               setScanProgress(null);
            }
            setOpen(val);
        }}>
          <DialogTrigger asChild>
            <button
                disabled={fileLoading}
                className={cn(
                    "flex w-full items-center gap-3 rounded-lg px-3 py-2 text-xs font-medium transition-colors",
                    fileLoading
                        ? "text-zinc-600 bg-white/5 cursor-not-allowed"
                        : "text-zinc-500 hover:bg-white/5 hover:text-zinc-200"
                )}
            >
              <Download size={14} />
              {fileLoading ? "Processing..." : "Import Data"}
            </button>
          </DialogTrigger>
          <DialogContent className="border-white/10 bg-zinc-950 text-white">
            <DialogHeader>
              <DialogTitle>Allow Desktop Access</DialogTitle>
              <DialogDescription className="text-zinc-400">
                Sync your local files with the Brain OS neural engine.
              </DialogDescription>
            </DialogHeader>
            <DialogFooter className="gap-2">
              <Button
                variant="ghost"
                onClick={() => setOpen(false)}
                className="text-zinc-400 hover:bg-zinc-900"
              >
                Cancel
              </Button>
              <Button
                onClick={requestDesktopAccess}
                className="bg-cyan-400 text-black hover:bg-cyan-500"
              >
                Allow Access
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </aside>
  );
};

// Sub-component for Sidebar Items
const SidebarItem = ({
  icon: Icon,
  label,
  count,
  isActive,
  onClick,
  disabled = false,
}: SidebarItemProps) => (
  <button
    onClick={onClick}
    disabled={disabled}
    className={cn(
      "flex w-full items-center justify-between rounded-lg px-3 py-2 text-sm font-medium transition-all group",
      isActive
        ? "bg-cyan-500/10 text-cyan-400 border border-cyan-500/10"
        : disabled
          ? "text-zinc-700 cursor-not-allowed"
        : "text-zinc-500 hover:bg-white/5 hover:text-zinc-200"
    )}
  >
    <div className="flex items-center gap-3">
      <Icon
        size={18}
        className={cn(
          isActive
            ? "text-cyan-400"
            : disabled
              ? "text-zinc-800"
              : "text-zinc-600 group-hover:text-zinc-400"
        )}
      />
      {label}
    </div>

    {typeof count === "number" && (
      <span className="text-[10px] font-mono opacity-40 tabular-nums">
        {count}
      </span>
    )}
  </button>
);

type SidebarItemProps = {
  icon: React.ElementType;
  label: string;
  count?: number;
  isActive: boolean;
  onClick: () => void;
  disabled?: boolean;
};

type SidebarItemConfig = {
  id: string;
  label: string;
  icon: React.ElementType;
  path?: string;
  count?: number;
  disabled?: boolean;
};

export default Sidebar;

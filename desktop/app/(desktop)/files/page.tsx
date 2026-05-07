"use client";

import React, { useState, useEffect, useMemo } from "react";
import {
  Folder,
  FileText,
  ExternalLink,
  ChevronLeft,
  Clock,
  CheckCircle2,
  AlertCircle,
  FileBox,
  Hash,
  X,
  FileImageIcon,
  FileCode2,
  MenuSquare,
  Search,
  Info
} from "lucide-react";
import { cn } from "@/lib/utils";

// --- Types ---
type DBNode = {
  id: string;
  path: string;
  name: string;
  extension: string;
  parent_path: string;
  size_bytes: number;
  created_ts: number;
  modified_ts: number;
  index_status: string;
  chunk_count: number;
  failed_reason: string;
  summary: string;
};

type FileDetails = DBNode & {
  metadata?: { summary: string; updated_at: number };
  chunks?: { chunk_index: number; chunk_text: string; importance_score: number; selection_reason: string }[];
};

// --- Helpers ---
const getSeparator = (p: string) => (p.includes("\\") ? "\\" : "/");

const getParentPath = (p: string) => {
  if (!p) return null;
  const sep = getSeparator(p);
  const lastIdx = p.lastIndexOf(sep);
  if (lastIdx <= 0) {
    if (p.endsWith(":\\") || p === "/") return null;
    return null;
  }
  const parent = p.substring(0, lastIdx);
  if (parent.endsWith(":")) return parent + sep; // Windows root e.g. C:\
  if (parent === "") return "/"; // Unix root
  return parent;
};

const getBaseName = (p: string) => {
  const sep = getSeparator(p);
  const lastIdx = p.lastIndexOf(sep);
  return lastIdx !== -1 ? p.substring(lastIdx + 1) : p;
};

const formatBytes = (bytes: number) => {
  if (bytes === 0) return "0 B";
  const k = 1024;
  const sizes = ["B", "KB", "MB", "GB", "TB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + " " + sizes[i];
};

const formatDate = (ts: number) => {
  if (!ts) return "-";
  return new Date(ts).toLocaleString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};

const getStatusIcon = (status: string) => {
  switch (status) {
    case "indexed":
      return <CheckCircle2 className="w-4 h-4 text-emerald-400" />;
    case "pending":
      return <Clock className="w-4 h-4 text-amber-400" />;
    case "failed":
      return <AlertCircle className="w-4 h-4 text-red-400" />;
    case "skipped":
      return <AlertCircle className="w-4 h-4 text-zinc-500" />;
    default:
      return <Clock className="w-4 h-4 text-zinc-500" />;
  }
};

const getFileIcon = (ext: string) => {
  const imageExts = [".png", ".jpg", ".jpeg", ".gif", ".svg", ".webp"];
  const codeExts = [".js", ".ts", ".jsx", ".tsx", ".py", ".c", ".cpp", ".java", ".html", ".css", ".json"];
  if (imageExts.includes(ext)) return <FileImageIcon className="w-5 h-5 text-purple-400" />;
  if (codeExts.includes(ext)) return <FileCode2 className="w-5 h-5 text-blue-400" />;
  return <FileText className="w-5 h-5 text-zinc-400" />;
};

export default function FilesPage() {
  const [nodes, setNodes] = useState<DBNode[]>([]);
  const [loading, setLoading] = useState(true);
  const [currentPath, setCurrentPath] = useState<string | null>(null);
  
  // Selection / Side View
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [selectedDetails, setSelectedDetails] = useState<FileDetails | null>(null);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [showSideView, setShowSideView] = useState(false);

  useEffect(() => {
    let handler: any;
    let timeoutId: NodeJS.Timeout | null = null;
    let isFetching = false;
    let needsRefetch = false;

    const performRefetch = async () => {
      if (isFetching) return;
      isFetching = true;
      try {
        if (window.electronAPI?.files?.getAllNodes) {
          const res = await window.electronAPI.files.getAllNodes();
          if (res.success && res.nodes) {
            setNodes(res.nodes);
            
            if (res.nodes.length > 0) {
              const parentPaths = Array.from(new Set(res.nodes.map((n: DBNode) => n.parent_path)));
              let common = parentPaths[0];
              for (let i = 1; i < parentPaths.length; i++) {
                 while (common && !parentPaths[i].startsWith(common)) {
                    common = getParentPath(common) || "";
                 }
              }
              setCurrentPath(prev => prev || common || parentPaths[0]);
            }
          }
        }
      } finally {
        isFetching = false;
        if (needsRefetch) {
           needsRefetch = false;
           timeoutId = setTimeout(() => {
             timeoutId = null;
             performRefetch();
           }, 1500);
        }
      }
    };

    const initialFetch = async () => {
      setLoading(true);
      await performRefetch();
      setLoading(false);
    };

    initialFetch();

    if (window.electronAPI?.files?.onScanProgress) {
      handler = window.electronAPI.files.onScanProgress(() => {
        if (isFetching) {
          needsRefetch = true;
        } else {
          if (!timeoutId) {
            timeoutId = setTimeout(() => {
              timeoutId = null;
              performRefetch();
            }, 1500);
          }
        }
      });
    }

    return () => {
      if (timeoutId) clearTimeout(timeoutId);
      if (window.electronAPI?.files?.removeScanProgress) {
        window.electronAPI.files.removeScanProgress(handler);
      }
    };
  }, []);

  const loadNodeDetails = async (nodeId: string) => {
    setDetailsLoading(true);
    setSelectedNodeId(nodeId);
    setShowSideView(true);
    if (window.electronAPI?.files?.getNodeDetails) {
      const res = await window.electronAPI.files.getNodeDetails(nodeId);
      if (res.success && res.details) {
        setSelectedDetails(res.details);
      }
    }
    setDetailsLoading(false);
  };

  const handleOpenFile = async (e: React.MouseEvent, path: string) => {
    e.stopPropagation();
    if (window.electronAPI?.files?.open) {
      await window.electronAPI.files.open(path);
    }
  };

  // Build current directory view
  const { folders, filesInDir } = useMemo(() => {
    const allFolderPaths = new Set<string>();
    nodes.forEach(n => {
      let p = n.parent_path;
      while (p) {
        allFolderPaths.add(p);
        const parent = getParentPath(p);
        if (parent === p) break;
        p = parent || "";
      }
    });

    const childFolders = new Set<string>();
    allFolderPaths.forEach(p => {
      const parent = getParentPath(p);
      if (parent === currentPath) {
        childFolders.add(p);
      }
    });

    const files = nodes.filter(n => n.parent_path === currentPath);

    const folderStats = Array.from(childFolders).sort().map(f => {
      const sep1 = f + "\\";
      const sep2 = f + "/";
      const childNodes = nodes.filter(n => n.parent_path === f || n.parent_path.startsWith(sep1) || n.parent_path.startsWith(sep2));
      
      const size = childNodes.reduce((acc, n) => acc + (n.size_bytes || 0), 0);
      const modified = childNodes.reduce((max, n) => Math.max(max, n.modified_ts || 0), 0);
      const chunks = childNodes.reduce((acc, n) => acc + (n.chunk_count || 0), 0);
      
      const isAllProcessed = childNodes.length > 0 && childNodes.every(n => n.index_status === 'indexed' || n.index_status === 'failed' || n.index_status === 'skipped');
      const status = childNodes.length === 0 ? 'indexed' : (isAllProcessed ? 'indexed' : 'pending');

      return {
        path: f,
        name: getBaseName(f),
        size,
        modified,
        chunks,
        status,
      };
    });

    return {
      folders: folderStats,
      filesInDir: files.sort((a, b) => a.name.localeCompare(b.name))
    };
  }, [nodes, currentPath]);

  const handleGoUp = () => {
    if (currentPath) {
      const parent = getParentPath(currentPath);
      if (parent) {
        setCurrentPath(parent);
      }
    }
  };

  return (
    <div className="flex h-full w-full overflow-hidden text-zinc-300">
      
      {/* MAIN FILE EXPLORER */}
      <div className={cn(
        "flex-1 flex flex-col min-w-0 transition-all duration-300",
        showSideView ? "hidden lg:flex" : "flex"
      )}>
        
        {/* Header / Breadcrumb */}
        <div className="flex items-center gap-3 p-4 border-b border-white/5 bg-zinc-900/50">
          <div className="flex items-center gap-2 px-3 py-1.5 bg-zinc-950 rounded-lg border border-white/5 shadow-sm text-sm overflow-hidden whitespace-nowrap">
            <button 
              onClick={handleGoUp}
              disabled={!getParentPath(currentPath || "")}
              className="p-1 hover:bg-white/10 rounded disabled:opacity-30 disabled:hover:bg-transparent transition-colors"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="text-zinc-500 font-mono text-xs select-none pl-2 border-l border-white/10">PATH</span>
            <span className="font-mono text-xs text-cyan-400 truncate ml-2" title={currentPath || ""}>
              {currentPath || "Root"}
            </span>
          </div>
          
          <div className="flex-1" />
          
          <div className="text-xs text-zinc-500 font-mono">
            {nodes.length} Items Indexed
          </div>
        </div>

        {/* File List */}
        <div className="flex-1 overflow-y-auto p-4 scrollbar-hide">
          <div className="border border-white/5 rounded-xl bg-zinc-950/50 overflow-hidden shadow-xl">
            
            {/* Table Header */}
            <div className="grid grid-cols-[minmax(200px,1fr)_100px_150px_100px_80px_40px] gap-4 px-4 py-3 bg-zinc-900 border-b border-white/5 text-xs font-semibold text-zinc-400 tracking-wider uppercase">
              <div>Name</div>
              <div 
                className="flex items-center gap-1.5 cursor-help group" 
                title="The folder size is not as same as the actual folder in system, it's just representing the scanned files size."
              >
                Size <Info className="w-3.5 h-3.5 text-zinc-500 group-hover:text-zinc-300 transition-colors" />
              </div>
              <div>Modified</div>
              <div>Status</div>
              <div>Chunks</div>
              <div className="text-center">Action</div>
            </div>

            {loading ? (
              <div className="p-8 text-center text-sm text-zinc-500 animate-pulse">
                Loading File System...
              </div>
            ) : (
              <div className="divide-y divide-white/5">
                
                {/* UP FOLDER */}
                {getParentPath(currentPath || "") && (
                  <div 
                    onClick={handleGoUp}
                    className="grid grid-cols-[minmax(200px,1fr)_100px_150px_100px_80px_40px] gap-4 px-4 py-2.5 hover:bg-white/5 cursor-pointer items-center text-sm transition-colors group"
                  >
                    <div className="flex items-center gap-3">
                      <Folder className="w-5 h-5 text-cyan-500 group-hover:fill-cyan-500/20 transition-all" />
                      <span className="font-medium">..</span>
                    </div>
                    <div /> <div /> <div /> <div /> <div />
                  </div>
                )}

                {/* FOLDERS */}
                {folders.map(f => (
                  <div 
                    key={f.path}
                    onClick={() => setCurrentPath(f.path)}
                    className="grid grid-cols-[minmax(200px,1fr)_100px_150px_100px_80px_40px] gap-4 px-4 py-2.5 hover:bg-white/5 cursor-pointer items-center text-sm transition-colors group"
                  >
                    <div className="flex items-center gap-3 truncate">
                      <Folder className="w-5 h-5 text-cyan-400 group-hover:fill-cyan-400/20 transition-all" />
                      <span className="truncate font-medium group-hover:text-cyan-100">{f.name}</span>
                    </div>
                    <div className="text-xs text-zinc-400 font-mono">{formatBytes(f.size)}</div>
                    <div className="text-xs text-zinc-400 whitespace-nowrap truncate">{formatDate(f.modified)}</div>
                    <div className="flex items-center gap-2 text-xs">
                      {getStatusIcon(f.status)}
                      <span className="capitalize text-zinc-300">{f.status}</span>
                    </div>
                    <div className="text-xs font-mono text-zinc-400 pl-2">
                      {f.chunks > 0 ? (
                        <span className="flex items-center gap-1"><Hash className="w-3 h-3 text-cyan-500" />{f.chunks}</span>
                      ) : (
                        "-"
                      )}
                    </div>
                    <div />
                  </div>
                ))}

                {/* FILES */}
                {filesInDir.map(file => (
                  <div 
                    key={file.id}
                    onClick={() => loadNodeDetails(file.id)}
                    className={cn(
                      "grid grid-cols-[minmax(200px,1fr)_100px_150px_100px_80px_40px] gap-4 px-4 py-2.5 hover:bg-white/5 cursor-pointer items-center text-sm transition-colors group",
                      selectedNodeId === file.id && "bg-cyan-950/30"
                    )}
                  >
                    <div className="flex items-center gap-3 truncate">
                      {getFileIcon(file.extension)}
                      <span className="truncate group-hover:text-white" title={file.name}>{file.name}</span>
                    </div>
                    <div className="text-xs text-zinc-400 font-mono">{formatBytes(file.size_bytes)}</div>
                    <div className="text-xs text-zinc-400 whitespace-nowrap truncate">{formatDate(file.modified_ts)}</div>
                    <div className="flex items-center gap-2 text-xs">
                      {getStatusIcon(file.index_status)}
                      <span className="capitalize text-zinc-300">{file.index_status}</span>
                    </div>
                    <div className="text-xs font-mono text-zinc-400 pl-2">
                      {file.chunk_count > 0 ? (
                        <span className="flex items-center gap-1"><Hash className="w-3 h-3 text-cyan-500" />{file.chunk_count}</span>
                      ) : (
                        "-"
                      )}
                    </div>
                    <div className="flex justify-center">
                      <button 
                        onClick={(e) => handleOpenFile(e, file.path)}
                        className="p-1.5 text-zinc-500 hover:text-cyan-400 hover:bg-cyan-400/10 rounded transition-colors"
                        title="Open in default app"
                      >
                        <ExternalLink className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}

                {folders.length === 0 && filesInDir.length === 0 && getParentPath(currentPath || "") && (
                  <div className="p-8 text-center text-zinc-500 text-sm">
                    This folder is empty.
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* SIDE VIEW FOR DETAILS */}
      {showSideView && (
        <div className="w-full lg:w-96 flex flex-col border-l border-white/5 bg-zinc-950/80 backdrop-blur-xl shrink-0 absolute inset-0 z-10 lg:static">
          
          {/* Side View Header */}
          <div className="flex items-center justify-between p-4 border-b border-white/5 bg-zinc-900/50">
            <h3 className="font-medium text-sm flex items-center gap-2">
              <FileBox className="w-4 h-4 text-cyan-400" />
              File Details
            </h3>
            <button 
              onClick={() => setShowSideView(false)}
              className="p-1.5 hover:bg-white/10 rounded-lg transition-colors text-zinc-400 hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-5 scrollbar-hide space-y-6">
            {detailsLoading ? (
              <div className="animate-pulse space-y-4">
                <div className="h-4 bg-white/5 rounded w-3/4"></div>
                <div className="h-4 bg-white/5 rounded w-1/2"></div>
                <div className="h-24 bg-white/5 rounded w-full mt-6"></div>
              </div>
            ) : selectedDetails ? (
              <>
                {/* Basic Info */}
                <div>
                  <div className="flex items-start gap-3 mb-4">
                    <div className="p-3 bg-zinc-900 rounded-xl border border-white/5 shadow-inner">
                      {getFileIcon(selectedDetails.extension)}
                    </div>
                    <div className="flex-1 min-w-0">
                      <h4 className="text-sm font-medium text-white truncate" title={selectedDetails.name}>
                        {selectedDetails.name}
                      </h4>
                      <p className="text-xs text-zinc-500 truncate mt-0.5 font-mono" title={selectedDetails.path}>
                        {selectedDetails.path}
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3 mb-6">
                    <div className="bg-zinc-900/50 p-3 rounded-lg border border-white/5">
                      <div className="text-[10px] text-zinc-500 uppercase tracking-wider mb-1">Status</div>
                      <div className="flex items-center gap-2 text-sm capitalize">
                        {getStatusIcon(selectedDetails.index_status)}
                        {selectedDetails.index_status}
                      </div>
                    </div>
                    <div className="bg-zinc-900/50 p-3 rounded-lg border border-white/5">
                      <div className="text-[10px] text-zinc-500 uppercase tracking-wider mb-1">Size</div>
                      <div className="text-sm font-mono">{formatBytes(selectedDetails.size_bytes)}</div>
                    </div>
                  </div>
                  
                  {selectedDetails.failed_reason && (
                    <div className="mb-6 bg-red-500/10 border border-red-500/20 p-3 rounded-lg">
                      <div className="text-xs font-semibold text-red-400 flex items-center gap-2 mb-1">
                        <AlertCircle className="w-3 h-3" /> Error
                      </div>
                      <p className="text-xs text-red-300 font-mono whitespace-pre-wrap">
                        {selectedDetails.failed_reason}
                      </p>
                    </div>
                  )}
                </div>

                {/* AI Summary */}
                {selectedDetails.metadata?.summary && (
                  <div>
                    <h5 className="text-xs font-bold uppercase tracking-wider text-zinc-500 mb-3 flex items-center gap-2">
                      <MenuSquare className="w-3 h-3" />
                      AI Summary
                    </h5>
                    <div className="text-sm text-zinc-300 leading-relaxed bg-zinc-900/40 p-4 rounded-xl border border-white/5 italic">
                      {selectedDetails.metadata.summary}
                    </div>
                  </div>
                )}

                {/* Chunks */}
                {selectedDetails.chunks && selectedDetails.chunks.length > 0 && (
                  <div>
                    <h5 className="text-xs font-bold uppercase tracking-wider text-zinc-500 mb-3 flex items-center gap-2">
                      <Hash className="w-3 h-3" />
                      Indexed Chunks ({selectedDetails.chunk_count})
                    </h5>
                    <div className="space-y-3">
                      {selectedDetails.chunks.map((chunk, idx) => (
                        <div key={idx} className="bg-zinc-900/30 border border-white/5 p-3 rounded-lg hover:border-cyan-500/30 transition-colors group">
                          <div className="flex justify-between items-center mb-2">
                            <span className="text-[10px] bg-white/5 px-2 py-0.5 rounded text-zinc-400 font-mono">
                              Chunk {chunk.chunk_index}
                            </span>
                            {chunk.importance_score && (
                              <span className="text-[10px] text-cyan-400/80 font-mono bg-cyan-400/10 px-2 py-0.5 rounded">
                                Score: {chunk.importance_score.toFixed(2)}
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-zinc-400 font-mono leading-relaxed line-clamp-4 group-hover:line-clamp-none transition-all">
                            {chunk.chunk_text}
                          </p>
                          {chunk.selection_reason && (
                             <div className="mt-2 text-[9px] uppercase tracking-widest text-zinc-600">
                               Reason: {chunk.selection_reason}
                             </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </>
            ) : (
              <div className="text-center text-sm text-zinc-600 mt-10">
                Failed to load file details.
              </div>
            )}
          </div>
          
          {selectedDetails && (
             <div className="p-4 border-t border-white/5 bg-zinc-950">
               <button 
                  onClick={(e) => handleOpenFile(e, selectedDetails.path)}
                  className="w-full py-2.5 bg-cyan-500/10 hover:bg-cyan-500/20 text-cyan-400 text-sm font-medium rounded-lg border border-cyan-500/20 transition-colors flex items-center justify-center gap-2"
               >
                 <ExternalLink className="w-4 h-4" />
                 Open in Default App
               </button>
             </div>
          )}
        </div>
      )}

    </div>
  );
}

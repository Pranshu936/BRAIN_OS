"use client";

import React, { useState, useEffect } from "react";
import {
  ImageIcon,
  Calendar,
  Info,
  ExternalLink,
  CheckCircle2,
  AlertCircle,
  Clock,
  X,
  FileBox,
  Image as LucideImage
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

// --- Helpers ---
const formatBytes = (bytes: number) => {
  if (!bytes || bytes === 0) return "0 B";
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

export default function ImagesPage() {
  const [images, setImages] = useState<DBNode[]>([]);
  const [loading, setLoading] = useState(true);
  
  // Selection / Side View
  const [selectedImage, setSelectedImage] = useState<DBNode | null>(null);
  const [showSideView, setShowSideView] = useState(false);

  useEffect(() => {
    let handler: any;
    let timeoutId: NodeJS.Timeout | null = null;
    let isFetching = false;
    let needsRefetch = false;

    const fetchImages = async () => {
      if (isFetching) return;
      isFetching = true;
      try {
        if (window.electronAPI?.files?.getImages) {
          const res = await window.electronAPI.files.getImages();
          if (res.success && res.images) {
            setImages(res.images);
          }
        }
      } catch (err) {
        console.error("Failed to fetch images", err);
      } finally {
        isFetching = false;
        if (needsRefetch) {
           needsRefetch = false;
           timeoutId = setTimeout(() => {
             timeoutId = null;
             fetchImages();
           }, 1500);
        }
      }
    };

    const initialFetch = async () => {
      setLoading(true);
      await fetchImages();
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
              fetchImages();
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

  const handleOpenFile = async (e: React.MouseEvent, path: string) => {
    e.stopPropagation();
    if (window.electronAPI?.files?.open) {
      await window.electronAPI.files.open(path);
    }
  };

  const handleImageClick = (img: DBNode) => {
    setSelectedImage(img);
    setShowSideView(true);
  };

  return (
    <div className="flex h-full w-full overflow-hidden text-zinc-300">
      
      {/* MAIN GALLERY */}
      <div className={cn(
        "flex-1 flex flex-col min-w-0 transition-all duration-300",
        showSideView ? "hidden lg:flex" : "flex"
      )}>
        
        {/* Header */}
        <div className="flex items-center gap-3 p-4 border-b border-white/5 bg-zinc-900/50">
          <div className="flex items-center gap-2">
            <LucideImage className="w-5 h-5 text-purple-400" />
            <h2 className="text-sm font-medium text-white">Images</h2>
          </div>
          <div className="flex-1" />
          <div className="text-xs text-zinc-500 font-mono">
            {images.length} Items
          </div>
        </div>

        {/* Gallery Grid */}
        <div className="flex-1 overflow-y-auto p-6 scrollbar-hide">
          {loading ? (
            <div className="p-8 text-center text-sm text-zinc-500 animate-pulse">
              Loading Images...
            </div>
          ) : images.length === 0 ? (
            <div className="p-8 text-center text-zinc-500 text-sm">
              No images found.
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6 gap-6">
              {images.map((img) => (
                <div 
                  key={img.id}
                  onClick={() => handleImageClick(img)}
                  className={cn(
                    "group relative aspect-square rounded-xl overflow-hidden bg-zinc-900 border border-white/5 cursor-pointer hover:border-cyan-500/50 transition-all shadow-md hover:shadow-cyan-500/20",
                    selectedImage?.id === img.id && "border-cyan-500 ring-2 ring-cyan-500/30"
                  )}
                >
                  <img
                    src={`brainos-icon://${encodeURIComponent(img.path)}`}
                    alt={img.name}
                    className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                    loading="lazy"
                  />
                  
                  {/* Overlay on hover */}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex flex-col justify-end p-3">
                    <p className="text-xs font-medium text-white truncate" title={img.name}>
                      {img.name}
                    </p>
                    <p className="text-[10px] text-zinc-400 font-mono mt-1">
                      {formatBytes(img.size_bytes)}
                    </p>
                    
                    <button 
                      onClick={(e) => handleOpenFile(e, img.path)}
                      className="absolute top-2 right-2 p-1.5 bg-black/50 text-white rounded-md hover:bg-cyan-500 transition-colors backdrop-blur-md opacity-0 group-hover:opacity-100 transform translate-y-2 group-hover:translate-y-0 duration-300"
                      title="Open Image"
                    >
                      <ExternalLink className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* SIDE VIEW FOR DETAILS */}
      {showSideView && (
        <div className="w-full lg:w-[400px] flex flex-col border-l border-white/5 bg-zinc-950/80 backdrop-blur-xl shrink-0 absolute inset-0 z-10 lg:static">
          
          {/* Side View Header */}
          <div className="flex items-center justify-between p-4 border-b border-white/5 bg-zinc-900/50">
            <h3 className="font-medium text-sm flex items-center gap-2">
              <FileBox className="w-4 h-4 text-purple-400" />
              Image Details
            </h3>
            <button 
              onClick={() => setShowSideView(false)}
              className="p-1.5 hover:bg-white/10 rounded-lg transition-colors text-zinc-400 hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-5 scrollbar-hide space-y-6">
            {selectedImage ? (
              <>
                {/* Image Preview */}
                <div className="rounded-xl overflow-hidden border border-white/10 bg-black shadow-lg flex items-center justify-center">
                   <img 
                      src={`brainos-icon://${encodeURIComponent(selectedImage.path)}`}
                      alt={selectedImage.name}
                      className="max-w-full max-h-[300px] object-contain"
                   />
                </div>

                {/* Basic Info */}
                <div>
                  <div className="flex items-start gap-3 mb-4">
                    <div className="flex-1 min-w-0">
                      <h4 className="text-sm font-medium text-white break-all" title={selectedImage.name}>
                        {selectedImage.name}
                      </h4>
                      <p className="text-xs text-zinc-500 break-all mt-1 font-mono" title={selectedImage.path}>
                        {selectedImage.path}
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3 mb-6">
                    <div className="bg-zinc-900/50 p-3 rounded-lg border border-white/5">
                      <div className="text-[10px] text-zinc-500 uppercase tracking-wider mb-1">Status</div>
                      <div className="flex items-center gap-2 text-sm capitalize">
                        {getStatusIcon(selectedImage.index_status)}
                        {selectedImage.index_status}
                      </div>
                    </div>
                    <div className="bg-zinc-900/50 p-3 rounded-lg border border-white/5">
                      <div className="text-[10px] text-zinc-500 uppercase tracking-wider mb-1">Size</div>
                      <div className="text-sm font-mono">{formatBytes(selectedImage.size_bytes)}</div>
                    </div>
                    <div className="bg-zinc-900/50 p-3 rounded-lg border border-white/5 col-span-2">
                      <div className="text-[10px] text-zinc-500 uppercase tracking-wider mb-1 flex items-center gap-1">
                        <Calendar className="w-3 h-3" /> Modified Date
                      </div>
                      <div className="text-sm font-mono">{formatDate(selectedImage.modified_ts)}</div>
                    </div>
                  </div>
                </div>
              </>
            ) : (
              <div className="text-center text-sm text-zinc-600 mt-10">
                Failed to load image details.
              </div>
            )}
          </div>
          
          {selectedImage && (
             <div className="p-4 border-t border-white/5 bg-zinc-950">
               <button 
                  onClick={(e) => handleOpenFile(e, selectedImage.path)}
                  className="w-full py-2.5 bg-purple-500/10 hover:bg-purple-500/20 text-purple-400 text-sm font-medium rounded-lg border border-purple-500/20 transition-colors flex items-center justify-center gap-2"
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

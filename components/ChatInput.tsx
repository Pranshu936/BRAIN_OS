"use client";
import React, { useState } from "react";
import {
  Paperclip,
  Image,
  Mic,
  SendHorizontal,
  X,
  FileText,
} from "lucide-react";
import { Input } from "./ui/input";

export default function ChatInput() {
  const [uploadedFile, setUploadedFile] = useState<File | null>(null);

  const uploadFiles = async () => {
    if (!uploadedFile) return;

    const formData = new FormData();
    formData.append("file", uploadedFile);

    for (const [key, value] of formData.entries()) {
      console.log(key, value);
    }

    setUploadedFile(null);
  };

  return (
    <div className="w-full fixed bottom-0 max-w-4xl mx-auto p-4 space-y-3">
      {/* FILE PREVIEW POPOVER */}
      {uploadedFile && (
        <div className="flex items-center justify-between rounded-lg border border-[#1F1F22] bg-[#0F0F11] px-4 py-2 shadow-md">
          <div className="flex items-center gap-3 overflow-hidden">
            <FileText className="h-5 w-5 text-[#00CFD5]" />
            <div className="flex flex-col overflow-hidden">
              <span className="truncate text-sm text-[#F4F4F5]">
                {uploadedFile.name}
              </span>
              <span className="text-xs text-[#71717A]">
                {(uploadedFile.size / 1024).toFixed(1)} KB
              </span>
            </div>
          </div>

          <button
            onClick={() => setUploadedFile(null)}
            className="text-[#71717A] hover:text-red-400 transition"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* INPUT CONTAINER */}
      <div className="relative rounded-xl border border-[#1F1F22] bg-[#121214] p-4 focus-within:border-[#00CFD5]/50 shadow-sm">
        <textarea
          placeholder="Ask anything or add a new memory..."
          className="w-full text-[#F4F4F5] placeholder-[#52525B] outline-none resize-none min-h-10 bg-transparent text-sm md:text-base"
          rows={1}
        />

        <div className="mt-4 flex items-center justify-between">
          <div className="flex items-center gap-6">
            {/* FILE */}
            <label htmlFor="files">
              <IconButton label="Upload">
                <Paperclip />
              </IconButton>
              <Input
                id="files"
                type="file"
                className="hidden"
                onChange={(e) =>
                  setUploadedFile(e.target.files?.[0] || null)
                }
              />
            </label>

            {/* IMAGE */}
            <label htmlFor="images">
              <IconButton label="Image">
                <Image />
              </IconButton>
              <Input
                id="images"
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) =>
                  setUploadedFile(e.target.files?.[0] || null)
                }
              />
            </label>

            {/* AUDIO */}
            <label htmlFor="audios">
              <IconButton label="Voice">
                <Mic />
              </IconButton>
              <Input
                id="audios"
                type="file"
                accept="audio/*"
                className="hidden"
                onChange={(e) =>
                  setUploadedFile(e.target.files?.[0] || null)
                }
              />
            </label>
          </div>

          <button
            onClick={uploadFiles}
            disabled={!uploadedFile}
            className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#F4F4F5] text-[#09090B]
              hover:bg-[#00CFD5] disabled:opacity-40 disabled:cursor-not-allowed transition-all"
          >
            <SendHorizontal className="h-5 w-5 rotate-45deg" />
          </button>
        </div>
      </div>
    </div>
  );
}

/* ------------------ */
/* Reusable Icon Btn  */
/* ------------------ */
function IconButton({
  children,
  label,
}: {
  children: React.ReactNode;
  label: string;
}) {
  return (
    <div className="flex items-center gap-2 cursor-pointer text-[10px] font-bold uppercase tracking-widest text-[#71717A] hover:text-[#F4F4F5] transition-colors group">
      {React.cloneElement(children as any, {
        className:
          "h-4 w-4 text-[#71717A] group-hover:text-[#00CFD5]",
      })}
      {label}
    </div>
  );
}

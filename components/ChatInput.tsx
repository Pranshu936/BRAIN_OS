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
  const [text, setText] = useState("");

  const uploadFiles = async () => {
    if (!uploadedFile && !text.trim()) return;

    const formData = new FormData();

    if (uploadedFile) {
      formData.append("file", uploadedFile);
    }

    if (text.trim()) {
      formData.append("text", text.trim());
    }

    console.log("data", text);

    try {
      const res = await fetch(
        "http://localhost:8000/search",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            query: text,
            top_k: 5,
          }),
        }
      );

      if (!res.ok) throw new Error("Upload failed");

      const data = await res.json();
      console.log(data);
    } catch (err) {
      console.error(err);
    } finally {
      setUploadedFile(null);
      setText("");
    }
  };

  return (
    <div className="w-full fixed bottom-0 max-w-4xl mx-auto p-4 space-y-3">
      {/* FILE PREVIEW */}
      {uploadedFile && (
        <div className="flex items-center justify-between rounded-lg border border-[#1F1F22] bg-[#0F0F11] px-4 py-2">
          <div className="flex items-center gap-3 overflow-hidden">
            <FileText className="h-5 w-5 text-[#00CFD5]" />
            <div className="overflow-hidden">
              <p className="truncate text-sm text-white">
                {uploadedFile.name}
              </p>
              <p className="text-xs text-gray-400">
                {(uploadedFile.size / 1024).toFixed(1)} KB
              </p>
            </div>
          </div>

          <button onClick={() => setUploadedFile(null)}>
            <X className="h-4 w-4 text-gray-400 hover:text-red-400" />
          </button>
        </div>
      )}

      {/* INPUT */}
      <div className="rounded-xl border border-[#1F1F22] bg-[#121214] p-4">
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              uploadFiles();
            }
          }}
          placeholder="Ask anything..."
          rows={1}
          className="w-full resize-none bg-transparent text-white outline-none"
        />

        <div className="mt-4 flex justify-between items-center">
          <div className="flex gap-5">
            <FileInput
              id="file"
              accept="*/*"
              icon={<Paperclip />}
              label="Upload"
              onSelect={setUploadedFile}
            />
            <FileInput
              id="image"
              accept="image/*"
              icon={<Image />}
              label="Image"
              onSelect={setUploadedFile}
            />
            <FileInput
              id="audio"
              accept="audio/*"
              icon={<Mic />}
              label="Voice"
              onSelect={setUploadedFile}
            />
          </div>

          <button
            onClick={uploadFiles}
            disabled={!uploadedFile && !text.trim()}
            className="h-10 w-10 rounded-lg bg-white text-black disabled:opacity-40"
          >
            <SendHorizontal className="h-5 w-5 rotate-45" />
          </button>
        </div>
      </div>
    </div>
  );
}

/* ------------------ */
/* Reusable File Btn  */
/* ------------------ */
function FileInput({
  id,
  accept,
  icon,
  label,
  onSelect,
}: {
  id: string;
  accept: string;
  icon: React.ReactNode;
  label: string;
  onSelect: (file: File | null) => void;
}) {
  return (
    <label className="cursor-pointer flex items-center gap-2 text-xs text-gray-400 hover:text-white">
      {icon}
      {label}
      <Input
        id={id}
        type="file"
        accept={accept}
        className="hidden"
        onChange={(e) => onSelect(e.target.files?.[0] || null)}
      />
    </label>
  );
}
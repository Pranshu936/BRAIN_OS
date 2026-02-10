"use client";
import React, { useState, useRef, useEffect } from "react";
import {
  Paperclip,
  Image,
  Mic,
  SendHorizontal,
  X,
  FileText,
  Search,
  ExternalLink,
  ChevronRight,
  Loader2,
  CheckCircle2,
} from "lucide-react";
import { Input } from "./ui/input";
import { checkDocType } from "@/lib/docType";

interface SearchResult {
  file: string;
  path: string;
  similarity: number;
  summary: string;
}

interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
  results?: SearchResult[];
  status?: "uploading" | "success" | "error";
  timestamp: Date;
}

export default function ChatInput() {
  const [uploadedFile, setUploadedFile] = useState<File | null>(null);
  const [text, setText] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, isLoading]);

  const handleSend = async () => {
    if (!text.trim() && !uploadedFile) return;

    const currentQuery = text;
    const currentFile = uploadedFile;

    setText("");
    setUploadedFile(null);

    // 1. Add User Message
    const userMessage: Message = {
      id: Date.now().toString(),
      role: "user",
      content: currentQuery || (currentFile ? `Uploaded file: ${currentFile.name}` : ""),
      timestamp: new Date(),
    };
    setMessages((prev) => [...prev, userMessage]);
    setIsLoading(true);

    try {
      // 2. handle file upload

      if (currentFile) {

        const docType: string = await checkDocType(currentFile);
        const fileContent = await readFileAsText(currentFile);


        if (docType === "image") {
          console.log("Image is detected")
          const formData = new FormData();
          formData.append("image", currentFile);
          // formData.append("type", docType);
          const insertImage = await fetch("http://localhost:8000/image", {
            method: "POST",
            body: formData
          });
          if (!insertImage.ok) throw new Error("Failed to index image");
        } else {
          const insertRes = await fetch("http://localhost:8000/insert", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
            },
            body: JSON.stringify([{
              title: currentFile.name,
              path: currentFile.name, // Using name as path for now
              content: fileContent,
            }]),
          });

          if (!insertRes.ok) throw new Error("Failed to index file");
        }

        setMessages((prev) => [...prev, {
          id: (Date.now() + 1).toString(),
          role: "assistant",
          content: `Successfully indexed "${currentFile.name}". It is now searchable.`,
          status: "success",
          timestamp: new Date(),
        }]);
      }

      // 3. Handle Search (Only if text query exists)
      if (currentQuery.trim()) {
        const res = await fetch("http://localhost:8000/search", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            query: currentQuery,
            top_k: 5,
          }),
        });

        if (!res.ok) throw new Error("Search failed");

        const data = await res.json();
        console.log("Data", data)

        const assistantMessage: Message = {
          id: (Date.now() + 2).toString(),
          role: "assistant",
          content: data.results && data.results.length > 0
            ? `I found ${data.results.length} relevant matches for your query.`
            : "I couldn't find any close matches for that query.",
          results: data.results || [],
          timestamp: new Date(),
        };

        setMessages((prev) => [...prev, assistantMessage]);
      }
    } catch (err) {
      console.error(err);
      setMessages((prev) => [...prev, {
        id: (Date.now() + 3).toString(),
        role: "assistant",
        content: "Sorry, I encountered an error. Please make sure the backend is running.",
        status: "error",
        timestamp: new Date(),
      }]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleFileOpen = async (filePath: string) => {
    if (!window.electronAPI) return;
    const result = await window.electronAPI.openFile(filePath)
    if (result.success) {
      console.log(`Opened file: ${filePath}`)
    } else {
      console.error(`Failed to open file: ${filePath}`)
    }
  }

  const readFileAsText = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = reject;
      reader.readAsText(file);
    });
  };

  return (
    <div className="flex flex-col h-[calc(100vh-40px)] w-full max-w-4xl mx-auto relative pt-16">
      {/* Messages Area */}
      <div className="flex-1 overflow-y-auto p-4 space-y-6 scrollbar-hide mb-32">
        {messages.length === 0 && (
          <div className="h-full flex flex-col items-center justify-center text-center space-y-4 opacity-50 bg-[#09090b]">
            <div className="h-16 w-16 rounded-2xl bg-zinc-900 flex items-center justify-center border border-zinc-800">
              <Search className="h-8 w-8 text-cyan-500" />
            </div>
            <div>
              <h3 className="text-xl font-semibold text-white">Brain OS Chat</h3>
              <p className="text-zinc-400 max-w-xs">
                Upload files to index them or ask questions to search your memories.
              </p>
            </div>
          </div>
        )}

        {messages.map((message) => (
          <div
            key={message.id}
            className={`flex ${message.role === "user" ? "justify-end" : "justify-start"
              }`}
          >
            <div
              className={`max-w-[85%] rounded-2xl p-4 ${message.role === "user"
                ? "bg-cyan-500 text-black font-medium"
                : message.status === "success"
                  ? "bg-emerald-500/10 border border-emerald-500/20 text-emerald-400"
                  : "bg-zinc-900 border border-zinc-800 text-zinc-100"
                }`}
            >
              <div className="flex items-start gap-3">
                {message.status === "success" && <CheckCircle2 className="h-4 w-4 mt-0.5" />}
                <p className="text-sm leading-relaxed">{message.content}</p>
              </div>

              {message.results && message.results.length > 0 && (
                <div className="mt-4 space-y-3">
                  {message.results.map((result, idx) => (
                    <div
                      key={idx}
                      className="group relative overflow-hidden rounded-xl border border-white/5 bg-white/5 p-3 hover:bg-white/10 transition-all duration-300"
                    >
                      <div className="flex items-center justify-between mb-2">
                        <div className="flex items-center gap-2">
                          <FileText className="h-4 w-4 text-cyan-500" />
                          <span className="text-xs font-bold text-zinc-200 truncate max-w-[200px]">
                            {result.file}
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-cyan-500/20 text-cyan-400 border border-cyan-500/30">
                            {Math.round(result.similarity * 100)}% Match
                          </span>
                        </div>
                      </div>

                      {result.summary && (
                        <p className="text-xs text-zinc-400 line-clamp-2 italic mb-2">
                          "{result.summary}"
                        </p>
                      )}

                      <div className="flex items-center justify-between mt-2 pt-2 border-t border-white/5">
                        <span className="text-[10px] text-zinc-500 truncate max-w-[250px]">
                          {result.path}
                        </span>
                        <button onClick={() => handleFileOpen(result.path)} className="flex items-center cursor-pointer gap-1 text-[10px] text-cyan-500 hover:text-cyan-400 transition-colors">
                          Open <ExternalLink className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        ))}

        {isLoading && (
          <div className="flex justify-start">
            <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-4 flex items-center gap-3">
              <Loader2 className="h-4 w-4 animate-spin text-cyan-500" />
              <span className="text-sm text-zinc-400">Processing...</span>
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Input Area */}
      <div className="fixed bottom-0 left-0 lg:left-64 right-0 p-4 space-y-3 bg-[#09090b]/80 backdrop-blur-xl border-t border-zinc-800/50">
        <div className="max-w-4xl mx-auto w-full">
          {/* FILE PREVIEW */}
          {uploadedFile && (
            <div className="flex items-center justify-between rounded-lg border border-[#1F1F22] bg-[#0F0F11] px-4 py-2 mb-3">
              <div className="flex items-center gap-3 overflow-hidden">
                <FileText className="h-5 w-5 text-[#00CFD5]" />
                <div className="overflow-hidden">
                  <p className="truncate text-sm text-white">{uploadedFile.name}</p>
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
          <div className="rounded-xl border border-[#1F1F22] bg-[#121214] p-4 shadow-2xl focus-within:border-cyan-500/50 transition-colors">
            <textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  handleSend();
                }
              }}
              placeholder="Message your brain..."
              rows={1}
              className="w-full resize-none bg-transparent text-white outline-none placeholder:text-zinc-600"
            />

            <div className="mt-4 flex justify-between items-center">
              <div className="flex gap-5">
                <FileInput
                  id="file"
                  accept=".txt,.md,.js,.ts,.tsx,.py,.c,.cpp,.h,.json"
                  icon={<Paperclip className="h-4 w-4" />}
                  label="Upload Text"
                  onSelect={setUploadedFile}
                />
                <FileInput
                  id="image"
                  accept="image/*"
                  icon={<Image className="h-4 w-4" />}
                  label="Image"
                  onSelect={setUploadedFile}
                />
                <FileInput
                  id="audio"
                  accept="audio/*"
                  icon={<Mic className="h-4 w-4" />}
                  label="Voice"
                  onSelect={setUploadedFile}
                />
              </div>

              <button
                onClick={handleSend}
                disabled={(!uploadedFile && !text.trim()) || isLoading}
                className="h-10 w-10 cursor-pointer flex items-center justify-center rounded-lg bg-white text-black disabled:opacity-40 transition-all hover:scale-105 active:scale-95 shadow-[0_0_15px_rgba(255,255,255,0.2)]"
              >
                {isLoading ? (
                  <Loader2 className="h-5 w-5 animate-spin" />
                ) : (
                  <SendHorizontal className="h-5 w-5 -rotate-45" />
                )}
              </button>
            </div>
          </div>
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
    <label className="cursor-pointer flex items-center gap-2 text-xs text-gray-400 hover:text-white transition-colors group">
      <span className="group-hover:text-cyan-500 transition-colors">{icon}</span>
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
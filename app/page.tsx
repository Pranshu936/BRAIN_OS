"use client";

import { useEffect, useState } from "react";
import DialogueBox from "@/components/DialogueBox";

export default function Home() {
  const [showDialog, setShowDialog] = useState(false);
  const [files, setFiles] = useState<string[] | null>(null);

  const requestDesktopAccess = async () => {
    if (!window.electronAPI) {
      alert("Electron preload not loaded");
      return;
    }

    setShowDialog(false);

    const files = await window.electronAPI.getDesktopFiles();
    setFiles(files);
    console.log("Desktop files:", files);
  };

  useEffect(() => {
    // Show permission dialog on first load
    setShowDialog(true);
  }, []);

  return (
    <div className="flex min-h-screen overflow-y-hidden p-6 items-center justify-center bg-zinc-50 font-sans dark:bg-black">
      {showDialog && (
        <DialogueBox
          onAllow={requestDesktopAccess}
          onCancel={() => setShowDialog(false)}
        />
      )}

      <main className="grid grid-cols-3 gap-4">
        {files?.map((f) => (
          <div key={f} className="p-4 border border-gray-300 rounded-md">
            <p className="text-sm text-center line-clamp-2 break-all">{f}</p>
          </div>
        ))}
      </main>
    </div>
  );
}

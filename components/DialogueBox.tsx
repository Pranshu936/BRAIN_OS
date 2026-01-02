"use client";

type DialogueBoxProps = {
  onAllow: () => void;
  onCancel: () => void;
};

const DialogueBox = ({ onAllow, onCancel }: DialogueBoxProps) => {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
      <div className="w-full max-w-md rounded-lg bg-white p-6 shadow-lg dark:bg-zinc-900">
        <h2 className="text-lg font-semibold text-zinc-900 dark:text-white">
          Allow Desktop Access
        </h2>

        <p className="mt-3 text-sm text-zinc-600 dark:text-zinc-300">
          This app needs access to your Desktop files to continue. You will be
          asked to select your Desktop folder.
        </p>

        <div className="mt-6 flex justify-end gap-3">
          <button
            className="rounded-md border px-4 py-2 text-sm hover:bg-zinc-100 dark:hover:bg-zinc-800"
            onClick={onCancel}
          >
            Cancel
          </button>

          <button
            className="rounded-md bg-blue-600 px-4 py-2 text-sm text-white hover:bg-blue-700"
            onClick={onAllow}
          >
            Allow
          </button>
        </div>
      </div>
    </div>
  );
};

export default DialogueBox;

export { };

declare global {
  interface Window {
    electronAPI: {
      getDesktopFiles: () => Promise<{ title: string; path: string; content: string }[] | null>;
      openFile: (filePath: string) => Promise<{ success: boolean; error?: string }>
    };
  }
}

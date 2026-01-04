export { };

declare global {
  interface Window {
    electronAPI: {
      getDesktopFiles: () => Promise<{ title: string; path: string; content: string }[] | null>;
    };
  }
}

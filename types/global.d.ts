export {};

declare global {
  interface Window {
    electronAPI: {
      getDesktopFiles: () => Promise<string[] | null>;
    };
  }
}

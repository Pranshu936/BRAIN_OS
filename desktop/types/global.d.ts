export { };

type User = {
  name: string,
  email: string
}

declare global {
  interface Window {
    electronAPI: {
      getDesktopFiles: () => Promise<{ title: string; path: string; content: string }[] | null>;
      openFile: (filePath: string) => Promise<{ success: boolean; error?: string }>
      saveCred: (token: string) => Promise<{ success: boolean; error?: string }>
      getCred: () => Promise<{ success: boolean }>
      clearCred: () => Promise<{ success: boolean; error?: string }>
      saveUser: (user: User) => Promise<{ success: boolean; error?: string }>
      getUser: () => Promise<{ success: boolean; error?: string, user: User }>
      insertNotesBatch: (files: { title: string; path: string; content: string }[]) => Promise<{ success: boolean; message: string }>
      searchNotes: (query: string, top_k?: number) => Promise<{ success: boolean; message: string; results?: { file: string; path: string; similarity: number; summary: string }[] }>
    };
  }
}

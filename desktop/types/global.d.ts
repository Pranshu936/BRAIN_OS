export { };

type User = {
  name: string;
  email: string;
};

type FileNote = {
  title: string;
  path: string;
  content: string;
};

type SearchResult = {
  file: string;
  path: string;
  similarity: number;
  summary: string;
};

declare global {
  interface Window {
    electronAPI: {
      // =========================
      // FILE SYSTEM
      // =========================
      getDesktopFiles: () => Promise<FileNote[] | null>;
      openFile: (filePath: string) => Promise<{ success: boolean; error?: string }>;

      // =========================
      // USER STORAGE
      // =========================
      saveUser: (user: User) => Promise<{ success: boolean; error?: string }>;
      getUser: () => Promise<{ success: boolean; error?: string; user?: User }>;

      // =========================
      // NOTES / SEMANTIC SEARCH
      // =========================
      semanticInsert: (files: FileNote[]) => Promise<{ success: boolean; message: string }>;

      searchNotes: (
        query: string,
        top_k?: number
      ) => Promise<{
        success: boolean;
        message: string;
        results?: SearchResult[];
      }>;

      // =========================
      // AUTH
      // =========================
      login: (user: { email: string; password: string }) => Promise<{ success: boolean; error?: string }>;

      register: (user: { name: string; email: string; password: string }) => Promise<{ success: boolean; error?: string }>;

      me: () => Promise<{ success: boolean; user?: User; error?: string }>;

      logout: () => Promise<{ success: boolean; error?: string }>;
    };
  }
}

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
    };
  }
}

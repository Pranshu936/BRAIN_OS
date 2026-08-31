import { ipcMain } from "electron";
import Store from "electron-store";
import { backendRequest } from "../../lib/BackendRequest.js";
import { startGoogleAuth } from "../Oauth/googleAuth.js"

const store = new Store();
const SERVICE = "BRAIN_OS";

export function registerAuthIPC() {

    //SAVE STORE'S USER
    ipcMain.handle("user:save", (_, user) => {
        store.set("user", user);
        return { success: true };
    });

    //GET STORE'S USER
    ipcMain.handle("user:get", () => {
        const user = store.get("user");

        if (!user) {
            return { success: false };
        }

        return { success: true, user, token: store.get("auth_token") };
    });

    //ME
    ipcMain.handle("auth:me", async () => {
        try {
            const response = await backendRequest("/users/me", "GET");
            const res = await response.json();

            if (!response.ok) {
                return { success: false, error: res.message || "Not authenticated" };
            }

            const userData = {
                id: res.user.id,
                email: res.user.email,
                name: res.user.name
            }

            store.set("user", userData);

            return { success: true, user: userData };

        } catch (error) {
            return { success: false, error: error.message };
        }
    });

    //REGISTER
    ipcMain.handle("user:register", async (_, user) => {
        const response = await backendRequest("/auth/register", "POST", user);
        const res = await response.json();

        if (!response.ok) {
            return { success: false, error: res.message };
        }

        return { success: true };
    });

    //LOGIN
    ipcMain.handle("user:login", async (_, user) => {
        const response = await backendRequest("/auth/login", "POST", user);
        const res = await response.json();

        if (!response.ok) {
            return { success: false, error: res.message };
        }

        store.set("auth_token", res.token);

        return { success: true, token: res.token };
    });

    //GOOGLE AUTH
    ipcMain.handle("auth:google", async () => {
        await startGoogleAuth();

        return {
            success: true,
        }
    })

    //LOGOUT
    ipcMain.handle("auth:clear", async () => {
        store.delete("user");
        store.delete("auth_token");

        return { success: true };
    });
}

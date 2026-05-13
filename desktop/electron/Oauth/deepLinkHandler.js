import { showMainWindow } from "../main/window.js";

export async function handleDeepLink(url) {

    const parsed = new URL(url);

    const code = parsed.searchParams.get("code");

    if (!code) return;

    const response = await fetch("http://localhost:8000/api/v1/auth/google", {
        method: "POST",
        headers: {
            "Content-Type": "application/json"
        },
        body: JSON.stringify({ code })
    });

    const res = await response.json();

    const mainWindow = showMainWindow();
    mainWindow.webContents.send("auth:google-success", res);
}

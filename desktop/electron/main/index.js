import "dotenv/config";
import { app } from "electron"
import { createWindow } from "./window.js"
import { registerAuthIPC } from "../ipc/auth.ipc.js"
import { registerSemanticIPC } from "../ipc/semantic.ipc.js"
import { registerFileIPC } from "../ipc/file.ipc.js";
import { startGoogleAuth } from "../Oauth/googleAuth.js";
import { handleDeepLink } from "../Oauth/deepLinkHandler.js";

app.setAsDefaultProtocolClient("BRAINOS")


app.on("open-url", (event, url) => {
    event.preventDefault();
    handleDeepLink(url);
});

app.whenReady().then(() => {
    registerAuthIPC();
    registerSemanticIPC();
    registerFileIPC()
    startGoogleAuth()

    createWindow()
})
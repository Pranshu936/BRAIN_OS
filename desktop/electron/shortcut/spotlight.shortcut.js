import { globalShortcut } from "electron";

export function registerSpotlightShortcut(toggle) {
    // Unregister first to avoid conflicts on re-register
    globalShortcut.unregister("CommandOrControl+Shift+Space");

    const ret = globalShortcut.register("CommandOrControl+Shift+Space", () => {
        console.log("[Spotlight] Shortcut triggered");
        toggle();
    });

    if (!ret) {
        console.error("[Spotlight] Shortcut registration FAILED — 'CommandOrControl+Shift+Space' may be taken by the OS");
    } else {
        console.log("[Spotlight] Shortcut registered: CommandOrControl+Shift+Space");
    }
}

export function unregisterShortcuts() {
    globalShortcut.unregisterAll();
}
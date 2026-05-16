import os from "os";

import { getLinuxApps } from "../../lib/spotlight/platform/linux.js";
import { getWindowsApps } from "../../lib/spotlight/platform/windows.js";
import { getMacApps } from "../../lib/spotlight/platform/mac.js";

export async function getInstalledApps() {

    const platform = os.platform();

    switch (platform) {

        case "linux":
            return getLinuxApps();

        case "win32":
            return getWindowsApps();

        case "darwin":
            return getMacApps();

        default:
            return [];
    }
}
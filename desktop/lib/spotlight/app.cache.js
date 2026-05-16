let INSTALLED_APPS = [];

export function setApps(apps) {
    INSTALLED_APPS = apps;
}

export function getApps() {
    return INSTALLED_APPS;
}
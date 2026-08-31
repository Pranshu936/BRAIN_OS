import Store from "electron-store";

const store = new Store();

function getAuthToken() {
    return store.get("auth_token");
}

export async function backendRequest(endpoint, method, data) {
    const token = getAuthToken();
    const headers = {
        "Content-Type": "application/json"
    }
    if (token) {
        headers.Authorization = `Bearer ${token}`;
    }

    return fetch(`${process.env.NEXT_PUBLIC_BACKEND_URL}/api/v1${endpoint}`, {
        method,
        headers,
        body: data ? JSON.stringify(data) : undefined
    });
}

export async function backendFormRequest(endpoint, method, formData) {
    const token = getAuthToken();
    const headers = {}
    if (token) {
        headers.Authorization = `Bearer ${token}`;
    }

    return fetch(`${process.env.NEXT_PUBLIC_BACKEND_URL}/api/v1${endpoint}`, {
        method,
        headers,
        body: formData
    });
}

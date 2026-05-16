import keytar from "keytar";

const SERVICE = "BRAIN_OS";

async function getAuthToken() {
    const token = await keytar.getPassword(SERVICE, "auth_token");
    return token;
}

export async function backendRequest(endpoint, method, data) {
    const token = await getAuthToken();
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
    const token = await getAuthToken();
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

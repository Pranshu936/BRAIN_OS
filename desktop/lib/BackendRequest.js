import keytar from "keytar";

const SERVICE = "BRAIN_OS";

export async function backendRequest(endpoint, method, data) {
    const token = await keytar.getPassword(SERVICE, "auth_token");
    return fetch(`${process.env.NEXT_PUBLIC_BACKEND_URL}/api/v1${endpoint}`, {
        method,
        headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`
        },
        body: data ? JSON.stringify(data) : undefined
    });
}
import keytar from "keytar";

const SERVICE = "BRAIN_OS";

export async function backendRequest(
    endpoint: string,
    method: string,
    data?: any
) {

    const token = await keytar.getPassword(SERVICE, "auth_token");
    return fetch(`${process.env.NEXT_PUBLIC_BACKEND_URL}${endpoint}`, {
        method,
        headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`
        },
        body: data ? JSON.stringify(data) : undefined
    });
}
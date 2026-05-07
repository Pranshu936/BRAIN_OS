const SERVICE = "BRAIN_OS";

export async function backendRequest(endpoint, method, data) {
    return fetch(`https://brain-os-t76v.onrender.com/api/v1${endpoint}`, {
        method,
        headers: {
            "Content-Type": "application/json"
        },
        body: data ? JSON.stringify(data) : undefined
    });
}

export async function backendFormRequest(endpoint, method, formData) {
    return fetch(`https://brain-os-t76v.onrender.com/api/v1${endpoint}`, {
        method,
        body: formData
    });
}

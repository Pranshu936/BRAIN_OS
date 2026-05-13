import { decideSessionType, detectSessionTypeCounts } from "./session_type.js";

const SESSION_SUMMARY_URL = "https://brain-os-t76v.onrender.com/api/v1/session/summary";
const REQUEST_TIMEOUT_MS = 30_000;

async function backendCall(session) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

    try {
        const response = await fetch(SESSION_SUMMARY_URL, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
            },
            body: JSON.stringify({ session }),
            signal: controller.signal,
        });

        const bodyText = await response.text();
        let body = {};
        if (bodyText) {
            try {
                body = JSON.parse(bodyText);
            } catch {
                throw new Error(`Summary backend returned invalid JSON: ${bodyText}`);
            }
        }

        if (!response.ok) {
            const detail = typeof body?.detail === "string" ? `: ${body.detail}` : "";
            throw new Error(`HTTP ${response.status} ${response.statusText}${detail}`);
        }

        return body;
    } catch (error) {
        if (error?.name === "AbortError") {
            throw new Error("Summary backend request timed out");
        }
        throw error;
    } finally {
        clearTimeout(timeout);
    }
}

export async function summarizeSession(session = []) {
    const counts = detectSessionTypeCounts(session);
    const llmResponse = await backendCall(session);

    return {
        ...llmResponse,
        sessionType: decideSessionType(counts),
    };
}

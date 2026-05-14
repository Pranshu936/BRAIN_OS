import { decideSessionType, detectSessionTypeCounts } from "./session_type.js";
import { backendRequest } from "../../lib/BackendRequest.js";

const REQUEST_TIMEOUT_MS = 30_000;

async function backendCall(session) {
    const timeoutPromise = new Promise((_, reject) =>
        setTimeout(() => reject(new Error("Summary backend request timed out")), REQUEST_TIMEOUT_MS)
    );

    try {
        const fetchPromise = backendRequest("/session/summary", "POST", { session });
        const response = await Promise.race([fetchPromise, timeoutPromise]);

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
        throw error;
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

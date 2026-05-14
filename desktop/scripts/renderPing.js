import { backendRequest } from "../lib/BackendRequest.js";

// The endpoint used for a lightweight backend ping (keeps Render awake)
const RENDER_ENDPOINT = "/docs"; // BackendRequest prefixes /api/v1

const PING_INTERVAL_MS = 10 * 60 * 1000; // Ping every 10 minutes (Render spins down after 15 mins of inactivity)

export function startRenderPing() {
  console.log(`[Render Ping] starting keep-alive for ${RENDER_ENDPOINT} every ${PING_INTERVAL_MS / 1000 / 60} minutes`);

  const ping = async () => {
    try {
      const res = await backendRequest(RENDER_ENDPOINT, "GET");
      console.log(`[Render Ping] backend keep-alive pinged: ${res.status}`);
    } catch (err) {
      console.error(`[Render Ping] keep-alive failed:`, err?.message ?? err);
    }
  };

  // Ping immediately on start, then periodically
  ping();
  const intervalId = setInterval(ping, PING_INTERVAL_MS);

  return {
    stop: () => {
      clearInterval(intervalId);
      console.log("[Render Ping] stopped");
    }
  };
}

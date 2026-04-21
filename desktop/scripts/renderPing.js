import http from "http";
import https from "https";

// The URL of your Render backend
const RENDER_URL = "https://brain-os-t76v.onrender.com/docs"; // Using /docs as a lightweight endpoint to safely ping

const PING_INTERVAL_MS = 10 * 60 * 1000; // Ping every 10 minutes (Render spins down after 15 mins of inactivity)

export function startRenderPing() {
  console.log(`[Render Ping] starting keep-alive for ${RENDER_URL} every ${PING_INTERVAL_MS / 1000 / 60} minutes`);
  
  const ping = () => {
    // Determine whether to use http or https based on the URL protocol
    const client = RENDER_URL.startsWith("https") ? https : http;
    
    client.get(RENDER_URL, (res) => {
      console.log(`[Render Ping] backend keep-alive pinged: ${res.statusCode}`);
    }).on("error", (err) => {
      console.error(`[Render Ping] keep-alive failed:`, err.message);
    });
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

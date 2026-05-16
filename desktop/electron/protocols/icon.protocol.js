import { protocol } from "electron";
import fs from "fs/promises";
import mime from "mime-types";

export function registerIconProtocol() {
    protocol.handle("brainos-icon", async (request) => {
        try {
            const filePath = decodeURIComponent(
                request.url.replace("brainos-icon://", "")
            );

            const data = await fs.readFile(filePath);

            return new Response(data, {
                headers: {
                    "Content-Type":
                        mime.lookup(filePath) || "image/png",
                },
            });
        } catch (err) {
            console.error("[Icon Protocol]", err);

            return new Response("Not found", {
                status: 404,
            });
        }
    });
}
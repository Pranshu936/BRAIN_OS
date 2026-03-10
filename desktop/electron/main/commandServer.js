import net from "net";

export function startCommandServer(onCommand) {
    const server = net.createServer((socket) => {
        socket.on("data", (data) => {
            try {
                const event = JSON.parse(data.toString());

                console.log("Command received:", event);

                if (onCommand) onCommand(event);

            } catch (err) {
                console.error("Invalid command event", err);
            }
        });

        socket.on("error", (err) => {
            console.error("Socket error:", err);
        })
    });

    server.listen(4545, "127.0.0.1", () => {
        console.log("BrainOS command listener running on port 4545");
    });
}
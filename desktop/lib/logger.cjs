const net = require("net");

const command = process.argv[2] || "";
const exitCode = process.argv[3] || "";
const cwd = process.argv[4] || "";

const payload = {
  command,
  exitCode,
  cwd,
  timestamp: Date.now()
};

const client = new net.Socket();

client.connect(4545, "localhost", () => {
  client.write(JSON.stringify(payload));
  client.end();
});

client.on("error", () => {
  // silently ignore if BrainOS isn't running
});
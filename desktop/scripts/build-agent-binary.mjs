import { build } from "esbuild";
import { mkdirSync, existsSync, rmSync } from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { execFileSync } from "child_process";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, "..");
const daemonDir = path.resolve(rootDir, "electron", "daemon");
const buildDir = path.resolve(rootDir, ".build", "agent");
const entryFile = path.resolve(daemonDir, "agent.js");
const bundleFile = path.resolve(buildDir, "agent.bundle.cjs");
const binDir = path.resolve(daemonDir, "bin");
const exeExt = process.platform === "win32" ? ".exe" : "";
const outputFile = path.resolve(binDir, `brainos-agent${exeExt}`);

if (existsSync(buildDir)) rmSync(buildDir, { recursive: true, force: true });
mkdirSync(buildDir, { recursive: true });
mkdirSync(binDir, { recursive: true });

await build({
  entryPoints: [entryFile],
  outfile: bundleFile,
  bundle: true,
  minify: true,
  treeShaking: true,
  external: ["keytar"],
  platform: "node",
  format: "cjs",
  target: "node18",
  sourcemap: false,
  legalComments: "none",
});

const arch = process.arch === "x64" ? "x64" : process.arch;
const target = `node18-${process.platform}-${arch}`;
const pkgCli = path.resolve(rootDir, "node_modules", "pkg", "lib-es5", "bin.js");

execFileSync(process.execPath, [pkgCli, bundleFile, "--targets", target, "--compress", "GZip", "--output", outputFile], {
  cwd: rootDir,
  stdio: "inherit",
});

console.log(`[BrainOS] Agent binary generated at ${outputFile}`);

import { existsSync, mkdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { configureToolEnvironment } from "./tool-environment.mjs";

export const projectRoot = fileURLToPath(new URL("../", import.meta.url));
configureToolEnvironment(projectRoot);

process.chdir(projectRoot);
// Wrangler resolves secrets relative to the generated config in dist/server.
// Use the same private file as Vite without copying keys into the build.
const localSecrets = path.join(projectRoot, ".dev.vars");
if (process.argv[2] === "dev" && process.argv.includes("--local") &&
    !process.argv.some(arg => arg.startsWith("--env-file")) && existsSync(localSecrets)) {
  process.argv.push("--env-file", localSecrets);
}
for (const directory of [
  path.dirname(process.env.WRANGLER_LOG_PATH),
  process.env.WRANGLER_REGISTRY_PATH,
  process.env.MINIFLARE_REGISTRY_PATH,
]) {
  mkdirSync(directory, { recursive: true });
}

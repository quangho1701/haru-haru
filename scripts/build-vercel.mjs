import { build } from "vite"
import { build as bundle } from "esbuild"
import { mkdir, writeFile } from "node:fs/promises"
import { join, resolve } from "node:path"
import { fileURLToPath } from "node:url"

// The public app on Vercel uses the existing device-local progress namespace.
// Its only server endpoint is an independent Node function for speaking.
const root = fileURLToPath(new URL("../", import.meta.url))
const entry = join(root, "deploy/vercel")
const output = resolve(process.argv[2] || root, ".vercel/output")
const fn = join(output, "functions/api/speech.func")
const json = (path, data) => writeFile(path, JSON.stringify(data, null, 2))
await build({
  root: entry,
  configFile: false,
  envDir: false,
  publicDir: join(root, "public"),
  resolve: { alias: { "@": root.replaceAll("\\", "/").replace(/\/$/, "") } },
  css: { postcss: { plugins: [] } },
  oxc: { jsx: { runtime: "automatic" } },
  build: {
    outDir: join(output, "static"),
    emptyOutDir: true,
    sourcemap: false,
  },
})

await mkdir(fn, { recursive: true })
await bundle({
  entryPoints: [join(entry, "speech.ts")],
  bundle: true,
  platform: "node",
  target: "node24",
  format: "cjs",
  outfile: join(fn, "index.cjs"),
  footer: { js: "module.exports = module.exports.default" },
})
await json(join(fn, ".vc-config.json"), {
  runtime: "nodejs24.x",
  handler: "index.cjs",
  launcherType: "Nodejs",
  shouldAddHelpers: false,
  maxDuration: 30,
})
await json(join(output, "config.json"), {
  version: 3,
  routes: [
    {
      src: "/(.*)",
      headers: {
        "Referrer-Policy": "no-referrer",
        "X-Content-Type-Options": "nosniff",
        "Permissions-Policy": "microphone=(self), camera=(), geolocation=()",
        "Content-Security-Policy":
          "frame-ancestors 'none'; base-uri 'self'; object-src 'none'; script-src 'self'",
      },
      continue: true,
    },
    { handle: "filesystem" },
  ],
})

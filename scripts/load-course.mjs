import { readFileSync } from "node:fs"
import assert from "node:assert/strict"
import { createRequire } from "node:module"
import { fileURLToPath } from "node:url"
import { dirname, join } from "node:path"
import ts from "typescript"

// Compile just the local course modules in memory for Node without writing generated files.
export const root = join(dirname(fileURLToPath(import.meta.url)), "..")
const data = join(root, "course")
const json = createRequire(join(data, "model.ts"))
const modules = new Map()
export function course(name) {
  if (name === "ts-fsrs/models/fsrs-7") return json(name)
  if (name.endsWith(".json")) return json(name)
  if (modules.has(name)) return modules.get(name)
  assert.match(
    name,
    /^\.\/(?:model|dialogue|state|hangul|review|deck|pitch|speech|greeting-lines|greetings)$/,
  )
  const source = readFileSync(join(data, name + ".ts"), "utf8")
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: {
      target: ts.ScriptTarget.ES2022,
      module: ts.ModuleKind.CommonJS,
      esModuleInterop: true,
    },
  })
  const exports = {}
  Function("exports", "require", outputText)(exports, course)
  modules.set(name, exports)
  return exports
}

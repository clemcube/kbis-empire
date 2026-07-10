// Déclarations minimales des modules Node utilisés par les scripts CLI (simulate, balance-report).
// @types/node n'est pas dans les devDependencies du projet (moteur 100 % navigateur) : ce shim
// couvre UNIQUEMENT les surfaces consommées par scripts/*.ts, référencé via triple-slash pour
// que `tsc --noEmit` reste vert quand les tests importent scripts/simulate.ts.

declare module 'node:fs' {
  export function mkdirSync(path: string, options?: { recursive?: boolean }): void
  export function writeFileSync(path: string, data: string): void
  export function readdirSync(path: string): string[]
  export function readFileSync(path: string, encoding: 'utf-8'): string
  export function existsSync(path: string): boolean
  export function statSync(path: string): { isDirectory(): boolean }
}

declare module 'node:path' {
  export function join(...segments: string[]): string
}

declare module 'node:process' {
  const process: {
    argv: string[]
    cwd(): string
    exitCode: number | undefined
  }
  export default process
}

declare module 'node:url' {
  export function pathToFileURL(path: string): { href: string }
  export function fileURLToPath(url: string | URL): string
}

declare module 'node:perf_hooks' {
  export const performance: { now(): number }
}

import { build } from 'esbuild'
import { rm } from 'node:fs/promises'
import { spawnSync } from 'node:child_process'
const out = 'integration.test-build.mjs'
try {
  await build({
    entryPoints: ['tests/integration.ts'],
    outfile: out,
    platform: 'node',
    format: 'esm',
    bundle: true,
    packages: 'external',
  })
  const run = spawnSync(process.execPath, ['--test', out], { stdio: 'inherit' })
  process.exitCode = run.status ?? 1
} finally {
  await rm(out, { force: true })
}

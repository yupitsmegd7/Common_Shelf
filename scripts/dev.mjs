import { spawn } from 'node:child_process'
import { createRequire } from 'node:module'
const require = createRequire(import.meta.url)
const args = process.argv
  .slice(2)
  .filter((v) => v !== '--strictPort')
  .map((v) => (v === '--host' ? '--hostname' : v))
const next = spawn(process.execPath, [require.resolve('next/dist/bin/next'), 'dev', '--webpack', ...args], {
  stdio: 'inherit',
})
next.on('exit', (code) => process.exit(code || 0))
for (const signal of ['SIGTERM', 'SIGINT']) process.on(signal, () => next.kill(signal))

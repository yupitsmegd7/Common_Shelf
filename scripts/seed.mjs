import { build } from 'esbuild'
import { rm } from 'node:fs/promises'
if (
  process.env.VERCEL ||
  process.env.NODE_ENV === 'production' ||
  process.env.COMMONSHELF_MODE === 'supabase'
)
  throw Error('Local walkthrough only.')
const outfile = './seed.test-build.mjs'
await build({ entryPoints: ['server/local.ts'], bundle: true, platform: 'node', format: 'esm', outfile })
const { localRepo } = await import('../seed.test-build.mjs')
localRepo('.commonshelf', true)
await rm(outfile)
console.log('Fictional library reset, including demo sessions and files.')

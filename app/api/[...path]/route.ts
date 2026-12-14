import { handle } from '@/server/http'
import { localRepo } from '@/server/local'
import type { Repository } from '@/server/model'
import { supabaseRepo } from '@/server/supabase'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
let repo: Repository | undefined
async function route(req: Request) {
  const demo =
    !process.env.VERCEL &&
    process.env.NODE_ENV !== 'production' &&
    process.env.COMMONSHELF_MODE !== 'supabase'
  if (
    !demo &&
    (!process.env.SUPABASE_SERVICE_ROLE_KEY ||
      !process.env.NEXT_PUBLIC_SUPABASE_URL ||
      !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY)
  ) {
    return Response.json(
      { error: 'Connect Supabase to enable the live site. For the fictional walkthrough run npm run dev.' },
      { status: 503 },
    )
  }
  repo ??= demo ? localRepo() : supabaseRepo()
  return handle(req, repo)
}
export { route as GET, route as POST }

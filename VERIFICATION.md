# Verification notes

The checks below use fictional accounts. No live user content or credentials are included.

## Automated

- `npm run typecheck` passed with strict TypeScript.
- `npm run build` passed for the Next.js production bundle.
- `npm test` passed all 24 tests. The HTTP tests invoke the application’s request handler against an isolated temporary SQLite database with separate session cookies for InkFox, PaperMoon, NightOwl and other roles. PostgreSQL checks use PGlite. The second migration is checked against locally constructed tables and roles matching the service interfaces it needs.

| Scenario | Result |
| --- | --- |
| Reader preferences | Invalid values rejected, settings survive a new session, and a stale tab cannot apply an edit to the next reader |
| Information visibility | Hidden bio and language values remain editable but are absent from other readers’ cards and requests |
| Inbox previews | Turning previews off removes message text from the inbox response while the authorized thread remains accessible |
| Local code flow | Real email domains rejected, one-time code replay rejected, session revoked on sign-out, and the same fictional address restores the profile |
| Verified-user adapter | Mocked identity accepted, invalid token denied, demo switching unavailable and settings retained |
| Fixed score and hidden category | 47.5/65 with both dimensions and 0.5 after hiding the book |
| Shared genre or themes with different books | Only genuine common selections appear |
| Hidden last common selection | Suggestion disappears and a pending request on a hidden topic is invalidated |
| Parallel opposite invitations and retried acceptance | One request and one active conversation |
| Sender, outsider or pending user tries a restricted operation | Acceptance, text, uploads or subscription refused as appropriate |
| Expired, withdrawn, declined and ignored requests | Stale acceptance refused |
| Third reader or moderator opens a chat or copied file URL | Denied, with no grant in their state |
| Name shared then revoked | Only the pair see it during the grant and the public alias is unchanged |
| Block with two authenticated sessions | New signals, sends, grants and downloads denied. Unblocking leaves a closed thread |
| Read-only history | A fresh accepted request creates a separate conversation |
| Private pitch, membership approval, follow, Q&A and expression of interest | Visibility enforced, with no automatic chat |
| Content reporting and verification | Evidence limited to authorized reviewers and decisions recorded |
| File limits, PNG metadata and multipart delivery | Wrong type and excessive size refused, location metadata removed and parts joined |
| Onboarding and manual catalogue | Private defaults, ISBN search and canonical work grouping checked |
| Rate limit and contact choices | Repeated requests and disallowed purposes refused |
| PostgreSQL constraints and access | Service RPC access, revision conflicts, foreign keys, unique pairs, live-signal RLS and private bucket protection checked |

## Interactive checks

In a Chromium preview, checked the home screen at CSS widths of 360, 768 and 1440 pixels, the reading theme switch, invitation preview, pending state, receipt, acceptance and optional prompt. Sent a tagged spoiler and confirmed it was hidden in the inbox and at phone width until deliberately revealed. Created a new alias, chose interests, reviewed its preview and saved it. Published a fictional pitch locally, followed the sample author, joined a circle and opened the Q&A composer.

Checked the sign-in form, profile preview, hiding the bio and languages, saving and reloading information, switching readers, signing out, guest settings, switching to Night, increasing text size and restoring software defaults in the local browser. Inspected Settings at desktop, tablet and phone widths.

The private hosted edition has a separate storage adapter. Using a local simulation of its database, object storage and trusted site identity, verified personal sign-in with two distinct identities, separation from the demo data and sign-out. In a browser with a fictional identity, created a reader, paused and re-enabled discovery through the profile preview, signed out and reopened the same alias and theme. No real ChatGPT account was used to test this flow.

## Remaining live checks

A real Supabase project and Vercel environment were not connected. Real email delivery, live Storage, live Realtime authorization and performance, deployed file streaming, external catalogue availability and live account deletion require an owner-configured environment. The checks here are functional coverage for a pilot release. They do not replace a security audit or a multi-user load test.


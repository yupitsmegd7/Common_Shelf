# CommonShelf

A reader community for finding a shared book, asking to talk, and staying under an alias. Built with Next.js App Router, TypeScript, React, Tailwind CSS and Supabase. The standalone source in this directory is the version to develop locally or deploy to Vercel.

## Run the fictional community

Use Node.js 24 and npm. Run these commands from the folder containing package.json. No keys or external book service are needed.

```sh
npm ci
npm run dev
```

Open [localhost:3000](http://localhost:3000). The first visit opens as **InkFox**. Open the avatar at the foot of the sidebar or in the mobile header and choose **Switch account** to try another reader or explore as a guest. Leave the example environment file in place without copying it for this mode.

All demo profiles are fictional, and anyone able to access this mode can choose the seeded accounts, including the moderator. Use invented details and harmless sample files only. The local database is created automatically in `.commonshelf/readers.sqlite`. Stop the app and run `npm run seed` to **replace that local demo database and its uploads** with the original seed, then relaunch. If an old cookie no longer matches a session, choose InkFox again. No real Supabase accounts are seeded.

## Sign in and customize CommonShelf

Choose **Sign in** in the sidebar or the phone header. The standalone project supports two environments.

- **Local walkthrough.** Enter a fictional address such as `reader@example.test`. Choose **Get test code**, enter the code displayed in the form, then choose **Verify and sign in**. The code expires after ten minutes and works once. Requesting another code invalidates the previous one. Using the same address reopens the same local profile. This test flow sends no email and provides no proof of ownership. Anyone with the sample address can use it. Keep personal information out of this mode.
- **Supabase.** In a configured deployment, enter a real email address and use the verification link or code from your inbox. Under **Account**, use **Change email** and complete the confirmation steps sent by Supabase. **Switch account** ends the current session on this device and opens the sign-in form. Live mode does not expose the demo or local test code option.

On a first visit, review your alias and portrait, choose your interests and check the reader preview. You can leave discovery off. The login address stays out of the public profile.

Open **Settings** in the sidebar or tap the sliders icon at the top of the phone screen.

| Section | What you control |
| --- | --- |
| Software | Choose Paper, Night or System, change text size, reduce motion, hide request badges and message previews, or use Enter for new lines. Software changes save automatically to the current reader. Guest choices stay in this browser. Restore defaults resets only these settings. |
| Account | Switch accounts, sign out, manage invitation types and author settings, or pause discovery. Enabling discovery shows a preview first. Deletion requires typing DELETE and is unavailable for the seeded readers. |
| Information | Choose a portrait and alias, edit the bio and conversation languages, and set reading interests and spoiler preferences. Check **What another reader can see**, then choose **Save information**. Hidden values remain editable by their owner. |
| Privacy | Review sharing and retention, unblock readers, and manage muted accounts. |

The separate private ChatGPT-hosted edition uses its existing site identity for **Continue with ChatGPT**. Personal profiles are stored in a different community from the sample readers. Signing out of CommonShelf returns to guest mode. The link in **Account** signs out of ChatGPT for that site. The downloadable Next.js project uses the email options described above.

## A two-browser demo

1. In a normal browser, choose **InkFox**. In a separate browser profile or private window, open the same URL and choose **PaperMoon**. Two ordinary tabs in one profile share a cookie.
2. As InkFox, choose **Invite** on PaperMoon. Keep *The Murder of Roger Ackroyd* and **Spoiler-free discussion**. Inspect the preview and send the request. The request is pending, with no chat composer.
3. As PaperMoon, open **Inbox → Requests** and accept. In the first browser, open **Inbox → Conversations** and select PaperMoon. Set reading progress to chapters 8 and 12. Both readers should see the earlier limit. Send a tagged message and reveal it on the receiving side.
4. Use **Share material** to send the included `examples/reading-guide.txt`. Download it as the other reader. Use **Share about me** to preview and share a fictional first name. Revoke it and verify the alias remains.
5. For the third-reader check, open a different browser profile as NightOwl. The same chat address must be unavailable. Return to the two original sessions and block one reader using the three-dot menu. Direct downloads and new messages are denied. The display refreshes on the next sync. Unblocking under **My shelf → Privacy** leaves the previous chat closed.
6. In **Circles**, join The Enchanted Shelf to ask or upvote a question. Under **Authors & Q&A**, follow Mira Vale. Switch to MossType to answer a question or close submissions. Her private requests start disabled.
7. In **Ideas**, express interest in *Bengali stories in translation*. Switch to QuietQuill, the creator, and open that pitch. An invitation still needs acceptance. Create a pitch using **Pitch an idea**. Choose a joined circle in Audience to restrict it to members.

The code for the fictional approval-only circle is `atelier`. QuietQuill can review membership requests there. **My shelf → Review** shows reported evidence and, for the platform moderator, author verification submissions.

## Live Supabase and Vercel setup

A new production deployment starts with an empty community. It needs project credentials, an email delivery configuration and a database. Production and Vercel builds refuse the demo sign-in route. No credentials are included.

1. Create or choose a **dedicated Supabase project** with Auth, PostgreSQL, Storage and Realtime. In its SQL editor apply `supabase/migrations/001_core.sql` then `supabase/migrations/002_storage.sql` once, in order. The first creates the private application schema and service-only transaction functions. The second configures the private bucket and Realtime access. Keep the `commonshelf` schema outside the exposed API schemas.
2. Enable verified email sign-in. Set your site URL and allow the exact deployed origin as a redirect destination. For development using live accounts, also allow `http://localhost:3000`. Use the email template with a confirmation link, or include `{{ .Token }}` in the sign-in template for code entry. Configure an email sender for the recipients you intend to invite. Confirm that unauthenticated access to private Realtime channels is disabled.
3. For local live-mode development copy `.env.example` to `.env.local` and replace the placeholder values. Use the same settings in the Vercel project environment. Keep secret keys out of browser code, version control and screenshots.

| Name | Value |
| --- | --- |
| `COMMONSHELF_MODE` | `supabase` when using live accounts in development |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Client publishable key or legacy anon key |
| `SUPABASE_SERVICE_ROLE_KEY` | Server-only secret key with permission to call the service-role RPCs, manage private files and delete Auth accounts |

4. Run `npm run build` and `npm start` to exercise the configured production build. For Vercel, import the source with the Next.js preset, Node 24, `npm ci` and `npm run build`. Set the root to the directory containing package.json. Keep the Node server runtime. The build can compile without keys, but its live API deliberately returns a configuration error until all keys are present.
5. After a trusted moderator signs in once and the app creates their account, the project owner can promote that exact Auth user ID via the SQL editor.

```sql
update commonshelf.accounts
set data = jsonb_set(data, '{role}', '"moderator"'::jsonb)
where id = 'REPLACE_WITH_THE_APPROVED_AUTH_USER_UUID';
```

6. Before opening a live community, repeat the three-reader check with three verified test addresses. Have two choose one shared book or genre. Use a separate browser profile for each. Check email delivery, private signals, a file larger than 4 MB, revocation, and deletion against the deployed services. Verify that direct anonymous and authenticated bucket reads fail. Test the Open Library catalogue in your environment. Configure housekeeping for any interrupted object uploads and a retention period for inactive records that fits your community.

## How it works

- **Discovery.** Matching uses the intersection divided by the union of visible selections in each category. Genre, work, theme, author and intent carry weights of 35, 30, 15, 10 and 10. Missing categories drop out of the denominator. At least one shared literary selection is mandatory. Ties rotate daily. A chosen title ranks direct matches ahead of a separate related-genre option. Scores stay on the server.
- **Consent.** Requests reference a shared selection, an eligible community, a pitch or an author. Senders choose a preset purpose. A seven-day deadline, per-pair checks, retries keyed by request ID and unique database indexes protect the transition. Only the recipient can accept. Ending a chat makes its history read-only. A block also denies access to that history until unblocked.
- **Selective disclosure.** A field grant names a conversation, sender, recipient and field. Values only appear when the matching active conversation is fetched. Revoking a grant, closing a chat or blocking cuts off future reads. A reader can keep copies of anything already seen.
- **Files.** The server checks content signatures, size and UTF-8 text, drops common image metadata and uses random object names. Uploads are split into 3 MB parts up to a 10 MB total. Every part, send and download rechecks active membership. Downloads use neutral filenames and no-store headers. Treat documents as untrusted. Signature checks do not scan PDFs for malware or remove author information inside documents.
- **Live updates.** A private Realtime channel subscribes to an RLS-filtered opaque change signal. The app refetches the protected thread on each signal. Polling also handles disconnection and revocation, even if a revoked viewer no longer receives signals. The local and private walkthroughs use polling.
- **Community.** Circle content and circle-only pitches inherit audience checks. Interest lists are visible to the pitch creator and the responding reader. Joining, following and voting never create chat access. A moderator sees the submitted evidence for review. A file report includes the file metadata and description, without a general right to download the file.
- **Limits.** This is a small-community implementation. The server takes a consistent database snapshot and commits changed rows using a revision check. It reads the full application state on each refresh and keeps the full conversation history in memory. For large deployments use viewer-scoped database queries, pagination and per-pair transaction locks. Attachments are stored separately. Messages are readable by the application server. There is no end-to-end encryption. Unsent text remains in the open form during a network interruption. Closing the tab discards it.
- **Deletion.** Account deletion removes the app’s sign-in access, private shelf, grants and upload references, anonymizes the profile, and requests deletion from Supabase Auth. Previously shared text, declined or expired requests and reported evidence may remain. Old demo sessions and incomplete uploads are pruned on subsequent writes. Deletion or storage failures require owner follow-up.

## Code and checks

```sh
npm run typecheck
npm test
npm run build
```

The test command runs local SQLite-backed HTTP handler tests with separate session cookies and embedded PostgreSQL tests with simulated Supabase roles, Auth, Storage and Realtime tables. It does not contact a live provider. See [verification notes](VERIFICATION.md).

| Location | Purpose |
| --- | --- |
| `app/page.tsx` and `components/` | Browser navigation, discovery, onboarding, community and private chat |
| `lib/books.ts` and `app/globals.css` | Working name, fixture catalogue, palette, type and texture |
| `public/art/` | Original woodland illustration, avatars, jackets and circle scenes |
| `components/settings.tsx` and `lib/preferences.ts` | Account access, software settings, profile information and supported values |
| `server/local-signin.ts` | Local demo only, for simulated verification with fictional addresses |
| `lib/matching.ts` | Weighted matching calculation |
| `app/api/[...path]/route.ts` and `server/http.ts` | API mode, session validation, protected reads, mutations and upload handling |
| `server/view.ts`, `server/actions.ts`, `server/community.ts` | Visibility rules, consent transitions and moderation |
| `server/local.ts`, `server/seed.ts`, `server/supabase.ts` | Development storage, fixtures and production adapter |
| `server/catalogue.ts` | Open Library and local provider with caching, backoff and manual fallback |
| `supabase/migrations/` | Ordered database, storage and live-channel SQL |
| `tests/integration.ts` | Reproducible tests |

The design combines the supplied portfolio’s serif contrast, print texture and monospaced labels with the blog’s illustration-led previews and editorial grid. The fonts are self-hosted through Fontsource. No BaseHub or analytics credentials are required. To rebrand, edit `brand` in `lib/books.ts` and the CSS variables under `:root` and `.night`.


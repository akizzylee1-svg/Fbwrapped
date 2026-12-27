# Facebook Wrapped 2026

A single-file, privacy-first Facebook Wrapped generator. Users drop in their
official Facebook data export (the `.zip` exactly as Facebook gives it, an
unzipped folder, or loose JSON files) and get a personalised, animated yearly
recap with downloadable/shareable slides. **All processing happens locally in
the browser. The page makes no network requests at all.**

## Run / deploy

`index.html` is the whole product — no build step, no dependencies.

- Locally: open `index.html` in any modern browser.
- Public: drop it on any static host (Vercel, Netlify, GitHub Pages, Cloudflare
  Pages). HTTPS is recommended so the Web Share API works on mobile.

## How users get their data

In-app instructions are included ("How do I get my Facebook export?"). Short
version: Facebook → Accounts Centre → Your information and permissions →
Download your information → **Format: JSON**, include Posts, Comments and
reactions, Messages, Friends and followers, Profile information.

## What it computes (only from the export — nothing fabricated)

- Posts, comments, reactions given, messages sent/received, new friends,
  photos/videos shared, calls
- Activity by month (chart), busiest month/day/hour/weekday, longest streak,
  active days
- Most interacted-with people (messages exchanged; group chats only credit
  the sender), longest conversation, most-reacted message (count + date only)
- Most-used words and signature phrases — from the user's **own** writing only
- Reaction breakdown, average post length, longest post
- Rule-based personality traits, each shown with its evidence stat
- A summary card

Slides are generated **only** for data actually present in the export. A
coverage report shows what was found, what was missing, and what was skipped
(corrupt files, HTML files, oversized files, media). Facebook exports do not
contain like counts on your own posts, so "most liked post" appears only if an
export happens to include reaction counts — otherwise it is omitted, not
invented. Private message contents never appear on slides or downloads; post
excerpts are opt-in (off by default).

Both export layouts are supported (old `posts/`, `messages/inbox/…` and new
`your_facebook_activity/…`), plus structure-based detection for renamed files,
multi-part zips, ZIP64, duplicate-file de-duplication, and repair of the
mojibake ("cafÃ©") Facebook puts in names. Years are detected from the data;
2026 is preselected when present.

## Downloads & sharing

Slides render from one shared model to both the on-screen story and a fixed
**1080×1920** canvas, so exports never depend on viewport size and text is
wrapped/shrunk to fit — no cut-off elements.

- Current slide PNG (Save button in the story)
- All slides as a ZIP of PNGs
- Full Wrapped as PDF (one slide per page)
- Summary card PNG (1080×1350)
- Native share sheet (Web Share API) with download + press-and-hold fallback
  for iOS/in-app browsers
- Copyable caption

ZIP reading/writing and PDF generation are implemented in-file — no libraries.

## Privacy

- No network requests: no CDNs, fonts, analytics or APIs. A
  Content-Security-Policy (`connect-src 'none'`) enforces this.
- No Facebook login or credentials, ever.
- Automatic stats live in memory only and vanish on reload.
- Optional bonus picks and a user-uploaded song (which overrides the
  built-in soundtrack) are stored in the browser (localStorage/IndexedDB)
  until "Delete everything" is pressed.
- Built-in soundtrack: “CHAOS” (owner-supplied, rights confirmed by the
  project owner), a 90-second loop edit embedded in the page as base64 and
  decoded to a Blob on first play — still zero network requests.
- Media files inside the export zip are never even decompressed.

## Preserved from the original project

The 32 bonus-pick categories (#1s and Top 5s), paste-to-fill parser, sample
picks, background-song upload, animated story viewer with autoplay/progress,
and the dark/vibrant visual identity. Saved picks from the old version
(`fb_wrapped_2026_v2`) migrate automatically. A few category labels were
softened for public release ("Top 5 scammers" → "Top 5 sharp guys
(allegedly)", etc.).

## Audit findings in the original (fixed)

1. **Upload was JSON-files-only** — no ZIP or folder support, so users had to
   unzip and hunt for files. Now: zip(s), folder, drag-and-drop, loose files.
2. **Only profile + messages were analysed** — no posts, comments, reactions
   or friends, and no year filtering (all-time counts labelled "2026").
3. **"Most used word" counted everyone's messages**, not the user's. Now
   own-writing only.
4. **Fabricated defaults** — empty slides showed placeholder answers
   ("Steeze", "@BestAccount") and always rendered 34 slides. Now slides exist
   only when data supports them.
5. **2.85 MB embedded audio file** made the page ~2.9 MB (plus Tailwind,
   html2canvas, Tone.js and Google Fonts from CDNs — a privacy and reliability
   problem for a tool handling private exports). The app itself is 119 KB
   with zero requests; the only embedded media is the owner's own
   soundtrack (see Privacy). Users can still override it with their song.
6. **Downloads screenshotted the live DOM** (html2canvas), so size/cropping
   depended on the device. Now deterministic 1080×1920 canvas rendering,
   plus ZIP-of-PNGs and PDF export.
7. **Reset didn't delete everything** — the saved song survived. Delete now
   clears stats, picks, song and storage.
8. All parsed files were retained in memory; large exports could crash mobile
   browsers. Now entries are extracted/parsed one at a time, media skipped,
   with progress + cancel.

## Known limitations

- **HTML-format exports can't be analysed** — the app detects them and tells
  the user to re-download as JSON.
- Very old browsers without `DecompressionStream` (pre-2023) can't unzip in
  page; they're told to unzip first and choose the folder.
- A single JSON file over 150 MB is skipped (with a clear report) to protect
  device memory. Facebook chunks message files far below this.
- If the profile file is missing, the owner is inferred as the most frequent
  message sender and the report says so; month/hour charts then exclude sent
  messages.
- "Most interacted with" is message-based because exports don't include
  per-person comment/reaction totals on your content.
- Timestamps are bucketed in the viewer's timezone.

## Tests

```bash
node tests/test_core.mjs
```

26 checks over a synthetic export: mojibake repair, year filtering,
de-duplication, own-vs-other attribution, group-chat counting, slide
generation without private content or fabricated stats, ZIP write/read,
deflated Facebook-style zip extraction, PDF structure, text wrapping.

`tests/sample-facebook-export.zip` is a ready-made fake export (including a
corrupt JSON and a photo, to see the skip report) — drop it into the app to
test the full upload → story → download flow end to end.

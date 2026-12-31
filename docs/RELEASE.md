# QuickExpenses — Google Play release guide

Android only. iOS is not being released.

> Play policies change. Everything below reflects the process as of writing —
> if Play Console tells you something different, believe Play Console.

---

## ⚠️ Read this first: the 14-day / 12-tester rule

If your Play Developer account is registered as **Personal / individual** and
was created **after 13 November 2023**, Google will not let you publish to
production until you have run a **closed test with at least 12 testers who
stayed opted-in continuously for 14 days**.

This is the single biggest surprise in the process. It means **your realistic
timeline is ~2–3 weeks minimum**, not one afternoon.

- **Organisation/company accounts are exempt** — they can go straight to production.
- Check which you have: Play Console → **Settings → Developer account → Account details → Account type**.
- The 12 testers must be real Google accounts that *accept* the tester invite
  and keep the app installed. Recruit them before you start the clock.
- The 14 days must be *continuous*. If testers drop below 12, the counter resets.

If you're Personal, start the closed test **first** — everything else (listing,
screenshots, policy) can be finished while the clock runs.

---

## Step 0 — Privacy policy (no website needed)

**A website is not mandatory.** No domain, no company site.

**A publicly reachable privacy-policy URL IS mandatory** — Play requires one for
any app requesting sensitive permissions, and yours requests Camera, Photos and
Notifications. (Biometric app lock uses `USE_BIOMETRIC`, a normal/non-sensitive
Android permission — it doesn't change this requirement, it was already true.)
It must be a live public page (not a Google Doc behind sign-in, not a PDF).

### The policy is written and filled in

[`docs/index.html`](./index.html) (Privacy Policy) and [`docs/terms.html`](./terms.html)
(Terms of Use) are complete and ready to publish. GitHub Pages serves both from
the same `/docs` folder:

- `https://tecovision.github.io/Quick-expenses-mobile-app/` — privacy policy
- `https://tecovision.github.io/Quick-expenses-mobile-app/terms.html` — terms

Details:

- Publisher: **Mohammad Mustaqeem**
- Contact: **tecovision.com@gmail.com**
- States that **no data is collected** — accurate, because the app is offline
  and no crash-reporting DSN is configured (see Step 7).

> **Does Play show a privacy/terms popup after install?** No. The privacy-policy
> URL you enter appears only on the store listing and in the Data safety section
> (both seen *before* install). Play does not require, or show, an in-app
> consent popup, and Terms of Use are not required at all for this kind of app.
> The app shows its own brief first-run notice (data-stays-on-device, with links
> to both pages) purely for user trust — it is optional, not a Play requirement.

⚠️ **Check the "Last updated" date** near the top and set it to the date you
actually publish.

### Publish it free with GitHub Pages

1. Push (already done).
2. On GitHub → repo **Settings → Pages → Build and deployment**
   - Source: **Deploy from a branch**
   - Branch: **main**, folder: **/docs** → Save
3. Wait ~1 minute. Your URL will be:

   ```
   https://tecovision.github.io/Quick-expenses-mobile-app/
   ```

4. Open it in a **private/incognito window** to confirm it's publicly reachable,
   then paste that URL into Play Console.

> If the repo is private, Pages needs a paid plan — either make the repo public
> or host the policy elsewhere (Google Sites and Notion public pages are free).

---

## Step 1 — Pre-flight (do before building)

```bash
npm run type-check     # must pass
npm test               # must pass (147 tests)
npx expo-doctor        # must be 21/21
```

Set the version users will see, in `app.json` → `expo.version` (e.g. `1.0.0`).
You do **not** need to touch `versionCode` — `eas.json` has
`autoIncrement: true` and `appVersionSource: "remote"`, so EAS manages build
numbers. Every upload to Play must have a higher versionCode than the last;
EAS handles that for you.

---

## Step 2 — Build the release AAB

Play requires an **Android App Bundle (.aab)**, not the APK you've been
sideloading. The `production` profile is already configured for this.

```bash
npx eas-cli build --profile production --platform android
```

Download the `.aab` from the build page when it finishes.

### About signing — important

EAS generates and stores your **upload key**. Google re-signs with the **app
signing key** it holds (Play App Signing). Consequences:

- **Never lose your EAS account access.** Back up credentials:
  `npx eas-cli credentials` → Android → download/keep a copy somewhere safe.
- If you ever lose the upload key you can ask Google to reset it, but it's
  painful. Don't rely on that.

---

## Step 3 — Create the app in Play Console

<https://play.google.com/console> → **Create app**

- **App name:** QuickExpenses (max 30 chars)
- **Default language:** English
- **App or game:** App
- **Free or paid:** Free
- Accept the declarations.

---

## Step 4 — Closed testing (start the 14-day clock NOW if Personal)

**Testing → Closed testing → Create new release**

1. Upload your `.aab`.
2. Release name: auto-filled from versionCode — fine.
3. Release notes: e.g. `First closed test build.`
4. **Testers** tab → create an email list → add **at least 12** Google accounts
   → save.
5. Copy the **opt-in URL** and send it to your testers. Each must open it,
   accept, and install the app.
6. Roll out the release.

Confirm in the console that 12+ testers show as opted in. **The clock only
counts while ≥12 are opted in.**

Use these two weeks to actually test (see Step 8).

---

## Step 5 — Complete every section under "Policy" and "Grow"

Play blocks release until all of these are green. Go through
**Policy → App content** item by item:

| Section | Your answer |
|---|---|
| **Privacy policy** | Your GitHub Pages URL from Step 0 |
| **Ads** | No, my app does not contain ads |
| **App access** | All functionality available without special access (no login) |
| **Content ratings** | Fill the questionnaire — a utility with no objectionable content; expect **Everyone / PEGI 3** |
| **Target audience** | 18+ (or 13+). **Do not** target children — that triggers Families Policy |
| **News app** | No |
| **COVID-19 contact tracing** | No |
| **Data safety** | See below |
| **Government apps** | No |
| **Financial features** | **None of these** — a personal expense tracker is not a financial service (no banking, lending, investing, or crypto) |
| **Health apps** | No |

### Data safety (the section people get wrong)

Play defines "collection" as **transmitting data off the device**. Your expense
data never leaves the phone, and no crash-reporting DSN is configured, so
nothing is collected.

**Answer "No"** to *"Does your app collect or share any of the required user
data types?"* — then you're done with this section.

That's the correct answer for the current build. Specifically, declare **not
collected**: Location, Personal info, Financial info, Photos and videos, Files
and docs, Contacts, Device IDs, App activity.

> **Why "not collected" despite the Camera/Photos/Notifications permissions?**
> Play's definition is about *transmission*. Requesting a permission is not
> collection; the photos stay in the app's private storage on the device, and
> the daily reminder is a **local** notification scheduled on-device — no push
> token, no server, nothing sent. The **Download** feature writes files into a
> folder the user picks (Android Storage Access Framework) — that is the user
> saving their own data locally, still no transmission. **App Lock** (Face ID /
> fingerprint) is verified entirely by the OS — the app only gets a yes/no
> result and never touches biometric data. The **Currency Converter** never
> calls a rates API — the rate is a static default the user edits by hand. The
> Data Safety answer stays "No".

Your answers must match your privacy policy — they're cross-checked. Both now
say the same thing: nothing is collected.

⚠️ **If you later enable Sentry (Step 7), you must come back and update this
section and the privacy policy** — the answer changes to Yes / Crash logs.

---

## Step 6 — Store listing

**Grow → Store presence → Main store listing**

| Asset | Requirement | Status |
|---|---|---|
| App icon | 512×512 PNG, 32-bit | Export from `assets/icon.png` |
| Feature graphic | **1024×500** PNG/JPG — **required** | ❗ You must create this |
| Phone screenshots | **2–8**, min 320px, 16:9 or 9:16 | ❗ Capture on device |
| Short description | ≤80 chars | Draft below |
| Full description | ≤4000 chars | Draft below |

Take screenshots on your phone (Power + Volume Down) of: the file list, a file
with entries, the note/photo entry, the export dialog, and the Tools hub.

**Short description:**
> Fast, private expense and income tracking. No account, no cloud — your data stays on your phone.

**Full description:**
> QuickExpenses is a straightforward expense and income tracker built for speed and privacy. Create files for trips, projects, or months, and add entries in seconds from a single row — description, amount, an optional note, and a receipt photo. A quick tap marks any entry as money in or money out, so income and expenses live side by side in the same file with a running balance.
>
> Everything stays on your device. There's no account to create, no cloud sync, and no ads. Back up everything into one file whenever you want — save it to Google Drive or anywhere else you trust — and restore it on any device.
>
> • Track both income and expenses in the same file, with a running balance
> • One-file backup and restore — put it anywhere, including Google Drive
> • Share a payment receipt straight into an expense entry (reads the amount automatically)
> • Set a budget per file and see a progress bar as you spend
> • Insights screen compares spending across all your files
> • Quick Add an entry straight from the Home screen
> • Recurring entries for rent, subscriptions, or anything else repeating
> • Dark mode, following your system setting
> • Table view with running totals
> • Attach receipt photos, pinch to zoom — included in the exported PDF
> • Optional notes on any entry
> • Favorite files for quick access
> • Export to PDF
> • Export all files at once as a ZIP
> • Swipe to delete, with undo
> • Recently Deleted keeps files for 30 days
> • Optional daily reminder to log your expenses
> • Built-in tools: currency converter, calculator, to-do list, notepad
> • Optional Face ID / fingerprint app lock
> • 30 currencies
> • Works completely offline

---

## Step 7 — Crash reporting: skip it for v1

**Decision for this release: OFF.** No action needed. This section explains why,
and how to turn it on later if you ever want it.

### What "crash reporting" means

If the app crashes on a stranger's phone, you have no idea it happened. Crash
reporting means the app quietly sends a technical report — the error and the
line of code that failed — to a dashboard you can read.

### You already get the basics for free

**Play Console → Quality → Android vitals** shows crash rate and ANR rate for
every published app, automatically. No code, no third party, no privacy
implications — Google collects it as the platform. **For a v1 launch this is
enough.**

### Why we're skipping Sentry for now

A dedicated service (Sentry) gives richer detail — full stack traces, what the
user did before the crash. But it costs you:

- Another account to manage
- Your privacy policy must declare it
- Data Safety becomes "Yes, we collect crash logs" instead of a clean "No"

For a first launch, the simpler story is worth more than the extra detail.

### Turning it on later (no code changes needed)

The integration is already written and sits inert without a DSN
(`src/services/monitoring.ts`). To activate:

1. Create a free project at <https://sentry.io> → React Native → copy the DSN.
2. ```bash
   npx eas-cli env:create --name EXPO_PUBLIC_SENTRY_DSN \
     --value "https://...@o0.ingest.sentry.io/0" \
     --environment production --environment preview
   ```
3. Rebuild, and verify a test crash lands in the Sentry dashboard.
4. **Then update both** the privacy policy (add back a crash-reporting section)
   **and** the Play Data Safety form (Crash logs / Diagnostics, shared with
   Sentry, optional, encrypted in transit).

Expense data is never attached to reports — `sendDefaultPii` is off and only
non-sensitive context (operation name, counts) is sent. Keep it that way.

---

## Step 8 — Test properly during the 14 days

The suite (`npm test`) covers logic, not screens. Every UI bug so far was found
on a device. Walk these on at least two different phones:

- [ ] **Keyboard**: open a file — the blue input row sits fully above the
      keyboard, nothing cut off
- [ ] **Rapid entry**: add 10 entries in a row — keyboard never closes between them
- [ ] **Note/Photo/Calculator panel**: tap `+` on the input row → opens one
      panel with the note field, an "Attach Photo" pill, and a "Calculator"
      pill (no separate camera or calculator icon on the row anymore — just
      description, amount, +). Type a note, tap **Done** — keyboard dismisses
      **and** the panel closes, even with no note typed (same as tapping the "-")
- [ ] **Photo**: from the panel's "Attach Photo" pill, attach from camera and
      from gallery; deny the permission once and confirm the app explains
      rather than crashes
- [ ] **Inline calculator**: from the `+` panel, tap the "Calculator" pill →
      opens with the current amount (if any) already on the display → compute
      something → **Use This Amount** → the amount field updates and the
      sheet closes. The close (X) button dismisses it without using an amount.
      Also check **Calculator** from the Tools hub still works identically
      (shared keypad component)
- [ ] **Shared-receipt import — image** (the real PhonePe format): from
      PhonePe (or any app), share a payment's receipt image/screenshot to
      QuickExpenses → the app opens straight to Import Receipt with the
      image shown as the draft's photo (tap to view full screen). A brief
      "Reading the receipt…" indicator appears while on-device OCR
      (`expo-mlkit-ocr`, no network call) runs, then amount/description
      pre-fill the same way a text share's would, with the recognized text
      shown for reference. Type (Expense/Income) infers from "paid to"
      vs. "received from" in the recognized text, same as a text share.
      **Start typing in Description/Amount before OCR finishes** → confirm
      it does NOT overwrite what you typed once OCR resolves. **Tap the
      Expense/Income pill before OCR finishes** → confirm OCR fills
      description/amount but leaves your type choice alone. A blurry/dark
      photo OCR can't read anything from → fields just stay blank/editable,
      same as before this feature existed — never blocks Save. **Save**
      adds it, photo included; **Discard** (X) drops it and deletes the
      copied photo. Also check backing out with the hardware back button
      cleans up the photo the same way
- [ ] **Shared-receipt import — text**: share plain text (e.g. to yourself
      via Notes/Messages, formatted like "You paid ₹500 to X") → amount and
      a "Paid to X" / "Received from X" description pre-fill, the full text
      shows as the note. With zero projects, a "name a new project" field
      appears instead of the picker, and Save creates it first. Needs a
      dev-client/EAS build, not plain Expo Go — see Known gaps.
- [ ] **Permanently deny** camera in system settings → confirm the "Open
      Settings" path appears
- [ ] **Reminder**: Settings → toggle Daily reminder on → grant the notification
      permission → set a time a minute or two ahead → lock the phone → the
      notification fires. Toggle off → it stops. Deny the permission → the app
      shows the "Open Settings" prompt, doesn't crash
- [ ] **Reminder survives reboot**: enable it, restart the phone, confirm it
      still fires (the app reschedules on launch)
- [ ] **Serial numbers**: add several entries — S.No reads 1,2,3… top to bottom,
      newest at the bottom above the input row
- [ ] **Duplicate**: add an entry with a description that already exists →
      confirm the "Already Added" prompt appears
- [ ] **Rounding**: enter `100.005` → it shows `100.01`; export PDF → it shows
      `100.01` too
- [ ] **Export menu**: tap the single export icon in a file's header → both
      options appear (Download as PDF, Share as PDF) — no CSV option anymore
- [ ] **Download**: pick "Download as PDF" → the Android folder picker
      appears the first time → the file lands in that folder. Second download
      skips the picker
- [ ] **Open after download**: the "Saved" dialog offers **Open** → the file
      opens in a viewer app; **Done** dismisses it
- [ ] **Share**: "Share as PDF" opens the system share sheet
- [ ] **PDF includes attached photos**: add an entry with a receipt photo →
      export/download the PDF → the photo appears inline under that entry's
      description (not just the note text)
- [ ] **Favorites**: star a file from its card, from the long-press menu, or
      both → it moves into a "Favorites" section at the top of the home
      screen; un-starring moves it back down. With zero favorites, no
      section headers show at all (unchanged from before)
- [ ] **Income tracking**: in a file, the small +/− toggle between
      description and amount defaults to expense ("−") → tap it to flip to
      income ("+", green). Add one of each → the row amounts show the sign
      and color, the in-table total expands into Income / Expenses /
      Balance (balance green if ≥ 0, red if negative), and the file-list
      card shows that same balance instead of a plain total
- [ ] **Income tracking — existing data**: a file with only expenses (added
      before this feature, or added since without ever touching the
      toggle) still shows the single plain **TOTAL** row exactly as before
      — the breakdown only appears once a file has at least one income
      entry
- [ ] **Income tracking — edit**: long-press (or tap the pencil on) an
      existing entry → the Expense/Income pills in the edit sheet reflect
      what it actually is → switching it and saving updates the row and
      the totals
- [ ] **Income tracking — export**: a file with both types → the exported
      PDF shows a signed, colored amount per row and an Income/Expenses/
      Balance breakdown instead of one Total line; an expense-only file's
      PDF is unchanged
- [ ] **First-run notice**: fresh install → the "Your data stays with you"
      screen shows first, its Privacy Policy / Terms links open in the browser,
      **Got it** dismisses it, then the currency picker appears. It does not
      show again on the next launch
- [ ] **Settings → About**: Privacy Policy and Terms of Use rows open the
      hosted pages
- [ ] **Export**: verify notes and photos appear in the PDF
- [ ] **Export all as ZIP** from Settings with several files (PDF only now)
- [ ] **Backup — create**: Settings → Back Up Everything → Download → the
      folder picker appears the first time → a `.zip` lands in that
      folder. Share instead → the system share sheet opens with **Save to
      Drive** available as a direct option. "Last backed up" updates to
      "just now" either way
- [ ] **Backup — restore**: Settings → Restore From Backup → pick that same
      `.zip` → a confirmation shows the backup's date, file count and
      entry count → **Restore** → the app reloads with that exact data
      (including photos — confirm a photo-attached entry's image still
      opens correctly after restore, not just a broken thumbnail) →
      lands back on Home
- [ ] **Backup — cross-device-like test**: restore the same backup on top
      of *different* current data (add a throwaway file first, then
      restore) → confirm the throwaway file is gone afterward (restore
      replaces everything, it doesn't merge)
- [ ] **Backup — bad file**: pick a random non-backup file (a photo, a PDF)
      for Restore → a clear "can't restore" message appears, nothing in
      the app is touched
- [ ] **Delete + undo** an entry; delete a file and restore from Recently Deleted
- [ ] **To-Do / Notepad — delete + undo**: delete a task and a note, tap
      **Undo** on each toast before it expires, confirm both come back at
      their original position
- [ ] **What's New**: bump the version locally, relaunch — the highlight
      modal should appear once, then never again for that version. A
      fresh install must never see it (first run only shows the privacy
      notice / currency picker)
- [ ] **Backup nudge**: with 2+ files and no backup ever taken, the Home
      screen should show the "back up your data" banner; dismissing it
      (X) hides it for the rest of that session; tapping it opens Settings
- [ ] **Haptics**: adding/deleting an entry, erasing all data, and
      finishing a backup/restore should each give a short vibration on a
      real device (not meaningfully testable in an emulator)
- [ ] **Budget**: open a file → tap "Set a budget" → enter an amount →
      Save → a progress bar appears under the file name and on that
      file's Home card; add entries past the budget → the bar turns red;
      clear the budget → the bar/prompt reflects that correctly
- [ ] **Quick Add**: with 2+ files, tap the lightning-bolt icon on Home →
      pick a file → add an entry → confirm it lands in the right file
      without having to open it first. With exactly 1 file, the picker
      should be skipped entirely
- [ ] **Insights**: Tools → Insights with 0-1 files shows the empty state;
      with several files showing different totals, the bars should be
      visibly proportional to each other and sorted oldest-to-newest
- [ ] **Recurring entries**: open a file → tap the repeat icon → add a
      recurring entry → an entry for today is created immediately and
      the template appears in the list. Force-close and relaunch the app
      after changing the device clock forward a few days/weeks/months →
      confirm the catch-up entries appear with the right dates. Delete a
      file that has a recurring template targeting it → reopen the app →
      confirm it doesn't crash and the orphaned template is gone
- [ ] **Dark mode** — set the device to dark mode, force-close and
      reopen the app (switching live while it's already running is not
      supported — see Known Gaps). Check every screen that was touched
      this round especially carefully: Home, a file, Settings, Tools,
      Insights, the budget/recurring modals, and the lock screen. Look
      for any text that's unreadable against its background and any
      stray white flash (the splash screen's dark variant in particular
      — hasn't been seen on a real device yet)
- [ ] **Error Log**: Settings → About → Error Log with nothing logged
      shows the empty state; trigger a real failure (e.g. airplane mode
      during an action that needs it, or picking a corrupt file for
      Restore) and confirm it shows up, Share produces readable text,
      and Clear actually empties it
- [ ] **Rotate / small screen / large font** (Settings → Display → Font size: max)
- [ ] **Airplane mode** — everything must still work (app is offline-first)
- [ ] **Kill and relaunch** — data persists
- [ ] **Fresh install** — the two default files appear
- [ ] **Tools hub**: Home → grid icon → all four tiles open their screen
- [ ] **Currency Converter**: amount typed into either side updates the other;
      editing the rate recomputes the non-edited side; swap flips currencies and
      inverts the rate; changing a currency resets the rate to a fresh default
- [ ] **Calculator**: a chained calculation (e.g. `2 + 3 × 4`), a divide-by-zero
      (shows `Error`, recovers on the next digit), and `C` resets to `0`
- [ ] **To-Do List**: add, check off, delete a task; **Clear done** removes only
      checked tasks
- [ ] **Notepad**: add a note with just a body (no title) → shows "Untitled" in
      the list; edit and re-open → changes saved; delete a note
- [ ] **App Lock — enable**: on a device with Face ID / fingerprint enrolled,
      Settings → App Lock → toggle on → the OS prompt appears → confirm → stays
      on. On a device with none enrolled, the Security section doesn't appear
      at all
- [ ] **App Lock — relock**: with it on, background the app (Home button),
      wait at least 20 seconds, reopen → the lock screen appears → **Unlock**
      triggers the OS prompt → success reveals the app, cancel stays locked
- [ ] **App Lock — short trips don't relock**: with it on, attach a photo
      (camera or gallery), use Download, or tap "Open Settings" from the
      reminder permission prompt → each briefly backgrounds the app → on
      return you should **not** be asked to unlock (20-second grace window —
      see `app/_layout.tsx`)
- [ ] **App Lock — cold start**: with it on, kill and relaunch the app → it
      opens locked
- [ ] **App Lock — first-run offer**: fresh install on a biometric-capable
      device → after the privacy notice, the "Lock the app with…" prompt
      appears once; **Not now** dismisses it for good; it never reappears
- [ ] **App Lock — disable**: Settings → App Lock → toggle off → no prompt
      needed (you're already inside the unlocked app) → background/reopen →
      no lock screen

---

## Step 9 — Promote to production

Once the 14 days are complete (or immediately, if you're an organisation):

1. If Personal: **Testing → Closed testing → Apply for production access**.
   Google asks how you tested and what feedback you got — answer honestly and
   specifically. This review can take a few days.
2. **Production → Create new release**
3. Upload the `.aab` (or promote the tested closed-testing release)
4. Add release notes
5. Set **rollout percentage** — start at **20%**, not 100%. If Sentry shows
   crashes you can halt before everyone gets it.
6. **Send for review.** First review typically takes a few days to ~a week.

After launch: watch Play Console → **Quality → Android vitals** (crash rate,
ANR rate) and your Sentry dashboard. Raise the rollout to 100% once it's stable.

---

## Realistic timeline

| Phase | Time |
|---|---|
| Build AAB + Console setup | ~1 day |
| Closed test (Personal accounts) | **14 days minimum** |
| Production access review | 1–7 days |
| App review | 1–7 days |
| **Total** | **~3–4 weeks** |

Organisation accounts can skip the middle two rows.

---

## App size

The `preview` APK you sideload is a **universal** build — it bundles native
libraries for all four CPU ABIs and every screen density, so ~45–55 MB is
expected and normal. **Ignore that number.**

What users actually download is generated by Google from your **production
`.aab`**: one ABI, one density set, ProGuard/R8-shrunk. Check the real figure in
**Play Console → your release → Downloads → "Download size"** — expect roughly
**15–25 MB**.

Already applied to keep it down:

- `@expo/vector-icons` imported per-set (`/Ionicons`) — drops ~4 MB of unused
  icon fonts from the JS bundle
- header logo is a 30 KB asset, not the 800 KB app icon
- `expo-build-properties`: `enableProguardInReleaseBuilds` +
  `enableShrinkResourcesInReleaseBuilds` (R8 code + resource shrinking)

## App icon

By request, reverted to the pre-redesign icon (the blue receipt + $/€/₹
coin cluster) — `assets/icon.png`, `adaptive-icon.png`, `splash-icon.png`,
`favicon.png`, `logo.png` (in-app header mark), and `store-icon-512.png`
are all hand-placed copies of that earlier design (restored from git
history at commit `bc2f6bc`, which had already fixed its full-bleed/
adaptive-safe-zone issues — see that commit's message). `logo.png` and
`store-icon-512.png` didn't exist back then (the app used `icon.png`
directly for the in-app header, and there was no dedicated Play Store
hi-res icon yet), so those two are resized copies of the restored
`icon.png` rather than originals. `feature-graphic.png` (the 1024×500
Play Store promo banner) was left as-is — there's no old equivalent to
restore, and it's a listing asset, not part of the app itself.
`android.adaptiveIcon.backgroundColor` in `app.json` was also restored to
`#F9F9F9` (from `#007AFF`) — this icon's foreground image already has its
own blue baked in with light padding around it, so the background needs
to be neutral, not blue, or the mask edge looks wrong.

`scripts/gen_icon.py` (the flat receipt+checkmark mark, PIL-generated, no
external art) is still in the repo and still works if the newer design is
ever wanted back — run `python scripts/gen_icon.py` to regenerate all
seven files from it. Until/unless that happens, **don't run it by
accident** — it will overwrite the restored assets above with the newer
design again.

## Known gaps / tech debt

- **No UI tests.** Logic is covered; screens and gestures are not.
- **New Architecture is mandatory as of SDK 57** — `newArchEnabled` isn't a
  valid `app.json` key anymore (removed, not just defaulted); Expo Go itself
  always ran New Architecture regardless of that flag. Upgraded from SDK 54 ->
  57 (`npx expo install expo@^57.0.0 && npx expo install --fix`) specifically
  so Expo Go — which only ever runs the latest SDK — can open this project
  directly again. Needed two follow-up fixes: `tsconfig.json` needs an
  explicit `"types": ["jest"]` (SDK 57's base tsconfig stopped auto-including
  it, breaking `describe`/`it`/`expect` resolution), and
  `@react-native/jest-preset` needs installing directly as a dev dependency
  (jest-expo's RN preset moved to its own package and is no longer bundled).
- **Manual keyboard handling.** `app/file/[id].tsx` pads by the reported
  keyboard height because Expo forces edge-to-edge on Android. If keyboard
  bugs appear across many devices, consider `react-native-keyboard-controller`
  rather than hand-tuning insets.
- **`RECORD_AUDIO` is explicitly blocked** in `app.json` — `expo-image-picker`
  adds it by default. Don't remove `"microphonePermission": false`, or your
  listing will start asking users for microphone access.
- **`POST_NOTIFICATIONS` is added by `expo-notifications`** (Android 13+) for the
  optional daily reminder. This is a normal, low-sensitivity permission and does
  not change the Data Safety answers (the reminder is local — see Step 5). The
  permission is only requested when the user turns the reminder on.
- **Notifications can't be tested in Expo Go** (Expo Go dropped this starting
  SDK 53, still true on 57) — use a `preview` or `production` EAS build, or a
  custom dev-client build.
- **App Lock can't be fully tested in Expo Go either** — `expo-local-authentication`
  needs a real build. Use `preview`/`production`.
- **Calculator evaluates left-to-right, not by operator precedence** — `2 + 3 × 4`
  gives `20` (computes `2+3` first, then `×4`), matching how a simple pocket
  calculator works, not a scientific one. This is intentional, not a bug — see
  `src/utils/calculator.ts`.
- **Currency Converter rates are a static, hand-edited default**, not live —
  the app stays fully offline on purpose. See `src/constants/approxRates.ts`.
  If live rates are ever wanted, that's a deliberate, separate decision (it
  would add a network call and change the Data Safety answers).
- **To-Do and Notepad have no undo** on delete, unlike expense entries/files.
  Low risk — Clear Done and the trash icon both ask for confirmation first.
- **Shared-receipt import (`expo-share-intent`) needs a native rebuild.**
  Registering as an Android Share-sheet target requires an intent-filter in
  `AndroidManifest.xml`, which Expo Go can't do — this feature is invisible
  (QuickExpenses won't appear in any app's Share sheet at all) until tested
  from a dev-client or EAS build, same as notifications/App Lock above.
  `text/*` and `image/*` shares are both registered
  (`androidIntentFilters` in `app.json`); the iOS share extension is
  disabled (`disableIOS: true`) since this app isn't shipping to iOS.
  **PhonePe's actual "Share receipt" format is an image** (a screenshot),
  not text — confirmed on-device after initially assuming text based on
  secondhand description. For an image share, the photo is attached to the
  draft, then OCR'd on-device (`expo-mlkit-ocr` — wraps Google ML Kit's
  on-device text recognition, no network call, so this doesn't compromise
  the app being fully offline) and the recognized text is run through the
  exact same parser a text share uses
  (`src/utils/receiptParser.ts`, regex-based amount + "paid to"/"received
  from" name, no payment-app SDK). This is a *third* native module this
  feature needs on top of `expo-share-intent` — same rebuild requirement
  applies (see above). `expo-mlkit-ocr` is a small, single-maintainer
  package (MIT, Android+iOS via ML Kit/Vision respectively, we only use
  the Android path) — same category of dependency as `expo-share-intent`
  itself, not an official Expo/Google package, but it's a thin wrapper
  around Google's own on-device engine, not a reimplementation. OCR
  degrades gracefully the same way text parsing already did: a blurry
  photo or unrecognized wording just leaves amount/description blank for
  the user to fill in, never blocks Save, and never overwrites anything
  the user already typed while OCR was still running.
- **CSV/Excel export was removed** (previously `exportToCSV`/`downloadCSV`
  in `src/services/export.ts`) — PDF only now, by request. If it's ever
  wanted back, the removed functions' logic is in git history (see the
  commit that deleted them), not worth resurrecting speculatively.
- **Income tracking is a flat type, not a category system.** Every entry is
  just 'expense' or 'income' (`src/types/index.ts` → `EntryType`) — there's
  no sub-categorization (salary vs. freelance vs. refund, etc.) and no
  budgets/limits. Intentionally minimal for now; adding real categories
  would be a much bigger, separate feature (its own picker UI, its own
  per-category totals and exports) rather than an extension of this one.
  `type` is optional on `Expense` specifically so every entry saved before
  this feature existed keeps loading and displaying exactly as it did —
  no migration step, no re-save-on-load; every read site treats a missing
  `type` as `'expense'` (see `fileTotals`/`fileHeadlineTotal` in
  `src/utils/helpers.ts`).
- **Backup/restore is a manual file, not an automatic cloud sync.** By
  deliberate choice over Google Sign-In + automatic Drive sync: that
  alternative needs its own Google Cloud Console project, an OAuth
  consent screen, and Google's own verification review for the Drive
  scope before it works for real users (days, outside anyone's control),
  plus it would mean rewriting the privacy policy and Data Safety answers
  since the app would no longer be purely offline. The manual approach
  (`src/services/backup.ts`) needs none of that: one `.zip` (JSON +
  every attached photo bundled in, not just referenced) the user saves or
  shares wherever they choose — Google Drive included, via the normal
  "Save to Drive" share-sheet option, same as any other file. The app
  itself never talks to any account or server; putting the file
  somewhere durable is still entirely the user's call, which is also why
  this didn't need a privacy-policy change.
  - **What's included**: files, deleted files (Recently Deleted),
    currency, reminder time/enabled, to-dos, notes, converter prefs, and
    every attached photo.
  - **What's deliberately excluded** (device-specific, not portable):
    the first-run/seeded/notice-acknowledged flags, the remembered
    download folder (a `content://` URI meaningless on another device),
    and the biometric-lock flag (enrollment is device-specific — the
    user re-enables App Lock manually after a restore if they want it).
  - **Restore fully replaces, never merges** — deletes existing
    attachments first, then writes the backup's data, specifically to
    avoid ID-collision/merge-conflict logic. There's no undo for this
    (unlike normal file deletion); the Settings confirmation is
    deliberately explicit about it being a full replacement.
  - `formatVersion` in the manifest exists for forward compatibility —
    nothing reads it yet (there's only one format so far), but a future
    format change can detect and migrate an older backup instead of
    just failing to parse it.
- **Recurring entries run on app launch/refresh, not on their actual due
  date.** There's no background execution in an offline Expo app without
  a much bigger investment (a background task API, battery-optimization
  exemptions, etc.) for a feature this size, so `advanceRecurring`
  (`src/utils/recurring.ts`) runs from `loadData()` instead — every
  occurrence owed since the template's `nextDueDate` is created the next
  time the app is opened or refreshed, backdated to its real due date
  (not today's date). Capped at 24 catch-up entries per template so a
  daily reminder left untouched for a year doesn't flood a file; past
  that it skips the rest of the backlog instead of leaving the template
  stuck in the past. Monthly frequency uses plain `setUTCMonth` math, so
  a recurring entry due on the 31st rolls into early the next month in a
  shorter one (e.g. Jan 31 → Mar 3, skipping February) — a known quirk,
  not treated as a bug worth its own end-of-month clamping logic yet.
- **Dark mode follows the system setting, but only from a cold start.**
  `src/constants/theme.ts` picks `lightColors`/`darkColors` once, when the
  JS bundle loads (`Appearance.getColorScheme()`), and every screen's
  styles are built from that single `colors` export at module-load time —
  the same pattern used everywhere else in the app. Toggling the phone's
  system dark mode while QuickExpenses is already open won't re-color it
  live; closing and reopening the app will. Making it live would mean
  restructuring every screen's `StyleSheet.create()` to recompute from a
  reactive theme value instead, which is a much bigger change for a
  real-world edge case (most people aren't toggling system dark mode
  mid-session). The splash screen also has a dark variant
  (`app.json` → `expo-splash-screen` plugin → `dark`), reusing the same
  image since it's a solid, non-transparent square icon that doesn't
  need a different asset for each background. **Not yet seen rendered on
  a real device** — give it an actual visual pass (every screen, both
  themes) before this goes out.
- **No third-party crash reporter (Sentry or similar).** `captureError`
  (`src/services/monitoring.ts`) now also keeps a small on-device log
  (last 50 entries, Settings → About → Error Log) so a real failure is at
  least visible on the phone it happened on — but nothing is sent
  anywhere. Wiring up a real reporter is a bigger decision than just
  installing a package: it needs its own account/DSN (something only the
  account owner can create, not done here) and very likely changes the
  privacy policy / Play Data Safety form, since it would mean a
  third-party service receiving crash data off-device for the first
  time. `captureError`'s call sites throughout the app don't need to
  change either way — wiring in a real reporter later is still the
  one-file change this was designed for.
- **Budgets are a single number per file, not per period.** `budget` on
  `ExpenseFile` (`src/types/index.ts`) is compared against that file's
  whole-lifetime expense total (`fileTotals().expense`), not a monthly
  reset — there's no "budget resets each month" concept, since files
  themselves are already how this app's users separate periods (a file
  per month is the existing convention). Deliberately simple for now;
  a recurring/resetting budget would need its own period-tracking
  logic, not just this field.

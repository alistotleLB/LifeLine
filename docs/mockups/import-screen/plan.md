# Facebook import screen and the crowded layer, Direction C "See it land": plan

*11 December 2026. Ali chose Direction C from three mockups (`compare.html`; drawn in HTML because Codex was out of quota). This plan and the style tile are for his approval before any app code.*

## Task walkthrough

Ali opens ⋯ → **Import from Facebook…**. A drawer slides up from the bottom and takes about 45% of the window. The timeline stays on top, fully usable, and narrows to the top part. Step 1 is the folder. He clicks **Choose your backup folder…**, picks the unzipped Facebook folder, and sees "Reading your backup… 1,240 of 3,410 pages" for a second or two.

Step 2 is the choice. The timeline zooms out to the backup's years and two new layers appear at the bottom, **Facebook posts** and **Facebook photos**, marked *Preview*. They're drawn as hatched teal columns, one per month. He unticks "Links you shared" and the columns shrink at once, while the numbers on the right drop from 2,604 to 1,899 posts. He drags the teal **From** edge on the timeline to 2011. The months before it turn grey and the From field reads March 2011. Posts already on his timeline from an earlier import show as solid dark columns.

He clicks **Import 2,604 posts**. The drawer shows one progress bar, "Copying photo 1,234 of 1,940", and Cancel. When it's done, the hatching turns into real memories and the drawer says what happened: added, already there, left out, and anything that couldn't be read. It offers **Show me**, **Undo** and **Close**.

Throughout, his eyes are on the timeline: the columns are the dry run, and the numbers in the drawer confirm them.

## Three lines

- **Layout:** the timeline on top, and a full-width drawer docked under it (not a dialog) with a step line (Backup · Choose · Import · Done). The choose step has three columns: **What kinds**, **When** and **What will be added**. The drawer is about 45% of the window, at least 300 px and at most 420 px. Below 900 px wide the three columns stack and scroll. Under 720 px the drawer covers the timeline and the preview is left out.
- **Signature element:** the preview columns. Each month is a hatched teal column (`#2aa9c4`, 45° stripes) whose height is that month's posts. They sit on their own *Preview* layers with a pill label and "N to add" under the name. Months outside From–To are a flat grey; posts already in are solid ink-teal. The From and To edges are teal handles you can drag on the timeline. A legend under the layers reads "Will be added · Already on your timeline · Not coming". The busiest month gets a quiet note ("Dec 2014: 71 posts").
- **Identity zones:** the preview layers, the step line, and the Done moment, when the hatching turns solid as the memories become real.
- **Live response:** ticking a kind, changing a month or year, flipping videos, or dragging an edge redraws the columns and the numbers in the same frame. It's a dry run on the backup read once; the plan is pure and takes a few ms for about 4,700 posts. The numbers change at once with no counting animation. Dragging an edge snaps to whole months and updates the From/To fields as it moves.
- **Palette, type, density:** LifeLine's own tokens (paper `#f3f0ea`, panel white, ink `#1c2027`, muted `#5d6470`, accent `#4657d6` for the main button and ticks), plus two new tokens: `--preview #2aa9c4` (hatch) and `--preview-ink #1f6f80` (already in). Segoe UI throughout, with tabular figures for numbers; sizes from the app's own set: 32 px for the big total, 18 px for the secondary totals, 15 px for the drawer title, 14 px for rows, 13 px for hints. Dark theme: the same, on the dark panel, with a lighter teal.

## The steps and their states

1. **Backup.** A short "How to get your backup" in 4 plain steps (Facebook → Settings → Download your information → choose HTML, All time, then unzip), with **Choose your backup folder…** (the system folder picker, the allowed exception). A folder dropped on the drawer works too.
   - *Loading:* "Reading your backup…" with pages done of total, and Cancel.
   - *Errors, each with "Choose another folder":*
     - "This folder isn't a Facebook backup", with what to look for (a folder that holds `your_activity_across_facebook` or `posts`).
     - "Some pages in this backup can't be read" (cut short or damaged).
     - "LifeLine can't tell the dates in this backup".
     - "Facebook import works in the LifeLine app": the browser version without its server.
2. **Choose** (the mockup).
   - Kinds that found nothing are hidden.
   - A count bar next to each kind shows its share.
   - "3 of 8 ticked · 2,797 posts".
   - *Empty:* nothing ticked or nothing in range gives "Nothing to add with these choices" and the Import button is disabled. Everything already in gives "Everything in this backup is already on your timeline".
   - *Space:* "1.3 GB of the 212 GB free" with a thin bar. Short of space, it says so plainly in the danger colour, and Import stays possible (the engine stops cleanly if the disk fills).
   - *Over-long:* the folder name is cut in the middle with the full path on hover, and big numbers keep their separators.
   - Back returns to step 1. Esc or Cancel closes the drawer and takes the preview away.
3. **Importing.**
   - One bar with the phase in words: "Reading…", "Copying photo 1,234 of 1,940", "Copying video 12 of 151", "Adding to your timeline…", "Saving…".
   - Cancel says "Stopped. Nothing was added to your timeline." The files already copied are reused next time.
   - Closing the window midway asks first (the existing guard).
   - *Errors:*
     - disk full: "Your disk is full. Free some space, then import again. Nothing was added."
     - LifeLine's server stopped answering
     - the memories folder is being moved
     - too many memories for one file
     - not saved yet (the memories are there and saving keeps trying)
4. **Done.**
   - "Added 2,604 posts on 1,688 days, 1,940 photos and 151 videos."
   - Then lines only where they're true: "312 were already on your timeline", "14 you deleted before were left out", "3 photos couldn't be read", "2 videos can't be played".
   - **Show me** closes the drawer and keeps the view on the imported years. **Undo** takes the whole import back in one step, offered only while it's still the last change. **Close**.

The entry is ⋯ → **Import from Facebook…** (after "Add photos to the timeline…"). Help → Tips gets one line about it. Branded drawer and dialogs only; the folder picker is the native one.

## The crowded layer

A layer is drawn as a **day layer** when most of its memories are imported single days (`isSheetDay`). New imported layers are no longer folded above 200 memories (they still fold if you fold them). How it's drawn depends on how many pixels a day gets:

- **Under 3 px a day** (several years in view): month columns, as in the preview but solid in the layer's colour, scaled to the busiest month on screen. Hovering one shows "Dec 2014 · 71 posts on 24 days". Clicking zooms to that month.
- **3 px a day or more:** one bead per day in a single row.
  - The bead size follows the post count: 1 post, 2–4, 5 or more.
  - A bead with 5 or more posts shows its number when it fits.
  - A day with only a video is a small rounded still from the video (22 × 16 px) with a play mark.
  - On the photos layer, days are small squares, and become thumbnails with the count when there's room.
  - Labels go only on the busiest days, and only where they fit ("Sat 18 Oct · 18 posts").
  - Hover shows the day and its counts; click opens the day sheet, as today.
- The **Whole life strip** draws a day layer as month columns.
- Speed: month bins are cached until the data changes. The goal is a scroll step under 35 ms with the demo plus 3,600 imported days.

## Built in code (where)

- `public/app.js`, a new section "Facebook import screen":
  - the drawer's markup and steps
  - the folder picker (`<input type="file" webkitdirectory>`, `LLImport.folderSource`)
  - a read once, then `runImport(..., { records, dryRun: true })` on every change
  - the preview lanes and their drag handles
  - the real run with progress, cancel and the result
- `computeLayout` and `lanesMarkup`:
  - preview lanes (`opts.preview`)
  - the day-layer drawing
  - month bins
  - overview columns
- `public/index.html`: the menu item and the drawer element after `.layout`.
- `public/styles.css`: `.fb-drawer`, `.fbi-*` and the two tokens.
- `public/import.js`: new layers not folded; `summary` gains `byMonth`.
- Tests:
  - a new `importscreen` check in `npm test`, run on the made-up fixture: the whole flow, the live update, Cancel, the errors, Undo and the day layer at three zooms
  - screenshots added to `tools/screenshot-shots.cjs`

## What the mockup shows that won't be built

- The made-up places and layers.
- The ages under the years: the axis shows what LifeLine already shows.
- The "Updates as you choose" dot: the numbers change at once, which says it.

## Deviations (so far)

- The busiest-month note is one line ("Dec 2014: 71 posts"), not two.
- The drawer's height is capped at 420 px so the timeline keeps at least half of a 900 px window.
- Smaller totals than the mockup, on the app's own text sizes: 32 px (mockup 50), 18 (22), 15 (17).
- Three new tokens, not two: `--preview` #2aa9c4 is only the hatch fill (2.8:1 on white, too faint for lines); `--preview-line` #1f8fa8 (3.8:1) draws the edges and column tops; `--preview-ink` #17657a (sampled from the mockup) is "already in". Grey columns, empty ticks and the off switch get a #948d82 edge (3.3:1).
- The count beside each kind is for the chosen months, so it changes with From and To. The photos layer also shows photos already in as solid.
- A 5+ bead squeezed next to a busier one drops its number rather than overlap.
- The tile's numbers add up (2,089 posts by default); the mockup's 2,604 + 312 already in was more than its ticked kinds held.

Files: `style-tile.html` (live: tick, change months, flip videos, drag an edge), `style-tile.png`, `style-tile-full.png` (with the kind row's states, type scale, palette and the day layer at both zooms), `tile-vs-mockup.png`.

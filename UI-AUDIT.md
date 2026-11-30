# LifeLine UI audit

*30 November 2026. **Status:** all findings applied the same day except #13, which couldn't be reproduced. See PROJECT.md for what changed, and `ui-audit-screens/index.html` for before and after screenshots.*

## What LifeLine is

LifeLine is a personal timeline of one person's life. Memories sit on horizontal "layers" (Country, Home, Relationships…), as dots for moments and bars for stretches of time, with photos, people, places and chapters. Today it runs as a small local web app: a black Node window plus a browser tab at `localhost:4747`. It is about to become a Windows desktop app. The user is one non-technical person writing down their own memories, often a few at a time and in no particular order.

## How this was checked

I ran two test copies (one empty, one with a sample timeline) in the in-app browser. Your real data was not touched. I looked at them at 760, 910, 1024, 1093, 1366 and 1920 px wide, in light and dark mode. The 910 and 1093 widths match what a 1366×768 laptop shows at 150% and 125% Windows scaling. I walked through the first-time flow: welcome screen, then adding a first memory, then opening it. I also opened every menu item, dialog, right-click menu, Snapshot, Play, the map and Life in numbers. Colour contrast was measured, not guessed. Codex (GPT, Astra model) did a second read of the code, and then a visual review of 16 full-size screenshots taken in a hidden browser. I kept only the points I could confirm in the screenshots or the code. I rejected one claim, that the Japan photo makes a 5-year stay look as long as a 7-year one. Measured, the bar widths match their dates. Findings 17 to 23 come from Codex's visual review.

Each finding is marked **Seen running** or **Judged from code**.

---

## 1. Verdict

LifeLine is in good shape for a personal app. It has a warm, consistent look, a friendly welcome, helpful hints in empty layers, automatic saving and real undo. The problems are mostly at the edges: small windows and Windows display scaling, faint text, keyboard use, and one long form.

**Most damaging problem:** if saving stops (for example, the black window gets closed), the only sign is a small "Not saved" badge, and the reason appears only on hover. Someone could type memories for an hour and lose them without noticing. Packaging as a desktop app removes the black window, but the warning still needs to be impossible to miss.

## 2. What works and should be kept

- **Welcome dialog.** It is short, optional, explains *why* it asks for a birthday, and can be skipped.
- **Empty layers explain themselves** ("Every home you have lived in — click where it starts"). This is exactly the right kind of empty state.
- **No Save button.** Saving is automatic, there is a "Saves as you type" note in the form, and Ctrl+Z undoes any change. Keep it.
- **One consistent visual system.** Buttons, menus, chips and cards share the same corner radius, border colour and hover style, and light and dark mode are both properly designed.
- **Tooltips name their shortcuts** ("Add a memory (N)", "See your whole life (F)").
- **Right-click menus** on memories, with Delete in red and kept apart at the bottom.
- **Play** looks finished and calm: big year, clear title, simple controls.
- **Visible keyboard outline** on top-bar buttons (2px accent ring).
- **Toasts confirm actions** ("Added 'High school'", "'Test' is waiting in Unplaced").

---

## 3. Findings (most serious first)

### 1. A failed save is easy to miss
- **Where:** the "Saved" badge next to the logo, in every screen.
- **Problem:** when saving fails, the badge turns red and reads "Not saved". The reason (for example "LifeLine's black window seems to be closed") only shows if you hover over it. While you are typing in a memory form, the badge sits under the form and you won't look at it. Memories typed after that point are at risk.
- **Severity:** Major. It doesn't block the task, but it can lose the user's work.
- **Fix:** if a save has failed for more than 5 seconds, show a bar across the full width under the top bar. Background `color-mix(in srgb, var(--danger) 12%, var(--panel))`, 1px bottom border in `var(--danger)`, 14px text, 10px 16px padding. Wording: **"Your latest changes aren't saved yet. LifeLine's black window seems to be closed. Double-click Start LifeLine.cmd to reopen it. LifeLine keeps trying in the meantime."** In the desktop app, use the reason it gives instead. Hide the bar automatically on the next good save and show the toast "All changes saved".
- **Effort:** Small. **Risk:** Low. Only the display changes; the saving code doesn't.
- *Seen running (the badge) and judged from code (the error wording).*

### 2. The top bar falls apart on small windows and at 125% / 150% Windows scaling
- **Where:** top bar, from 721 to about 1150 px wide.
- **Problem:** at 1093 px (a 1366 laptop at 125%) the search box reads "Search memories, a ye". At 1024 px it reads "Search me". At 910 px (the same laptop at 150%) it shrinks to a magnifier with no room to type. At 760 px the "Saved" badge overlaps the LifeLine logo and name. Many Windows laptops ship at 125% or 150%, so a lot of people will see this on first launch.
- **Severity:** Major.
- **Fix:**
  - Below 1200 px: hide the text labels on **Whole life**, **Snapshot** and **Play**, leaving icons with their existing tooltips. Keep the label on **+ Memory**.
  - Below 1100 px: hide the subtitle under "LifeLine" (`.brand-sub`).
  - Give the search box `min-width: 220px`.
  - Below 900 px: move the Saved badge after the logo with `margin-left: 0` and `flex: none`, and give `.brand` `flex: none` so the two can't overlap.
  - Turn the sidebar into the slide-out panel (the ☰ button) below **1100 px** instead of below 900 px. At 910 px the sidebar and layer names take 428 px, almost half the window, and the Japan dates run off the right edge (Codex's top suggestion, confirmed). This gives the timeline about 250 px back on a laptop at 150%.
- **Effort:** Small (CSS only). **Risk:** Low.
- *Seen running.*

### 3. Hint text and counts are too faint to read comfortably
- **Where:** layer hints ("Click anywhere on this layer to add a memory."), memory counts in the sidebar, form hints, the "WHOLE LIFE" dates, and the `/` key hint in search. All of them use the "faint" colour.
- **Problem:** measured contrast is **2.76:1** in light mode (2.55:1 on the sidebar) and **3.53:1** in dark mode. The readable minimum for small text is 4.5:1. These hints are exactly what a first-time user needs to read.
- **Severity:** Major.
- **Fix:** change `--faint` from `#979ca6` to **`#676c75`** in light mode and from `#6c727c` to **`#8a909a`** in dark mode (both in `styles.css`). Dark measures 5.3:1. Grid lines use other colours and won't change.
- **Effort:** Small (2 values). **Risk:** Very low.
- *Seen running (measured in the app).*

### 4. The memory form is long, and its most personal field is near the bottom
- **Where:** the New memory / Edit form.
- **Problem:** the form has 13 sections: title, layer, moment/period, dates, approximate, colour, place, people, tags, photos, links, notes, linked memories. On a 1366×768 screen, **Done** and **Notes** are two scrolls down. A first-time user sees a wall of fields for what is often a one-line memory.
- **Severity:** Major.
- **Fix:**
  - Reorder the form to: **Title, Layer, Moment / Period, Dates, Notes, Photos**.
  - Put **Colour, Place, People, Tags, Links, Linked memories** under a "More details" fold, closed by default. Open it automatically when the memory already has any of these filled in.
  - Make the Discard / Done row stick to the bottom of the form (`position: sticky; bottom: 0; background: var(--panel); padding-top: 10px; border-top: 1px solid var(--border)`).
  - Keep the form's header ("New memory", the "Saves as you type" note and ×) stuck at the top the same way. Today it scrolls away, leaving a panel with no title or close button.
- **Effort:** Medium. **Risk:** Low to medium. The fields and saving stay the same; only their order and the fold change.
- *Seen running.*

### 5. Memories on the timeline can't be reached with the keyboard
- **Where:** every dot and bar on the timeline.
- **Problem:** Tab goes through the buttons and the sidebar but never lands on a memory. Memories have no `tabindex` or label, so screen readers see one image called "Your life timeline". The only keyboard route is search.
- **Severity:** Major (accessibility). Mouse users aren't affected.
- **Fix:** give each memory `tabindex="0"`, `role="button"`, and a label such as `aria-label="Canada, 1995 to 2008, Country layer"`. Enter opens it, the context-menu key opens the right-click menu, and the focused memory shows the same 2px accent outline as buttons.
- **Effort:** Medium. **Risk:** Low.
- *Seen running (checked in the live page).*

### 6. Big empty area under the layers on larger windows
- **Where:** main timeline, below the last layer.
- **Problem:** at 1920×1040 about a third of the timeline is blank. In a new timeline at 1366×768 it is about half the screen. It makes the app look unfinished and wastes room the layers could use.
- **Severity:** Minor.
- **Fix:** when the layers don't fill the height, share the spare height among the visible, unfolded layers, up to 2× each layer's own size. Only layers on their default size should grow; layers the user resized keep their size. Move "+ Add a layer" to sit directly under the last layer, as it does now.
- **Effort:** Medium. **Risk:** Medium. It touches the layer-height code, so dragging and resizing must be retested.
- *Seen running.*

### 7. Dialogs don't hold keyboard focus
- **Where:** Settings, Tips & shortcuts, Snapshot, Your map, Life in numbers, Welcome.
- **Problem:** with a dialog open, Tab can move to buttons behind it, which are blurred and can't be seen. After closing, focus doesn't return to the button that opened it.
- **Severity:** Minor.
- **Fix:** keep Tab cycling inside the open dialog, and return focus to the opener on close. Label each dialog with its heading (`aria-labelledby`).
- **Effort:** Small. **Risk:** Low.
- *Judged from code.*

### 8. Settings and the Saved badge speak in file paths
- **Where:** Settings (grey box at the bottom), and the tooltip on the Saved badge.
- **Problem:** "`LifeLine\data\lifeline.json`… `data\photos`… `data\backups`" is technical. The path is also hard-coded, so it shows the same text even when the data lives somewhere else (my test copy showed it too). The desktop app will store data in a different folder, which would make this text wrong.
- **Severity:** Minor.
- **Fix:**
  - Settings box wording: **"Everything is saved on this computer as you go, and LifeLine keeps a backup for each of the last 30 days. Nothing is sent anywhere."**
  - Badge tooltip: **"All changes saved (last save 11:36)"**.
  - Put the real folder location under an Advanced line, with a "Show in folder" button, once it's a desktop app.
- **Effort:** Small. **Risk:** None.
- *Seen running.*

### 9. Life in numbers cuts off its sub-lines and shows "age -1"
- **Where:** More (⋯) → Your life in numbers, top tiles.
- **Problem:** the sub-lines are cut short with "…" ("of about 4,696 in 90 …", "add them to memori…", "name the big stretch…"). "Busiest year 1991" reads "2 memories began then · age -1", meaning a memory from before your birthday that year.
- **Severity:** Minor.
- **Fix:** let sub-lines wrap to 2 lines (`.st-tile small { white-space: normal; }`, tiles `min-height: 92px`). Show "the year you were born" for the birth year and "before you were born" for earlier, never a negative age.
- **Effort:** Small. **Risk:** None.
- *Seen running.*

### 10. Delete button text is hard to read in dark mode
- **Where:** red Delete / Start over buttons in confirmation dialogs, in dark mode.
- **Problem:** white text on `#ff6b61` measures **2.79:1** (light mode is fine at 5.0:1).
- **Severity:** Minor.
- **Fix:** in dark mode, use dark text on red buttons: `.btn.danger { color: #10131a; }`.
- **Effort:** Small. **Risk:** None.
- *Judged from code (contrast measured).*

### 11. Too many text sizes
- **Where:** everywhere.
- **Problem:** the interface uses 10.5, 11, 12, 13, 14, 17 and 28 px, plus 11–14 px on the timeline. Several are 1px apart, so they look like mistakes rather than levels.
- **Severity:** Minor.
- **Fix:** settle on three sizes: **12 px** (labels, dates, hints, section headings), **14 px** (body text, buttons, layer names, menus) and **18 px** (card and dialog titles). Keep the large numbers in Life in numbers and Play as they are. The 13 px button text becomes 14 px.
- **Effort:** Medium (many small edits). **Risk:** Low, but some labels get 1px bigger and need a look at small widths.
- *Seen running (measured).*

### 12. Names don't match between buttons and what they open
- **Where:** top bar and dialogs.
- **Problem:** **Snapshot** opens a dialog called "Your life at a glance", and the More menu's "Tips & shortcuts" has no shortcut shown even though `?` opens it. Small mismatches like these make people wonder whether they clicked the right thing.
- **Severity:** Minor.
- **Fix:**
  - Rename the Snapshot dialog title to **"Snapshot of your life"**.
  - Show shortcuts on the right of menu items, in the same small key style the right-click menu already uses: Tips & shortcuts `?`, Your map, Settings.
- **Effort:** Small. **Risk:** None.
- *Seen running.*

### 13. A faded card stays behind the right-click menu
- **Where:** right-clicking a memory that overlaps another one (seen with Portugal / Canada).
- **Problem:** a half-transparent copy of the other memory's card, with its own Delete button, stayed visible behind the menu. You can't tell which memory the menu belongs to.
- **Severity:** Minor.
- **Fix:** close any open card or hover preview when a right-click menu opens, and outline only the memory that was right-clicked.
- **Effort:** Small. **Risk:** Low.
- *Seen running (once).*

### 14. Layer resize grips look like stray lines
- **Where:** the small "=" marks under each layer name, on the left of the timeline.
- **Problem:** they are always visible at 45% opacity and read as leftover marks, not a handle.
- **Severity:** Minor.
- **Fix:** hide them (`opacity: 0`) until the mouse is over that layer's name area, then show them at 100% in the accent colour. Keep the row-resize cursor.
- **Effort:** Small. **Risk:** None.
- *Seen running.*

### 15. Map: thin line across the oceans
- **Where:** More (⋯) → Your map.
- **Problem:** a faint horizontal line crosses the whole map at about the equator. It looks like a drawing error.
- **Severity:** Minor (polish).
- **Fix:** find which shape draws it (most likely a country outline that crosses the map's edge) and drop its outline, or clip the land layer to the map frame.
- **Effort:** Small. **Risk:** Low.
- *Seen running.*

### 16. At narrow widths, Tab walks into the hidden sidebar
- **Where:** windows under 900 px wide, with the sidebar closed.
- **Problem:** the closed sidebar is only slid off-screen, so Tab moves through about 30 invisible buttons.
- **Severity:** Minor.
- **Fix:** add `.sidebar:not(.open) { visibility: hidden; }` inside the 900 px rule. The slide animation still works.
- **Effort:** Small. **Risk:** None.
- *Judged from code.*

### 17. Moves that happened one after another look like they happened at the same time
- **Where:** main timeline, Country layer.
- **Problem:** Portugal (1991–1994) ends before Canada (1995–2008) starts, but Canada is pushed down to a second row. The text label "Portugal 12 Mar 1991 – 1994" sits to the right of its short bar and takes up the space where Canada would go. One life story ends up looking like two parallel ones.
- **Severity:** Major. It misrepresents the user's own life at a glance.
- **Fix:** when deciding rows, count only the bar itself, not the label beside it. If a label would run into the next bar, cut the label short with "…" (full text stays in the hover tooltip) instead of moving the next bar down.
- **Effort:** Medium. **Risk:** Medium. It changes how memories are arranged in layers, so overlapping memories, drag-and-drop and Snapshot need retesting.
- *Seen running (Codex, confirmed in screenshots).*

### 18. The today line has no label
- **Where:** main timeline, the orange dashed line with a triangle near "40".
- **Problem:** nothing says what the line is. A first-time user has to guess.
- **Severity:** Minor.
- **Fix:** add a small "Today" label (12 px, orange `var(--today)` text) in the Year row, right next to the line, in place of the triangle.
- **Effort:** Small. **Risk:** None.
- *Seen running (Codex, confirmed).*

### 19. The last year on the rulers is cut in half
- **Where:** right edge of the year ruler at the top and the Whole life strip at the bottom.
- **Problem:** the last year shows as "20" or "203", which looks broken.
- **Severity:** Minor.
- **Fix:** don't draw a year label that doesn't fit in full. Hide any label whose text would end beyond the right edge.
- **Effort:** Small. **Risk:** None.
- *Seen running (Codex, confirmed in 4 screenshots).*

### 20. "Your life in weeks" coloured by Country shows one colour for three countries
- **Where:** More (⋯) → Your life in numbers → "Color the weeks by: Country".
- **Problem:** Portugal, Canada and Japan all use the Country layer's blue, so the view hides exactly the moves it says it shows. There is no legend.
- **Severity:** Minor.
- **Fix:** when colouring by a layer, give each memory in that layer its own colour, using the color code if it has one, otherwise a shade from the app's palette. Add a legend under the grid, plus "Nothing recorded" for empty weeks.
- **Effort:** Medium. **Risk:** Low. Only this view changes.
- *Seen running (Codex, confirmed).*

### 21. The empty map doesn't say how to start
- **Where:** More (⋯) → Your map, before any memory has a place.
- **Problem:** the hint "Scroll to zoom · drag to move · click a pin" talks about pins that don't exist yet. "No places yet" explains but gives no next step you can click.
- **Severity:** Minor.
- **Fix:** while there are no pins, replace the hint with **"Add a place to any memory and it appears here."** Show "Click a pin" only once a pin exists.
- **Effort:** Small. **Risk:** None.
- *Seen running (Codex, confirmed).*

### 22. Tips & shortcuts is one long list
- **Where:** More (⋯) → Tips & shortcuts.
- **Problem:** 15 bullets of full sentences in one run. Finding one shortcut means reading everything.
- **Severity:** Minor.
- **Fix:** split it under three headings, **Add memories**, **Change memories** and **Move around**, with 16 px between groups. Put each shortcut on its own row with the keys lined up on the right, like the right-click menu does.
- **Effort:** Small. **Risk:** None.
- *Seen running (Codex, confirmed; I noticed it too).*

### 23. The Snapshot legend lists colours that aren't in the picture
- **Where:** Snapshot image, legend at the top right.
- **Problem:** it lists all six color codes even though only "Milestone" is used.
- **Severity:** Minor.
- **Fix:** list only the color codes used by memories in the picture.
- **Effort:** Small. **Risk:** None.
- *Seen running (Codex, confirmed).*

**Platform note (not a design fix).** Today LifeLine needs a black console window to stay open, and the browser's Back button and tab bar do nothing useful. Packaging it as a Windows app fixes both, so I haven't listed them as findings. After packaging, check that the app follows Windows light/dark mode, remembers its window size, and has a minimum window size of 960×600.

---

## 4. Top 5: biggest improvement for least work

1. **#3 Fainter text made readable.** Two colour values make every hint and count readable.
2. **#2 Top bar and sidebar at small sizes and Windows scaling.** CSS only, and it fixes the first thing many laptop users will see.
3. **#1 Clear save-failure warning.** Small change that protects people's memories.
4. **#8, #9, #12, #18, #19 and #21: wording and labels.** Plain-language Settings text, no "age -1", matching names, a "Today" label, no cut-off years, and an empty map that explains itself. All small edits.
5. **#4 Shorter memory form.** The biggest everyday improvement. Medium effort, but it is the screen people use most.

## 5. A bolder idea (optional)

**Open memories in a side panel instead of a floating card.** Today the card and form float over the timeline and hide the part you are working on. A panel docked on the right (380 px wide, full height, closable with Esc) would keep the timeline visible. You could click from one memory to the next without closing anything, and the form would have the full window height, which also solves most of #4. On windows under 1100 px the panel would slide over the timeline as it does now.

*Cost:* Large, about one to two focused working sessions. Dragging, the right-click menu, photos and the welcome flow all need retesting. *Risk:* Medium. It changes how the most-used screen behaves, so it's worth doing only after the smaller fixes have been applied and tested.

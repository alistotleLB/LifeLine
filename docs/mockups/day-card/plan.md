# Day card, Direction A "The diary page": plan

*11 December 2026. Step 3 of the design-devibify skill, for Ali's approval with the style tile.*

## Task walkthrough

Ali clicks a dot on the "Facebook posts" layer (13 Dec 2014). A reading sheet slides in from the right and takes half the window. The timeline narrows but stays fully usable on the left, and a thin accent line marks the open day through every layer. He reads the day top to bottom: each post's time and kind sit in the left margin with a small Facebook logo; the words are in a serif at reading size. He clicks ‹ or › (or presses ← / →) to go to the day before or after on the same layer. The timeline moves along if that day is off screen and the marker follows. Clicking any other dot on the timeline swaps the sheet's day. An ordinary memory still opens the usual card. Edit memory opens the usual form; × or Esc closes the sheet.

## Three lines

- **Layout:** a docked sheet, 50% of the window (measured from the mockup: 716 of 1440 px; 480 px at least), full height under the top bar. The page scrolls inside the sheet; the header with the date, arrows, Edit memory and × stays put.
- **Signature element:** the diary margin. Time in bold serif, the kind of post in small capitals under it, the platform's logo beside the time, and a hairline between margin and words. A photo runs the full column at its real shape (two side by side, three as one plus two), with its caption in italic and the people tagged after it. A link is a quiet bordered quote with its title and site. A video is a wide still with a round play button and its length; clicking plays it in place.
- **Identity zones:** the sheet's header (big serif date) and the margin. The paper colour (#FAF7F2, sampled from the mockup) sets the sheet apart from the timeline.
- **Live response:** ‹ › and ← → step through days at once (no animation on the words; the timeline glides to the day with the existing 380 ms move). The marker line and the selected dot move with it.
- **Palette, type, density:** LifeLine's own tokens (ink #1c2027, muted #5d6470, accent #4657d6, border #e4dfd6), plus one new paper token. Serif: Sitka (Windows' screen serif, installed with Windows 8.1 and later; Georgia, then any serif, as fallbacks). Sizes are the app's own (Ali, 11 Dec): reading text, times and link titles 18 px (line height 1.55), date heading 28 px bold like a memory card's title, captions and sub-line 16 px, kinds 12 px small capitals, Edit memory 14 px. Dark mode: the same sheet on a dark paper.

## Platform logos

A small table keyed by `ev.source.kind` (`facebook`, `instagram`, `twitter`): each row gives the name and the logo; `twitter` picks the bird before 24 July 2023 and X from then on, by the post's own date. Logos are Simple Icons paths (CC0; the logos stay their owners' trademarks and are shown only to say where a post came from), drawn at 14 px in the muted ink so they never compete with the words. The importer makes only Facebook days today.

## What the mockup shows that won't be built

- The reshaped timeline on the left (the real one just narrows) and the profile photo.
- "Maya Okafor ·" in the sub-heading: the day doesn't know whose backup it was. It reads "4 posts from Facebook".
- The ⤢ buttons on each photo: clicking the photo opens it large, as everywhere else in LifeLine.

## Deviations

- Line spacing 1.55 instead of the mockup's tight 1.15, for reading.
- Sheet width 50% (the mockup) rather than the 46% in the brief.
- Sitka instead of the mockup's serif (a Georgia-like face): installed fonts only; nothing downloaded. Sitka is a little wider.
- Photos and video stills keep their real shape (the brief), so a tall or square photo is taller than the mockup's wide strips. A pair sits side by side at 4:3.
- The sheet starts under LifeLine's top bar (search, Add memory, Play stay reachable) instead of running to the window's top.
- The logo sits beside the time; the kind reads "You wrote" (not "Things you wrote") for a single post.

## Fresh-eyes check (Codex, Astra, mockup against the build)

Taken: tighter post spacing (14/16 px), warmer and darker rules, margin column 114 px, link block on the paper with a thinner frame, captions closer to the pictures, a 3 px play ring and a larger length badge, quieter header buttons. Kept as above: real photo shapes, the top bar, Sitka, the logos.

# Plan: import posts, photos and videos from a Facebook backup

*Written 10 December 2026, from Ali's direction. Nothing is built yet.*

## What Ali asked for

- Every Facebook post goes onto the timeline, on a layer of its own, on the day it was posted.
- When there were several posts that day, the day is one memory. Clicking it shows every post from that day.
- The same for photos and videos.
- Work, schools, cities, relationships, check-ins and messages are all ignored.
- A guided import takes the person through it.

## What the real backup holds (Ali's, read on 10 Dec 2026)

| | Count | Size |
|---|---|---|
| Posts | about 4,500, from April 2007 to 2024 | 4.4 MB of pages |
| Days with at least one post | 2,567 | |
| Photos in posts and albums | 3,887 | 0.41 GB |
| Videos in posts | 241 | 2.0 GB |
| Named albums | 65 | |
| Ignored: photos and videos in messages | 1,736 photos, 2,443 videos | 0.9 GB |

- It is Facebook's **HTML** format. Facebook can also export **JSON**, which has exact times. LifeLine should read both.
- Facebook removes the date stored inside each photo, so every date comes from Facebook's pages.
- The pages use hidden code names (`_a72d`, `_a6-g`) that Facebook changes between exports. The reader must find posts by their layout (a block holding a date like "Mar 02, 2019 9:15:00am", its text, its photos), not by those names.

## What it adds up to

About **2,600 new memories on the posts layer** and **about 1,000 on the photos layer** (one per day with photos), **3,900 photos** and **241 videos**. Today LifeLine is tested up to about 5,000 memories, has no videos, and stacks memories that overlap into extra rows. So the import needs three things LifeLine doesn't have yet:

1. **Days with several posts.** A memory today has one text (notes), photos and links. A day of posts needs a list: each post with its time, text, photos, videos and link.
2. **Videos.** LifeLine keeps photos only. Videos need storing, playing (with seeking), a still picture for the bar and card, and a place in backups.
3. **Crowded layers.** 2,600 memories on one layer would stack into hundreds of rows. That layer needs its own compact look.

## Decisions taken as defaults (Ali can change them)

- **Two layers:** "Facebook posts" and "Facebook photos". Both are moment layers, and both can be renamed, hidden or locked like any layer.
  - A post with photos shows them inside the post.
  - Its photos also appear on the photos layer that day. Each photo is stored only once.
  - Album photos go on the photos layer, and the album's name is shown with them.
- **Videos are copied into LifeLine** (about 2 GB here), so the memories still work after the Facebook folder is deleted. The other choice, linking to the Facebook folder, saves the space but breaks when that folder moves.
- **Every post is imported**, including link shares and one-word statuses, as Ali asked. The guided import can still limit the years.
- **Nothing leaves the computer.** The backup is read inside LifeLine, with no upload and no AI service.

## The pieces, in order

### 0. Design first (before any UI code)

Use the `design-devibify` skill. Make three Astra mockup directions, each with a one-line idea, and Ali chooses. They cover:

- **The guided import:**
  - how to get your backup from Facebook (where to click, which boxes, HTML or JSON)
  - pick the folder
  - "LifeLine found…"
  - choose what to bring in
  - progress, safe to cancel
  - done, with "Show me"
- **A crowded layer on the timeline:** what thousands of daily memories look like zoomed out (whole life), at a year, and at a month.
- **The day card:** the memory card when a day holds several posts, photos and videos.

### 1. The Facebook reader

- Reads the HTML and JSON formats into one plain list: each post has its time, text, photos, videos and link. Each photo or video has its time and album.
- It finds posts by layout, so a new Facebook export doesn't break it. JSON text gets Facebook's broken accents fixed ("Ã©" back to "é").
- Runs inside the page:
  - The browser's own HTML reader parses Facebook's pages.
  - The person picks the folder, or drops it on the window. This works in both the desktop app and the browser version.
  - It needs no new server rights.
- **Test backups:** made-up exports in both formats for Maya Okafor, the demo person, with made-up text, generated pictures and one tiny video. Ali's real backup never goes in the repo.

### 2. Days with several posts (the saved file)

- New optional fields on a memory:
  - `posts`: each post's time, text, link, photos and videos.
  - `source`: where it came from, for example Facebook and the day.
- The post text is also copied into the memory's notes. LifeLine's search finds it, and older versions still show the words.
- The loader checks and repairs the new fields, as it does all the others.
- **Importing again** (for example a newer backup a year later) adds only posts that aren't in yet, into the right day.

### 3. Videos in LifeLine

- The server stores videos alongside photos and plays them with seeking (range requests).
  - Large files are streamed to disk, never held whole in memory.
  - The security policy allows video from LifeLine itself only.
- A still picture taken from each video (made in the page) is used on the bar and in the card, with a play mark. Videos play inside the card.
- **Backups** include the videos that are in use. With videos, a backup can pass the 4 GB limit of a plain zip file, so backups need the larger zip format (ZIP64) or a clear message.
- Moving the memories folder carries the videos along.

### 4. Crowded layers on the timeline

- Build the look Ali chose in step 0. LifeLine already has a "folded" layer (one row). That is the starting point: no stacking into hundreds of rows, and labels only when there's room.
- Also the Whole life strip and Snapshot.
- Check speed with the demo plus 3,600 imported memories. The goal is to stay within today's figures (a scroll step under about 35 ms).

### 5. The guided import

- Opens from ⋯ → Import from Facebook…. An empty timeline also mentions it.
- The steps are from the chosen design. Photos and videos are copied one by one with progress ("Copying photo 1,234 of 3,887…").
  - Closing midway asks first, as photo import does today.
  - Cancelling leaves nothing half-made on the timeline.
- The whole import is one Undo step. The finish message offers "Show me".
- The first-run tour isn't changed. Help → Tips gets a line about the import.

### 6. Checking it

- New `import` check in `npm test`:
  - Both test backups are read, giving the right number of posts and days.
  - A day with three posts shows three posts.
  - Videos are saved, play and go into a backup.
  - Importing twice adds nothing new, and Undo removes the whole import.
- Run the import on Ali's real backup **into a temporary folder**, never his real timeline. Compare the counts with the table above, time it, and look at the result with Ali.
- Screenshots of every new screen (`screenshot-check` skill). Codex (Astra) reviews the saving and video code for data loss, as with earlier features.

### 7. Release as 1.8.0

New feature, so the MINOR number goes up. Also:

- a CHANGELOG entry
- What's new
- the README (new screenshots with Maya's made-up posts)
- `docs/ARCHITECTURE.md`
- the `desktop-release` skill

## Risks to keep in view

- **Older versions:** opening the timeline in LifeLine 1.7 or older and making a change would drop the post lists and videos. The post words stay in the notes. Automatic updates make this unlikely; it goes in the release notes.
- **Size:** about 2.5 GB more in the memories folder for this backup. Before copying, the guided import says how much space it needs and checks there is enough.
- **Facebook changes its export:** the layout-based reader and the two test backups limit the damage. A real backup that reads badly should say so plainly, never import half silently.
- **Time:** copying 3,900 photos and making their thumbnails takes a few minutes. It must stay responsive and show progress.

## Later (not in this feature)

- Opening the .zip files Facebook sends directly, even when they come in several parts.
- Instagram, which uses almost the same format, then other services.

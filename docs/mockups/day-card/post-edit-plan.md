# Day sheet: edit and delete one post (plan)

*11 December 2026. New screen inside the recorded direction ("the diary page"), design-devibify step 3.*

## Task walkthrough

Ali opens 13 Dec 2014 on the "Facebook posts" layer. The sheet shows four posts. In each post's margin, under the time and kind, sit two quiet controls, a pencil ("Edit") and a bin ("Delete"), in the muted ink; they darken when the pointer or keyboard is on that post.

- **Delete:** he clicks the bin on the 9:05 pm post. It disappears from the page at once, with its own photos and videos; the sub-line now says "3 posts from Facebook" and a toast says "Deleted the 9:05 pm post" with Undo. Undo (or Ctrl+Z) brings it back. Deleting the last post of a day removes the day (the sheet closes, as when a memory is deleted). A later import of December 2014 skips that post and says how many it skipped.
- **Edit:** he clicks the pencil on the 2:14 pm post. The memory form opens beside the sheet as "Edit post", holding only Photos and videos and the "More details" fields (colour code, place, people, tags, links, linked memories), always open. No title, dates, notes or layer. Picking "Family" makes a dot and "Family" appear in that post's margin at once; adding "Sam" shows a chip line under the post. Everything saves as he goes, and the whole edit is one Undo step. "Delete post" sits at the bottom left, where "Delete" is in the memory form.

## Three lines

- **Layout:** unchanged sheet; the per-post controls live in the margin (the signature element), so the words keep the full column. Details (people, tags, linked memories) are one quiet line under the post, like the caption line.
- **Signature element:** the diary margin gains the post's colour-code dot beside the time, and the two controls under the kind.
- **Live response:** every pick in the form redraws that post in the sheet at once (the sheet already follows edits); delete removes the row and the toast offers Undo.

## Data model (all new fields optional, left out when empty)

- On each post (`ev.posts[]`): `colorId`, `people[]` (person ids), `tags[]`, `related[]` (memory ids), and the existing `place` and `links` (now editable). The loader checks them like the day-level ones (ids re-mapped, unknown ones dropped, tags cleaned, related never pointing at its own day).
- Top level: `removedImports: { posts: [post keys], media: [picture keys] }`. A deleted post's key goes in `posts`; a picture removed by hand from an imported day goes in `media`. A later import never brings either back (`plan()` skips them and counts them). Left out of the file while both are empty.
- Pictures stay on the day (`ev.photos`, `ev.videos`) with the post pointing at them, as today. A picture added in "Edit post" is stored on the day and listed in the post; one removed leaves the day unless another post still shows it.
- No "Own fill colour" for a post: a post is not drawn on the timeline by itself, so there is nothing to fill. Colour codes only.

## How the day reads its posts

A day counts as matching when the day itself or any of its posts does:
- Colour-code highlight and counts, People and Tags filters and counts, the People and Tags lists, Play with a filter: day-level values plus every post's.
- The timeline dot's colour badge: the day's own code, else the first coloured post's (by time).
- Search: post people names, tags and colour-code names as well as the words.
- Map: the day's own place, plus every post place that has map coordinates; a day with two places shows under both pins.
- Linked memories: links stored on a post count for the day both ways (the other memory's card lists the day).
- Days imported earlier that already carry day-level people, tags, colour or place keep them: they still count everywhere above, and the sheet shows them in "Added by you".

## Photos-layer days

They have no post records: their groups are made from album names on the fly. So the controls are day-level: the header keeps one button, "Edit pictures and details", which opens the same short form for the whole day (pictures and More details, no title, dates or notes). Per-group editing would need a saved group, which doesn't exist.

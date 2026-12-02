# TikTok · the Fée collection

The film: `social-kit/tiktok/fae-film.mp4` (15.5 s, sound effects, no music). It stays on your computer; videos are never committed.
Cover image: `social-kit/tiktok/fae-cover.jpg`.

## What happens
1. **0–1.5 s, the hook:** a moss-green wax seal slams onto vellum (thud), cracks (snap), the vellum splits and gold fairy dust bursts out (chime).
2. **1.5–6.5 s:** Clair de Lune, fireflies drifting, slow push onto the names.
3. **6.5–10.5 s:** quick cuts with sparkles: Jardin des Fées, La Forêt Enchantée, Lys & Lavande.
4. **10.5–13.4 s:** the welcome card tied to a gold chair.
5. **13.4–15.5 s:** Lettres de Manam.

## Caption
> she said the invitations had to feel like a fairytale… so we sealed them with moonlight 🌙✨
> the Fée collection · ferns, fireflies & lily of the valley · your words, live preview, link in bio

## Hashtags (pick 5–8)
```
#fairytalewedding #enchantedforest #weddinginvitations #weddingtok #bridetok #cottagecorewedding #fairycore #waxseal
```
```
#botanicalwedding #forestwedding #whimsicalwedding #weddingstationery #moonlitwedding #luxurywedding #bridetobe #engaged
```

## Add a real reaction to the front (strongly recommended)
TikTok rewards a human face in the first second. Film a friend (or yourself) receiving the box:
- **Vertical, daylight by a window, phone at chest height.** No talking needed.
- Start filming **already mid-moment**: she lifts the vellum invitation out of the box, gasps, hand over mouth, squeals, little jump or spins with it, hugs it to her chest.
- 5–10 seconds is plenty. The best 3 seconds get used.

Then run (put the clip's path in place of the example):
```bash
REACTION=~/Desktop/reaction.mov npm run tiktok:fae
```
If the best moment starts later in the clip, add the second it starts at:
```bash
REACTION=~/Desktop/reaction.mov REACTION_START=2.5 npm run tiktok:fae
```
Her clip plays first (with its own sound), then the seal slams and the film continues.

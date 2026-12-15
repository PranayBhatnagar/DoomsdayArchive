# DOOMSDAY ARCHIVE — the Latverian Chrono-Engine

## Problem statement
How might we make tracking the MCU feel like walking into Doctor Doom's war room the night before *Avengers: Doomsday*, rather than ticking boxes on a list?

## Divergent pass (7 variations)
| Lens | Idea | Verdict |
|---|---|---|
| 10x | **Time Helix**: the 55 titles become glowing monoliths on a 3D spiral of time. Scrolling flies the camera through the years. | ✅ Core. It's the timeline itself, so it's the first thing people see and it's different from the original. |
| Combination | **Incursion toggle**: story order and release order are two helices. Switching makes them collide and the monoliths fly to their new places. | ✅ A feature the original doesn't have, and it looks great. |
| Inversion | **The site watches you**: Doom reads your progress and delivers a *Verdict* (rank and insult) plus a shareable *Decree* card. | ✅ Unique and makes people want to share. |
| Expert lens | **Character Constellation**: 105 characters as stars, grouped by affiliation, linked by who appears with whom. | ✅ Turns the roster into something to explore. |
| Combination | **Stone Forge**: six Infinity Stones orbit a forge ring. Click one to see its holders in order. | ✅ |
| Constraint removal | A fully voiced Doom AI using an LLM | ❌ Needs a key, costs money, unpredictable. Use authored lines instead. |
| Simplification | One long scroll film with no 3D | ❌ That's what the original already is. |

## Recommended direction
One "war room operating system" look across the whole site: Latverian green-black, gunmetal panels, gold trim and emerald arcane glow. Every page is a *dossier*.

The signature moments:
1. Time Helix home with the Incursion toggle
2. Character Constellation
3. Stone Forge
4. Doomsday Clock: a countdown built from rotating rune rings
5. Doom's Verdict and Decree card
6. "Summon" command palette (Ctrl/⌘+K) to search everything
7. An ambient synth drone and runic cursor trail you can turn on and off

All original content is kept: titles, characters, guides, planner, events, stones, theories, quiz, comics, shop and the Doom page.

## Key assumptions to validate
- [ ] The 3D runs at 60 fps on a mid-range laptop. Test: the Chrome performance panel on the helix, capping pixel ratio at 1.75.
- [ ] People can still find a title fast inside a 3D scene. Test: every 3D view also has a list view and Summon search.
- [ ] The Doom voice stays fun and doesn't get tiring. Test: lines rotate and the sound starts off.

## MVP scope
- **In:** all content pages and data; the helix, constellation, forge and clock in 3D; watched tracking (on the device, plus sync to the server by device ID); planner, quiz scoring, verdict and theory submissions run on FastAPI.
- **Out:** accounts, payments, admin CMS.

## Not doing (and why)
- **Logins:** a device ID with sync is enough to follow your progress.
- **LLM-generated Doom:** cost and unpredictability. Authored lines are tighter.
- **Shop checkout:** we only link out, like the original.
- **Heavy GLTF models:** everything is procedural geometry and shaders, so there are no asset licences and loading stays fast.

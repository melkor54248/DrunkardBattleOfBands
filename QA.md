# Drunkard QA and release record

Date: 2026-12-14. Build: 1.1.0. Owner: assistant, initial engineering/QA.
Decision: ready for local prototype playtesting, not a certified commercial release.

## Automated evidence

`npm test` passes 29 tests under Node 26.13.0; project runtime floor is Node 18.
Node 18 itself was not available/tested during this run.

| GDD criteria | Coverage | Result |
|---|---|---|
| C1 | Facing, lane misses, normalized movement, arena/belt clamps, delta validation | Pass |
| C2-C3 | Three-hit finisher damage, heavy multi-hit, attack cooldown, jump damage | Pass |
| C4 | Dodge timing/distance/invulnerability; jump evasion and one jump per press | Pass |
| C5 | Full-Hype requirement, radial rear hit, knockback, consumption and hit recharge | Pass |
| C6 | Snapshot windups, lane evasion, damage grace, boss radial hit and interruption | Pass |
| C7-C8 | All eight waves / 27 opponents, locked gates, next-arena healing, pickups, final victory | Pass |
| C9 | Multiplier, streak timeout, dead-target scoring, versioned save round trip | Pass |
| C10 | Defeat is terminal; simulation freezes afterward | Pass |
| C11-C12 | Volume/schema validation, corrupt/unknown saves, quota failure warnings, named key actions | Pass |
| C13 | All hero IDs/stats; four complete campaigns driven only by legal movement/combat actions | Pass |
| C14 | All five distinct assists, forward-lane filtering, shared cooldown, finite charges, gate refill, terminal-state rejection, buff expiration | Pass |

The full-campaign bot reads state for targeting but changes the game only through
`step` actions: no health resets, forced kills, skipped arenas, or modified stats.
A separate progression test isolates gate and win logic with controlled setups.

## Browser checks

Integrated VS Code browser: Electron 43.7.7 / Chromium 150.0.7871.250 on Windows.
Checked development modules and the generated standalone HTML.

| Preconditions / action | Expected observation | Result |
|---|---|---|
| Open menu, choose member | Four cards, supplied photo loaded, selection reflects chosen card | Pass |
| Select bassist / start | SAVVAS, 180/180 health | Pass |
| Select bandana guitarist / start | JOHN, 130/130 health | Pass in 1.0; renamed roster covered in 1.1 |
| Hold movement and strike | Fighters engage, score increases, next wave spawns | Pass |
| Fill Hype, rapidly tap E | WALL OF DEATH appears; Hype is spent and targets are hit | Pass |
| Pause, open settings, adjust music and reduced motion, return | Combat remains paused; settings persist in schema v1 | Pass |
| Resume via Escape | Canvas regains focus and combat resumes | Pass |
| Remain idle against enemies | Defeat screen and run statistics appear | Pass |
| Replay defeat | Same hero; full health, wave one, score reset | Pass |
| Dispatch focus loss | Held inputs clear and pause screen appears | Pass |
| 390x844 viewport, choose drummer | All cards/start reachable by panel scrolling; no horizontal page overflow | Pass |
| Mobile-layout pointer movement and strike | Touch controls visible during play, health/score update; pause hides them | Pass |
| Load release HTML | Embedded photo loads, four heroes available; no external runtime asset requests | Pass |
| Open final release directly with file://, visit help/credits, start guitarist and attack | Offline menus, character selection, combat scoring, and pause work without a server | Pass |
| Initialize Web Audio after interaction | Running context, master/music/effects buses, no audio warnings | Pass |
| Observe gameplay JavaScript errors / rejections | No errors captured during keyboard play and menu checks | Pass |
| Inspect selection and gameplay screenshots | Detailed illustrated faces, instruments, outfits, shaded venues, and named roster replace initial block figures | Pass in 1.1 |
| Render every hero in light/heavy/special poses with numeric Canvas-method guards | No nonfinite coordinates, including string hero IDs | Pass in 1.1 |
| Render all four faction venues | Four distinct pixel signatures; screenshot confirms mirrorball, city windows, equalizers/decks, velvet curtains | Pass in 1.1 |
| Rapid keyboard assist 1/2 and pointer-click each of five ally buttons in fresh runs | Correct announcement, charge marked used, shared cooldown shown | Pass in 1.1 |
| Compare ally panel and stage bounds | Ally buttons below stage, never occluding HUD | Pass in 1.1 |
| Final 1.1 standalone HTML, 390x844 light theme, choose John and call Motörhead by pointer | JOHN, timed Overdrive, touch controls visible, no horizontal overflow or captured JavaScript errors | Pass |
| Final 1.1 standalone HTML, desktop dark theme, choose Savvas and move/attack | SAVVAS, correct faction, cropped HUD photo, illustrated scene and combat | Pass |

A browser-response instrumentation attempt for a read-only campaign probe
timed out in the automation bridge and was removed. It did not modify project
files. Full win progression is covered in Node; a human full-campaign win-screen
playthrough remains on the checklist below.

## Performance sample

CPU-side Canvas draw submission after backdrop warm-up, 120 frames at logical
1280x720 with ten fighters (more than shipped encounters), reduced motion enabled:
median 1.3 ms, p95 6.6 ms in the integrated browser with the new detailed art.
This does not measure GPU
completion, display frame pacing, or low-end phone performance.
Runtime caps DPR at 2 and transient effects at 100. No asset network payload
after release HTML load. Standalone build is approximately 944 KiB, including
embedded photo crops; no paid or externally generated assets were used.

## Release gates

| Gate | State | Owner / follow-up |
|---|---|---|
| Deterministic suite passes | Pass | Engineering |
| Offline build generated and browser boots | Pass | Engineering |
| Keyboard and mobile-layout pointer combat | Pass | QA |
| Persistent preferences and failure paths | Pass | QA |
| Human full campaign, difficulty, and sound quality | Pending external playtest | User / band |
| Real multitouch phone, Safari, Firefox, gamepad | Not certified; gamepad explicitly out of scope | Future platform QA |
| Final animated likenesses and licensed recordings | Out of scope; procedural placeholders intentionally ship | Art/audio |

## Manual checklist

- [ ] Win a full campaign with every member; review final score and replay.
- [ ] Listen to music/SFX on headphones and speakers at safe volume.
- [ ] Confirm each member's nickname and stylized likeness with the band.
- [ ] Test simultaneous movement/attack on real Android and iOS touchscreens.
- [ ] Test tab switching, external keyboard, and rotation on a phone.
- [ ] Test reduced motion, keyboard-only menus, and high-zoom readability.
- [ ] Check Chrome, Firefox, and Safari; validate storage-disabled warnings.
- [ ] Rebuild and repeat smoke checks after replacing art/audio or changing balance.

Deployment is optional: host the generated HTML on any static host. No cloud
resources were provisioned. Rollback is replacing the deployed HTML with the
previous tested build.

# Drunkard technical design

## Ownership and sources of truth

The assistant owns design, implementation, and initial QA in this small project.
[GDD.md](GDD.md) owns player rules; this document owns technical boundaries.
The next responsible role is the user as playtester and balance reviewer.

## Architecture

Zero runtime dependencies; native ES modules and Canvas 2D. No framework is
necessary for fewer than 12 concurrent fighters. Node 18+ provides development
server, deterministic tests, and an offline single-HTML build. No CDN calls,
analytics, cookies, external fonts, paid generation, or backend.

| Module | Interface / responsibility | Persisted data |
|---|---|---|
| config | Arena and fighter tuning, coordinate constants | None |
| simulation | createGame, step, attack; sole writer of campaign/fighter state; emits presentation events | None |
| input | Named actions from keyboard and multi-pointer buttons; release on focus loss | None |
| renderer | Reads simulation, paints depth-sorted world and effects; CSS-token palette; no gameplay mutation | None |
| audio | User-gesture unlock, master/music/effects buses, procedural tracks and cues | None |
| save | Versioned schema validation and explicit storage warnings | Best score, volumes, mute, reduced motion |
| main | Owns DOM screens, fixed-step loop, audio/event routing, focus and persistence | Calls save only |

State: menu / select / playing / paused / settings / help / credits / won / lost.
Only main changes screen state; simulation runs only while playing. Settings
records a return screen so closing never accidentally resumes combat.
The selection screen maps the supplied band photo, left to right, to four
photo-inspired illustrated heroes: Orestis, Sakis, Savvas, John.
Config owns their stats, names, and visual traits.
Replays preserve the selected member; restarting the page resets the selection.
Input buffers action taps for 120 ms to avoid losing presses between frames.
Holding strike repeats combos; jump requires a new press after landing.
60 Hz simulation, accumulator capped at 0.1 seconds to prevent catch-up spirals.
Frame order: sample named actions, step simulation, drain events, render, update HUD.
Renderer coordinates use a 1280x720 logical canvas and a capped 2x backing
resolution fitted to available CSS size. Simulation positions refer to ground
contact; jumps affect rendering and vulnerability, not depth alignment.

## Combat and content

Fighters hold world x, belt y, facing, health, cooldowns, knockback, stun, attack
pose, and jump timer. Attacks resolve once per activation, one hit per target.
Enemy windups snapshot their attack direction and center, allowing players to
evade rather than being followed by instant damage. Hype and score are bounded;
dead actors are removed after the update pass. Event/particle counts are capped.
Enemies separate in depth to avoid exact stacking.

Simulation also owns five per-arena assist charges, a shared five-second cooldown,
and the timed Overdrive buff. `summonAssist(game,index)` checks readiness, applies
one distinct ability, and emits an `assist` event. Both named input actions
`assist1` through `assist5` and keyboard activation of native assist buttons reach
that interface. Pointer controls are outside the stage so they never occlude the HUD.

Rendering uses outlined curved anatomy, layered material gradients, articulated
limbs, pose-dependent instruments, and token-derived skin/leather/metal tones.
All coordinates remain logical ground-contact coordinates; collision reach did
not change with the art. Background geometry and texture are cached once per
arena in an offscreen canvas. Beams, motes, actors, and impact trails composite
over the cache. Four genres select distinct scenery and enemy costume families.
High-DPI portrait canvases render the same fighter artwork. A previous string-ID
walk-phase expression could produce nonfinite coordinates; phases now use a
numeric member index, and the browser pass checks every hero and attack pose.

Campaign state holds arena index, wave index, active opponents, clear state, and
exit gate. Enemies spawn inside the current arena; no combatant can be knocked
outside it. Dead-enemy drops and round heals keep the short campaign recoverable.
Boss slam uses a radius test and a distinct visible telegraph.

## Storage and failure modes

Key: `drunkard-save-v1`. Schema v1 contains finite nonnegative integer best score,
master/music/effects volumes in [0,1], mute and reducedMotion booleans. Missing
saves use defaults. Malformed/unknown schemas display a warning and use defaults;
data is not overwritten merely by reading it. Write failures display a warning
and preserve the in-memory session. No campaign checkpoint is promised.

AudioContext failures warn visibly and leave gameplay available; no
success-shaped audio fallback. Autoplay unlock happens only on a user gesture.
Pause suspends music sequencing; audio scheduling does not run in background.

## Milestones, dependencies, and risks

| Milestone | Owner | Dependency | Exit gate |
|---|---|---|---|
| Design | Design/technical lead | User brief | Concrete GDD and technical boundaries written |
| First playable | Gameplay/UI engineering | Design | All combat verbs, one wave and UI flow work |
| Content complete | Engineering/art/audio | First playable | Four genre arenas, five allies, boss, audio, save, all screens connected |
| Release candidate | QA/release | Content complete | Unit tests/build/browser smoke; documented limitations |

| Risk | Probability / impact | Mitigation / owner |
|---|---|---|
| Unfair crowd overlap | Medium / high | Telegraph, invulnerability, separation, area attacks; gameplay |
| Audio blocked | Medium / medium | Gesture unlock, visible errors, independent gameplay; audio |
| Mobile rendering cost | Medium / medium | Capped DPR, effects and enemies; renderer |
| Storage disabled | Low / low | Visible warning and in-memory progress; platform |
| Subjective balance | Medium / medium | Deterministic encounter tests plus human playtest; QA |

## Performance and validation

Targets, not universal hardware claims: 60 fps / 16.7 ms at 1280x720 on a modern
desktop; simulation <2 ms, renderer <10 ms, UI/audio <4 ms. Fewer than 12 fighters,
100 transient particles, 30 floating labels, no external asset payload. Render
benchmark must state the browser used; low-end phone certification is deferred
until real hardware is available. Revisit framework choice only if content or
draw load exceeds these caps.

Node tests cover directional/lane damage, combos, multi-hit crowd control,
invulnerability, dodge cooldown, enemy windups, boss attacks, progression,
win/loss, save validation/failures, and input mapping. Browser pass covers actual
boot/input, menus, pause, persistence, audio graph, responsive UI, no console
errors, and build equivalence. [QA.md](QA.md) records evidence and manual checks.
Build copies no source maps or test hooks: dist/index.html embeds runtime modules,
CSS and procedural assets. Serve dist with any static HTTP host.

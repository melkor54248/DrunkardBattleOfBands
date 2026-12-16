# Drunkard technical design

## Ownership and sources of truth

The assistant owns design, implementation, and initial QA in this small project.
[GDD.md](GDD.md) owns player rules; this document owns technical boundaries.
The next responsible role is the user as playtester and balance reviewer.

## Architecture

Zero runtime dependencies; native ES modules and Canvas 2D. No framework is
necessary for fewer than 12 concurrent fighters. Node 18+ provides development
server, deterministic tests, and an offline single-HTML build. No CDN calls,
analytics, cookies, external fonts, runtime AI generation, or backend.
Paid asset authoring is an offline step; no provider credentials are shipped.

| Module | Interface / responsibility | Persisted data |
|---|---|---|
| config | Arena and fighter tuning, coordinate constants | None |
| animation | Pure pose sampling, move timing, two-bone arm/leg solving, instrument anchors and preview framing | None |
| sprite-data / villain-data | Generated atlas layouts, ground pivots, frame names and content bounds | None |
| sprites | Shared image loader, arena-scoped villain-bank swaps/cancellation, named role mapping and frame drawing | None |
| assist-data / assists | Generated guest layouts; simulation-owned guest target roster, movement phases, contact schedules and pure pose sampling | None |
| simulation | createGame, step, attack; sole writer of campaign/fighter state; emits presentation events | None |
| input | Named keyboard/multi-pointer actions, sliding eight-way pad, source-owned tap buffers and pointer-capture cleanup | None |
| intro | Stable comic panel IDs, image URLs, locations, narration, speaker/text lines, alt descriptions and pure navigation | None |
| encores | Four two-panel victory/travel chapters and pure campaign-progress-to-chapter routing | None |
| renderer | Reads simulation, paints depth-sorted world and effects; CSS-token palette; no gameplay mutation | None |
| audio | User-gesture unlock, master/music/effects buses, procedural tracks and cues | None |
| save | Versioned schema validation and explicit storage warnings | Best score, volumes, mute, reduced motion |
| main | Owns DOM screens, fixed-step loop, audio/event routing, focus and persistence | Calls save only |

State: menu / intro / select / playing / paused / loading / settings / help / credits / won / lost.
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

## Graphic-novel intro

`src/intro.js` owns six ordered records: `id`, `url`, `location`, `title`,
`caption`, `lines[{speaker,text}]`, and `alt`. `introNavigation(index, action, panelCount)`
validates state, clamps Back and returns completion on final Next or Skip.
Main owns DOM rendering, screen transitions and a page-session completion flag.
No timers advance story text, no save-schema change, and no simulation is created
until HIT THE STAGE. Returning to the menu after completion skips repeated
reading; selection exposes a restart-from-panel-one replay control.

Narration/balloons use `textContent`, semantic headings/blockquote elements and
an explicitly focused article. Next/Back/Skip are native 44-pixel-minimum buttons.
Arrow keys turn one page per non-repeated press; Escape skips. Hidden gameplay
input is inactive. Portrait scrolls the panel, short landscape scrolls a focusable
text region while keeping the entire image fitted and navigation outside it.
CSS root screen state fits the dynamic viewport and safe areas. OS or saved
reduced-motion disables the short reveal; there is no auto-pan, strobe or reading
deadline. Existing user-gesture audio unlock and menu riff cover the comic;
no narration or additional audio service was generated.

Art loads separately from required fighter atlases, one displayed panel at a
time. A monotonically increasing request ID ignores late results after rapid
navigation. Current-panel load errors/invalid dimensions display an explicit
warning plus an inline status; story text, Next and Skip remain available.
This optional presentation failure must not disable HIT THE STAGE.

`tools/process-intro.py` preserves original/repaired provider PNGs and receipts,
downsizes accepted art to width 1024 with Lanczos (aspect preserved, no crop),
and records source/derived SHA-256, processing and review in the existing raster
manifest. Four source panels use v2 cleanup; office/entrance use v1. Runtime
PNGs are 1024x572 because the provider's 1K landscape is 1376x768, slightly wider
than exact 16:9. Use contain, not stretch. Six panels have separate limits of
12 MiB encoded / 32 MiB decoded RGBA; character atlas limits remain unchanged.
The build inlines accepted images from both families, compiles the assembled
module namespace and embeds no source/provenance/credential requests.

### Venue concert/travel chapters

`encores.js` exports `ENCORE_CHAPTERS` and pure `encoreForProgress(previousArena,game)`.
The fixed-step loop snapshots arena before `step`; after draining events it
chooses the completed venue's chapter on an arena increment or final `won`.
Normal waves/clear-without-exiting return no chapter. No simulation/combat
balance changes were needed. The existing final-win score is persisted at
chapter entry, with ordinary result formatting after chapter completion.

The same `intro-screen` viewer now accepts either the six opening panels or a
two-panel chapter. Main owns selected panels, chapter/run identity and a
focus-loss flag. Stable chapter data identifies its source arena and next arena
(null for final results); no arbitrary string callbacks or persisted progress.
Opening completion still goes to selection; chapter completion/Skip loads the
already-advanced venue, or shows terminal results. Returning home invalidates
the story/image context; the next start has a fresh campaign. A skipped opening
does not disable later concert chapters.

`show('intro')` clears input/captures, hides combat controls/HUD and stops steps.
During campaign comics the renderer must NOT draw `game`: new-venue actors may
already exist while their atlas bank still belongs to the old venue. The viewer
alone paints the current picture. Art loads are not combat dependencies; failures
show inline/banner diagnostics while text/Next/Skip stay usable. On page turns/
exit, image handlers and sources are released, request IDs invalidate late
callbacks and only the comic's own warning is cleared. Old images cannot
replace a new panel or surface a stale error after abandonment.

Before Next/Skip starts venue loading, focus/visibility/orientation loss is
carried into its pause-on-ready flag. Retry preserves that flag. Story Back/
Next never mutates HP, Hype, alliance charges, score, enemy snapshots or arena
index; the initial gate transition already performed its one heal/refill.
The final comic cannot call `step` again or award a second win bonus.

`tools/process-intro.py --encores` reuses exactly the opening's opaque RGB/
Lanczos/no-crop pipeline, selecting eight accepted sources into the `encore`
manifest family under `generated/encores`. Intro and other families are retained.
Limits for the eight new pictures are16MiB encoded /40MiB decoded if all held;
runtime owns one current comic image at a time. Character-bank estimates remain
unchanged and exclude comic/browser/GPU/string storage. The standalone HTML
grows to roughly38MiB because all pictures remain embedded for file:// play.

## Touch input and responsive play

`Input` owns every gameplay button, including native keyboard/assistive clicks
on allies. Main does not invoke assists through a second click pathway. Movement
buttons declare one or two named actions; simulation remains responsible for
diagonal normalization, attack timing, Hype, cooldowns and assist charges.

Each pointer records its capture owner, current button, movement pad and actions.
Sliding hit-tests only inside that same pad, keeping capture on the initial
button. Neutral/outside positions stop movement without triggering nearby attacks.
Pressed visuals derive from all live pointers, so releasing one finger cannot
release another holding the same button. Tap buffers retain the existing 120 ms
window and are source-owned: cancellation discards only that pointer's queue.
Clear removes state before releasing captures to tolerate reentrant lost-capture
events. Window release/cancel also cleans up disabled controls. Gameplay focus
uses `preventScroll`; pause keys work even from a focused native control.

Automatic visibility uses any coarse pointer, `maxTouchPoints`, or width below
1000 CSS pixels. A session-only TOUCH override requires no save-schema change.
Main exposes screen/touch mode through root data attributes; fitted CSS applies
only during active touch play. Portrait uses a control dock, landscape uses side
rails, and both keep the allies reachable without page scrolling. A size-contained
play area fits a 16:9 stage without distorting sprites; dynamic viewport height
and safe-area padding keep browser chrome/notches outside targets.

Resize, capability changes and manual toggles clear held input. Orientation,
blur and hidden-page transitions additionally pause. MOSH and assist readiness
remain derived from simulation state. Node tests use an injected host/document/
clock rather than DOM packages; browser validation separately exercises native
multi-touch and actual Canvas movement/attack frames.

## Combat and content

Fighters hold world x, belt y, facing, health, cooldowns, knockback, stun, action
timeline, distance-driven walk phase, and jump timer. Attacks resolve once per
activation at the contact timestamp, one hit per target.
Enemy windups snapshot their attack direction and center, allowing players to
evade rather than being followed by instant damage. Hype and score are bounded;
dead actors are removed from combat after the update pass, with a separate
bounded list of noncombatant falling bodies lasting 850 ms. Event/particle counts are capped.
Enemies separate in depth to avoid exact stacking.

Simulation also owns five per-arena assist charges, a shared five-second cooldown,
the timed buffs and one temporary guest. `summonAssist(game,index)` checks readiness,
reserves the charge, applies immediate shield/Overdrive if appropriate and creates
a guest. It emits `assist` for callout/audio, not immediate damage. Both named input actions
`assist1` through `assist5` and keyboard activation of native assist buttons reach
that interface. Pointer controls are outside the stage so they never occlude the HUD.

### Guest animation and damage authority

`assists.js` owns `GUEST_MOVES`, `GUEST_TIMING`, `createGuest`, `advanceGuest`
and pure `sampleGuest`. The state is enter -> approach -> attack/recover ->
next target -> exit, or enter -> salute -> exit with no eligible targets.
The call-time nearest-first enemy-ID roster is finite and cannot pick up a new
wave. Approach tracks the current living target position; contact requires
melee distance. Each scheduled strike advances its cursor once, including a
miss, so coarse steps cannot duplicate hits. Simulation's existing `hitEnemy`
remains the only writer of enemy damage, knockback, score/Hype and K.O. rewards.
The simulation wrapper applies Steel Revenants' contact stun and emits `assist-contact`
with target ID, damage and exact frame for verification.

The guest has no collision body, enemy aggro or damageable health. It is
scripted support, not an autonomous party combatant. Normal world pause/loading
stops its simulation clock; gate, player death and victory clear it. A live
guest prevents another summon even if the five-second cooldown has elapsed.
UI signatures include guest index/phase; ON STAGE and ARIA readiness mirror
that state. Buff application remains immediate while attack damage is delayed.

Guest PNGs are drawn as depth-sorted actors, not renderer effects. Frames 1-4
use actual movement distance; attack frames use simulation strike state.
The five real images replace the old translucent Drunkard-avatar flash.
Ashen Requiem's aerial turn is presentation only and returns upright on contact;
reduced motion removes rotation and caps the cosmetic hop at 20px without
changing the timing/data. Contact sparks, hit sounds and shake use existing
damage events; no summon-time camera hit pretends an impact already happened.

`tools/process-assists.py` reuses shared matte/grid/cell/baseline processing,
then uniformly compacts 320px cells to 256px. It keeps all sixteen custom poses,
pivot128,240; renderer scale1.25 restores the 220-unit nominal figure.
Steel Revenants uses repaired v2. Riffstorm uses v1 with recorded punch/kick/exit reuse
and v2 instrument-windup/contact overrides, preserving the carried guitar.
Source/derived hashes, all native sheets and receipts remain retained. Runtime
IDs/PNG names use the fictional alliance identities; immutable native generation
receipts keep historical job names only in source provenance, not shipped UI.

All five guest atlases are 20MiB decoded. `releaseAssistSprites` aborts pending
requests, clears loaded sources/references and replaces the bank. Venue loading
releases guests BEFORE villain old/new overlap, awaits the complete rival swap,
then reloads guests before play. Cancellation/retry invalidates the run request
and guest controller; late loads cannot refill a replacement bank. Startup waits
for guests too, so no visible actor falls back to a fake silhouette.
Live character images peak at 63.75MiB in the final arena; transitional villain
overlap remains 57.8125MiB with guests absent. These estimates exclude comic,
JS strings, browser caches/GPU duplication and framebuffers.

Rendering uses outlined curved anatomy, layered material gradients, articulated
limbs, pose-dependent instruments, and token-derived skin/leather/metal tones.
All coordinates remain logical ground-contact coordinates; collision reach did
not change with the art. Background geometry and texture are cached once per
arena in an offscreen canvas. Beams, motes, actors, and impact trails composite
over the cache. Four genres select distinct scenery and enemy costume families.
High-DPI portrait canvases render the same fighter artwork. Walking advances
from actual ground displacement, not wall-clock time or a cooldown heuristic.
Held input against an arena edge therefore does not produce sliding feet.

## Animation contract and pass findings

The original art had oversized heads, fixed elbow positions, oval hands, a shared
short attack swing, and no contact/recovery timeline. Enemy walking could play
while standing still, damage preceded its visible swing, and K.O. actors vanished.
The 1.2 pass replaces those behaviors with the following explicit contract:

- `MOVES` owns clip names, damage-contact timestamps, duration, and hit envelopes.
  `jab`, `cross`, `kick`, `heavy`, and `special` are non-looping action clips.
  Simulation owns `action.elapsed`, `duration`, `activeAt`, `resolved`, and facing.
  Input immediately begins anticipation; damage and swing/SFX events occur once
  at contact. Overdrive scales contact and total duration by the same factor.
- State priority is knockdown > hurt > dodge > action > enemy windup >
  enemy contact/recovery > jump > movement > idle. Jump height can still affect
  lower-body pose during an aerial attack. Incoming damage and dodge cancel a
  pending action. Enemy contact holds a 300 ms recovery pose.
- `sampleAnimation` is pure. Key poses use fast strike interpolation and eased
  recovery. Leg joints solve from planted feet; idle breath, jump tuck, landing
  compression, leaning dodges, hurt recoil, and a falling/fading K.O. are separate.
  Simulation remains 60 Hz. Selection previews render at 30 Hz.
- `armRig` solves upper arm (39 units), forearm (33), and palm extension (6).
  Wrist orientation derives from elbow-to-wrist direction, not a fixed circle.
  `guitarPoint` applies the exact same tilt/scale/rotation as the rendered guitar.
  Fretting and strumming palms meet those anchors; the attacking hand releases
  on a jab/cross. Heavy attacks hold the neck with both hands. Sticks pass through
  the palms and render before the fingers. Near and far elbows use opposite
  bend directions. The far forearm renders above the torso to avoid detached hands.
- Both shoulder sockets are immutable torso-local joints: back `(-28,-163)` and
  front `(28,-163)`. The torso outline, upper arms, and deltoid contours all use
  those same joints under one body transform. Crosses and heavy swings must not
  move an arm root into the chest to reach a grip. Their hand/weapon key poses
  are authored within the fixed-root arm's reach instead. Far upper-arm geometry
  remains visible over the outfit, with its hand in front of the instrument.
- Shared rig names are hip, knee, foot, shoulder, elbow, wrist, palm. Original
  vector artwork is authored in the renderer; there is no external sprite-sheet
  dependency or asset export step. Every hero and rival uses the same rig contract.
- `previewActor` and `portraitFrame` produce isolated presentation data only;
  they never change live combat. Eight native-button clip selectors have immediate
  feedback and no blocking transitions. The preview can be paused; reduced-motion
  settings pause autoplay without removing gameplay-critical telegraphs.

Regression checks cover sub-contact no-damage, exactly-once impact, moving
targets, interruption, facing locks, scaled timing, stationary cycles, body
expiry, finite poses, and hand-anchor error below 0.01 logical units across the
entire authored clip set. Frame-by-frame raster export and terminal-screen
player death cinematics are deferred; neither is needed by the runtime rig.

## Generated raster integration / version 1.3

Playable heroes now use `src/sprites.js`, not live limb drawing. The procedural
rig is retained for opponents and the explicitly labeled loading preview.
Existing pure rig tests remain useful for that path but do not certify raster
anatomy; generated frames are visually reviewed and pixel-validated separately.

Four 1280x1280 PNGs each contain sixteen real RGBA cells, 320x320 logical pixels,
with pivot `(160,300)` and 220-pixel neutral standing height. `selectSpriteFrame`
reads the same action contact timestamp as simulation, including Overdrive's
scaled timeline. It chooses the authored contact cell exactly when damage
becomes active. Walking reads `walkPhase`; idle breathing is a two-frame loop.
Jump uses its tucked pose plus the existing vertical height; K.O. selects the
prone cell without rotating an already-prone image a second time.
Simulation, lane tests, reach, damage and persistent data are unchanged.

The original hero image bank waits for all four images and validates dimensions. Main disables
start until ready and surfaces failures through the existing warning panel.
Failed art never produces a success-shaped load result. UI previews redraw
once loading finishes. Version 1.4 below extends this to enemy imagery.
The build embeds all four PNGs as data URLs and compiles the assembled runtime.
No CDN or provider endpoint is needed by the deployed/offline game.

`tools/process-sprites.py` is an optional Python/Pillow authoring tool, not a build
dependency. It removes the explicitly requested chroma matte, unmixed edge spill,
and artificial source grid artifacts, isolates padded source cells, uses one
scale per hero, and aligns ground baselines. Source-generated boots truncated by
a grid boundary in three Sakis cells are replaced by the complete generated
neutral lower body; Orestis's two missing-instrument cells use the documented
neutral-background repair source. Every operation and real provider request
is recorded in per-atlas provenance. No additional anatomy is silently painted.
Accepted paths and contracts live in `generated-assets.json`; the processor
generates `src/sprite-data.js`. Reprocessing from preserved sources is deterministic.

Version 1.3 hero-only budgets: decoded atlas pixels at most 32 MiB (actual
four-atlas RGBA payload: 25 MiB); encoded hero PNGs at most 4 MiB. Source/reference images are preserved
but excluded from the shipped single-HTML payload. Generated concepts and sheets
are prototype candidates; provider terms and likeness approval still require
human review before commercial use.

## Generated villains / expanded role roster

The five original faction/boss designs now have eight additional role-specific
characters. `villain-data.js` is generated from accepted records alongside hero
data. `VILLAIN_CAST` maps each genre's grunt to its original design and its rusher/
bruiser to independent `*-rusher` / `*-bruiser` atlases. `VILLAIN_NAMES` owns the
backed display names; `kind === boss` always selects `velvet-king`. Unknown roles/
genres fail explicitly rather than quietly drawing a different faction.

Villain atlases are compact 1280x960 RGBA images with twelve 320x320 cells,
the same `(160,300)` pivot and nominal 220-pixel standing height. Source indices
`0,1,2,3,4,5,6,7,10,11,14,15` retain idle, four-phase walking, short windup/contact,
heavy windup/contact, recoil and K.O. Only useful enemy poses ship. Source
sixteen-pose sheets and real provider provenance remain preserved.

`SpriteBank(createImage,registry).load(signal)` validates each image and can
abort pending requests. `ArenaSpriteBank` wraps complete villain banks: it
deduplicates same-genre requests, retains the old complete bank while a candidate
loads, atomically commits a successful cast, then clears old sources/references.
Failure rejects explicitly, cancels remaining partial loads, and permits retry
with a fresh candidate. Superseding/cancelling aborts old requests so late
completion cannot overwrite a newer cast.

Startup waits for four heroes plus Disco's three designs. After `step` changes
the arena, main immediately enters `loading`, clears input, stops subsequent
simulation steps and skips drawing the not-yet-ready new world. A successful
cast resumes play, or pause if focus/orientation changed while loading. Failure
keeps the game frozen with named warning/Retry/Menu. Leaving for the menu
invalidates the run request and cancels pending loads; starting over reloads
Disco when necessary. No combat state is serialized or advanced during loading.

The self-contained build embeds all twenty-two character atlases and optional
comic PNGs. Source HTTP requests are per arena; the offline file still contains
the entire encoded catalog. Arena loading reduces application-held decoded
images, not that file's download/JS-string storage. No provider key or runtime
generation is introduced.

Villain frame priority is death > recoil > windup > contact/recovery > movement >
idle. Grunts/rushers use cells 6/7; bruisers and the boss use 8/9. Contact begins
when simulation ends windup and sets recovery, exactly when damage is tested.
Death uses hurt then a pre-drawn prone cell without extra rotation. Width scales
and idle pacing distinguish roles; ground-driven walking and all gameplay stats
remain unchanged. Backed role labels and a clamped boss header preserve readability.

The existing authoring tool's `--villains` / `--villain` mode reuses matte removal,
source isolation, scale normalization and provenance writing, then compacts
selected cells. EDM gains a recorded one-pixel neutral contrast rim; it changes
presentation only. Reprocessing does not regenerate or spend on AI.

The hero/rival subset has 220 cells: 64 hero and 156 villain. It measures 85.9375 MiB
decoded RGBA-equivalent / approximately 8.42 MiB encoded PNG. Catalog-only checks
allow 96 MiB decoded / 12 MiB encoded; they do not imply all art is resident.
Before guest loading, heroes plus one cast use
39.0625 MiB (43.75 final), and even an old/new venue overlap peaks at 57.8125 MiB.
These exclude comic art, JS strings, browser caches/GPU duplication and are not
a universal low-end phone memory guarantee. The five guest atlases add80 cells
and20MiB catalog pixels, for300 cells /105.9375MiB across all source families;
they are not retained during venue-bank overlap. A renderer smoke pass covers
every faction, each role label, and both boss attack phases; Node tests validate
the actual pixels, generated metadata and primary-source hashes.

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
CSS, generated character PNGs, and procedural venue/audio assets. Serve dist with any static HTTP host.

# Drunkard technical design

## Current-room background artwork / issue15

background-art-data.js maps all twelve canonical arena:area keys to1480x720
opaque JPEGs. background-art.js owns one ready image or one pending request:
same-key loads deduplicate, dimensions are checked before activation, invalid/
failed loads reject explicitly, supersession/menu cancellation clears image
sources and rejects pending work, and obsolete callbacks cannot activate.
get rejects missing/wrong-room state instead of silently presenting fallback
art as a successfully loaded gameplay scene.

Main releases the previous background and procedural canvas cache BEFORE rival
bank overlap. After the new rival bank becomes current, it loads the room
background, then existing stage/guest art, under the existing request/run token
and frozen loading/Retry/Menu UX. Focus loss retains the existing deliberate
resume policy. Menu/selection with no game releases the ready image. Guest
loading uses the same bounded flow. No background operation calls simulation
step, saves a checkpoint, awards score or records a result.

Renderer draws the ready JPEG at the same clamped local-camera offset as the
original scene, without creating another full-room canvas cache. The old
procedural renderer remains for non-game menu presentation and before/after
reviews, not for successful gameplay loading. Generated rooms use reduced
beam opacity so painterly detail and enemy warnings remain readable; optional
existing effects freeze under Reduced Motion. Canvas DPR/backing limits and
fullscreen aspect containment are unchanged.

Source PNGs1376x768 are preserved with hashes. Each provenance sidecar records
the real provider/model/prompt/seed/request, source and output hashes, exact
architecture/floor crops and independently uniform scales, quiet floor
darkening and a narrow24px seam blend. The generated loading-dock wall lettering
was removed by cloning an adjacent same-wall brick band; the rejected second
pilot with unwanted marquee text is not imported. The first assembled pilot
direction was owner-approved before generating the remaining eleven.

JPEG quality78 with4:4:4 sampling yields2,123,406encoded bytes total; measured
PSNR versus the lossless compositions is at least36.803dB. Both layers scale
uniformly; physics comes entirely from existing gameplay definitions.
Generated-assets manifest includes accepted JPEGs as opaque decorative assets;
build.js now embeds JPEG MIME correctly alongside existing PNG assets. Original
sources and review sheets are tracked but not embedded.

One owned decoded background =4,262,400bytes (about4.065MiB). Ready
heroes/drinks/current rivals/stage/one guest/background peak56,855,040bytes
(54.221MiB). Arbitrary old/new rival overlap peaks65,568,768bytes (62.531MiB),
with stage/guest/background/procedural caches released first. Both remain under
64MiB. These are owned decoded-art bounds, not total browser process memory;
canvas backing, audio, comic presentation and browser internals remain separate.
Offline HTML remains under67,108,864bytes; no new runtime dependency or service.

## Optional fullscreen / issue14

`fullscreen.js` owns the standard Fullscreen API, not simulation or persistence.
The requested element is `#app`, which contains the header, leader HUD, canvas,
all screen overlays, touch controls and alliance controls. Capability requires
fullscreenEnabled, requestFullscreen and exitFullscreen; unsupported/policy-
restricted environments expose a working Fullscreen Help control and notice.
No video-only WebKit API or CSS pseudo-fullscreen fallback is claimed.

The original native button click calls the API synchronously before awaiting
its promise, preserving user activation. A pending gate disables duplicate
requests and prevents game/controller resume while the request is unsettled.
Labels/aria-pressed read document.fullscreenElement, with fullscreenchange
handling browser/system exits. Promise rejection, synchronous errors and
fullscreenerror surface a dismissible notice and console warning. Failed
requests never optimistically claim entry/exit. A failed exit keeps the actual
Exit state and browser exit remains available.

The controller registers its Escape capture listener before DeviceInput.
When Escape reaches the fullscreen page, request native exit without preventing
the browser's default, and consume only game propagation plus repeats until
release. If the browser consumes Escape itself, fullscreenchange still pauses.
Neither path sends Back/Resume/Skip to the game's menu handler.

Main reuses the existing focus/input-neutralization lifecycle at request and
actual state transitions: clear touch captures and DeviceInput keys/pads, freeze
loading/comic continuation where appropriate, pause active combat, reset the
frame accumulator/timestamp. Resume is explicit after the pending request.
No gameplay step, storage write, reward or history update belongs to fullscreen.
Existing audio focus/unlock and orientation/visibility rules stay authoritative.

CSS :fullscreen removes the app width cap and reserves safe-area insets.
Gameplay is contained16:9, while menus/scrollable overlays use available height.
Touch grids keep their existing separate movement/action/alliance rows or
columns, including the dedicated leader row. Header rows are intrinsic-height
so the added44px toggle and audio recovery control can wrap on small screens.
syncTouchControls derives data-immersive-fullscreen from actual fullscreen,
the existing desktop/co-op platform detection, width>=1000 and no explicit solo
Touch opt-in. Automatic touch detection on hybrid PCs does not force panels
into desktop fullscreen. Co-op ignores solo Touch opt-in. The Touch toggle is
also available on Pause, without moving focus into the inactive canvas.
A :fullscreen + playing + immersive rule hides the masthead/touch/alliance
panels and movement-instruction text.
It removes the outer8px gutters and game-shell border, preserving safe areas;
the existing flex play area automatically takes the freed height. HUD/gate/
leader status remains visible. Leaving playing (Pause, menus, focus loss) or
fullscreen restores normal chrome; phones/tablets, smaller layouts and explicit
solo Touch opt-in retain controls. No pointer-activity auto-hide timer or new
persistent input preference is introduced.
Renderer's ResizeObserver retains DPR<=2, additionally limiting backing size
to3200x1800 with one proportional scale, including ultrawide/8K displays.
Decoded image-bank limits are unchanged; no images or runtime dependencies added.

## Solo performance aggregation / issue11 (v1.20.0)

`performance.js` owns simulation metrics, the approved rank formula, strict DTO
validation and bounded local history. Simulation owns updates, not rendering or
the bounded event/audio queues: accepted score awards route through awardScore,
successful hitEnemy increments update maximum existing streak, KO resolution
updates knockouts, damagePlayer records min(currentHP,rawDamage), successful
summonAssist records one call, and fixed-step step records its delta against
the ORIGINAL venue before any door transition. Stage-case score uses the same
award path. No combat tuning, RNG, new damage or score bonuses are introduced.

Solo game.performance contains version1, runId, actual rules label Standard/
empty optional-gameplay-assist set, an ordered array of played venue rows and
victoryBonus. A row owns score/activeSeconds/damageTaken/bestStreak/allianceCalls/
kills plus arena, completion and knownFromStart. Venue completion occurs once
the final encounter clears; exit walking still adds active time to that venue.
Door entry creates the next row with zeros; no past row is duplicated.
Co-op has performance=null and retains its previous shared-score behavior.

Rank uses raw floating-point component results for the specified S/A/B/C
thresholds, then displays three decimals. The bounded formula ignores time,
score, ally calls and audiovisual/input preferences. Hero max HP normalizes
damage as approved; results use current canonical hero tuning. Future issue4
presets/assist labels require explicit supported-schema and score-policy work,
not inferred labels or a hidden penalty.

Checkpoints now write DTO version2 to the SAME isolated checkpoint key.
assertCheckpoint validates performance independently, destination/completion,
exact fully tracked score+bonus, knockout totals and active-time sum within
1e-5 for floating-point accumulation. Capture deep-copies it; restore copies it
onto fresh canonical actors without counting a new step or reward. Seen-intro
metadata-only writes preserve the performance snapshot unchanged.

On loading legacy version1, migrateCheckpoint validates its exact original
fields and destination before constructing a version2 in-memory representation.
Original save bytes are not changed merely by loading. Historical rows/metrics
are explicitly null/knownFromStart=false, including the partially played current
venue; new future venues track normally. A legacy victory remains unranked,
not zero-damage/S-ranked. No unsupported-version guessing; errors remain explicit.
New solo runs get crypto.randomUUID identities, persisted in safe checkpoints.
Previously missing IDs get an identity on Continue without inventing metrics.
Version1-only older game builds will not read version2 snapshots on rollback;
they must retain the unsupported record and show recovery rather than erase it.

`PerformanceHistory` uses its own `drunkard-performance-v1` key, with version1,
recent<=10 and bests<=4. Entries retain tour ID, hero, finish timestamp, total
score and deep-copied fully tracked venue metrics/bonus; ranks are recomputed
from the formula, not trusted strings. Strict bounds, duplicate/conflicting IDs,
valid heroes and aggregate score are checked. Only completed fully tracked
solo victories are recorded. The final comic entrance records the completed
result; result/Continue re-entry deduplicates by that saved tour ID. Best slots
compare unrounded points then score; exact ties keep their original result.
In-memory IDs avoid repeated writes in one session, even as the recent list
evicts older entries.

Each history write is one localStorage setItem with prior-raw conflict check;
read/schema/quota/privacy/conflict failures warn and preserve existing bytes.
Invalid/unsupported records disable persistence rather than silently clearing
data. Session results remain usable. A failed final history write can retry
from the final-comic checkpoint; success does not duplicate that tour.
Existing score-only bests/settings schemas are unchanged. No network calls.

`performance-ui.js` builds DOM with textContent, per-venue definition lists and
an expandable rank explanation. Results/records use a full-height scrollable
modal in desktop/portrait/landscape,44px actions and native summary controls;
keyboard/controller routing includes the explanation. Menu TOUR RECORDS
displays retained bests and recent tours, with storage status. The builder embeds
both modules with no images/audio/assets/dependencies or residency changes.

## Solo checkpoint persistence / issue2 (v1.19.0)

`src/checkpoints.js` owns the versioned DTO, validation, reconstruction and
single-key I/O. `drunkard-tour-checkpoint-v1` is independent of preferences,
bindings, impact level and solo/co-op best-score keys. Current schema version2
includes performance metrics and migrates version1 safely, as described above.
The `ladadika-v1` campaign discriminator and strict schema reject incompatible/
unknown fields rather than guessing migrations. Invalid records remain intact until an explicitly
confirmed new solo start successfully replaces them.

DTO kinds: `area`, `venue-comic`, `final-comic`, `completed`. Payload contains
heroId/arena/area, HP/Hype, score/kills/time, five charges, leaderIntroKeys,
stageBreakKeys, completedComics and pendingComic. Validation bounds numbers,
hero/destination/campaign, exact fields, record size, unique/reachable ledgers,
chapter order/pending destinations and terminal placement. It never accepts
serialized actors, action objects or arbitrary gameplay tuning.

Main compares previous arena/subarea to the actual post-step destination,
capturing only fresh entries after simulation-owned door healing/refills.
It saves pending venue/final comic state before entering the comic, then saves
seen/completed state on deliberate chapter completion/skip. Final snapshots
hold the already-awarded terminal score. No periodic/unload mid-fight writes.
Initial solo start creates a checkpoint after replacement confirmation.

Leader intro completion is a separate safe metadata-only write against the
existing matching solo area snapshot: append only the current area's seen
leader key. Preserve its original HP/Hype/score/charges/prop records verbatim;
do not snapshot the current fight. Retry therefore can skip a seen captain/
headliner without persisting partial-area rewards. Full boundary snapshots
carry the union of completed previous/current-area keys forward.

`createGame` accepts a validated entry-area descriptor to build fresh canonical
enemies/stage/player state. Restore applies only DTO values to a new SOLO run,
keeps player===players[0], copies arrays, resets positioning/action/cooldowns/
knockback/air/dodge/buffs/streak/revive/guest/pickups and starts safe hazard
timers. A final-comic restore is already won with no enemies; it cannot pass
through simulation victory scoring. Completed tombstones are not resumable.

TourCheckpointStore loads/validates without deleting, and uses one atomic
localStorage.setItem for each complete snapshot. A failed quota/privacy write
leaves the previous slot intact. It keeps an in-memory copy of that saved DTO,
not the mutable active game. A pre-write raw comparison rejects detected
different-tab updates; this is best-effort conflict detection, not a multi-tab
transaction/locking protocol. Unsupported/corrupt, denied access, write failure
and tab conflicts have explicit warning/status text. No localStorage.clear or
unrelated removeItem calls exist.

Menu Continue/New Tour and lost-screen Retry use native focused buttons,
keyboard/touch/controller menu routing, safe default Cancel and Escape. The
new-tour confirmation uses the existing full-height scrollable modal layout.
Continue restores the saved hero/mode without invalidating the distinct co-op
partner choice, clears input/feedback, then uses the existing frozen artwork
loading/Retry/Menu path. Stage and selective guest residency rules stay in
force; no pending guest or action is restored. A pending comic precedes any
next-room art load. Focus/device loss retains existing deliberate-resume gates.

Fresh DeviceInput instances also block an orphan repeated keydown (a key already
held when the page reloaded) until keyup and a new press, rather than treating
it as new movement/attack intent. Existing normal held keys still work.
Successful checkpoint writes clear only their own previous visible warning,
not unrelated audio/art/storage warnings.

No new assets or runtime dependencies. The builder includes checkpoints after
simulation/save modules. Ordinary preferences/best-score formats are unchanged.
Local HTTP, Pages origins and file:// profiles/locations may have separate or
restricted browser storage; session-only fallback is reported, not disguised
as persistence.

## Sakis attack continuity repair / v1.18.2

Root cause is recorded in the historical plaid atlas provenance:
sharedLowerBodyFrames8/10/11 replaced everything below local y204 with neutral
legs, compensating for truncated source-grid boots. That produced displaced
waist seams and clipped the heavy follow-through's lower arm. Runtime frame
selection and single-cell drawImage sampling were correct; no renderer change
or timing workaround is used.

`tools/repair-sakis-attacks.js` registers the original generated source cells
against the untouched torso, restores each pose's own lower torso/hips/legs,
compresses only the truncated lower-leg run to leave boot clearance, and uses
complete existing neutral boot artwork solely at the missing footwear boundary.
The192..203 registration band blends the existing/source artwork. All other
poses and every pixel above192 stay identical. No new anatomy is painted or
generated. Existing320px cells, foot pivot160/300, frame counts and baseline301
remain; the original faulty atlas is retained as sources/sakis-attacks-before.png.
Provenance records baseline/source/output hashes and per-frame registration.
Historical sharedLowerBodyFrames is retained separately; the active list is empty.

Tests check waist silhouette continuity across the former hard splice, connected
torso-to-both-boots alpha paths, complete baselines/margins, byte-identical
untouched poses/upper pixels and actual combo/heavy/Blast Beat frame/timing
selection. Earlier John/Savvas preservation checks retain the original Sakis
hash and validate the documented later repair instead of silently changing
historical expectations. No paid requests, new atlas or physics changes.

## Unpublished fighter scale correction

Heroes and villains now share the1.04 baseline render multiplier at the same
belt depth, removing the unintended0.87 villain-only reduction. Existing role
size, width and atlas-cell normalization remain intact: agile enemies stay
smaller, bruisers/captains/headliners stay larger. Feet pivots, portraits,
combat hitboxes and tuning are unchanged. Tests measure actual draw transforms
and occupied idle heights for all28 villain designs at three belt depths.
Savvas's tattoo correction is separately authorized below, not funded by earlier
prop/comic budgets.

### Savvas tattoo correction

Owner-approved single-pose interpretation plus a revised$2.40 TOTAL cap covers
the initial pilot, gameplay/drinking sheets, six opening/eight encore panels
and eight leader pages. One targeted identity repair was needed;26 requests
reserve$2.08, leaving$0.32. No invoice total claimed.

`tools/process-savvas-tattoos.js` preserves rejected sources/receipts, keys sprite
backgrounds, isolates connected whole-pose silhouettes, uniformly scales them
into existing runtime cells and updates frame bounds/registries/manifest hashes.
Both full instruments remain inside drink cells even where provider source
poses extended beyond the nominal source-cell divide. The original16-pose/
two-pose mappings, pivots, dimensions, sip timings and decoded memory remain.
Public source receipts use only the generated approved pose reference. The
pilot's photographic-crop URLs are redacted; complete receipt and user photos
remain private/outside the repository.

Comic processing DOES NOT accept full generated images: those sometimes
tattooed Orestis/Sakis/rivals or changed John. It darkens only original exposed
skin in manually reviewed Savvas-arm rectangles using generated tattoo
luminance. Baseline images, masks, changed-pixel counts and source receipts
are recorded for reproducibility. Pixels outside those regions, original
anatomy/ink and all eight hero-free past panels stay exact. Leader pixels map
only to their existing palette; no lossy global quantization or resizing.
Opaque opening/encore PNGs use RGB with lossless compression, rather than
unnecessarily encoding alpha; all scenes retain their original resolution.
Existing John-design preservation tests now verify the archived original
Savvas hash plus separately authorized correction, while retaining every
other byte-preservation assertion.

The correction report owns an independent budget/provenance record; earlier
leader/signature generation ledgers remain historical rather than absorbing
new requests. Tests verify all32 changed surfaces,30 per-pixel protected comic
boundaries, every source/runtime hash, alpha/pivots, photographic privacy and
other raster preservation. No runtime provider calls, extra resident atlases,
combat hitbox changes or modifications to the original band-photo menu.

## Stage interactions / issue7

### Illustrated art / owner-approved campaign integration

The owner rejected the initial procedural case/speaker presentation and approved
a two-sheet AI-art pilot under a NEW $1 total cap including repairs. Two1K
requests originally estimated/reserved $0.16. The owner accepted the improved
design direction but requested all animation aspects improve. One $0.08 modular
case-parts repair brings the prop-art reservation to $0.24 for three attempts;
previous comic-art reservations are separate. No venue expansion was generated.

`tools/process-stage-props.js` retains sources/receipts, removes the authored
magenta matte into real alpha, uniformly scales all frames and aligns bottom
pivots without changing gameplay bodies. Two512x512 RGBA atlases (4x4 cells,
128px cells, pivot64,122) total491,608 encoded bytes and2MiB decoded.
Case display is96px; speaker144px. The first sequential sheet had a clipped lid
and morphed between inconsistent frames; it is retained as a rejected source.
The selected repair is a modular parts sheet. Its black exterior cell gutters
are removed before alpha bounds are measured; no retained object pixels are
retouched. Metadata records each frame's actual content box.

`stage-art.js` samples case HP, hitAt/brokenAt and speaker phase/left.
Damage transitions use frames0/1/2. Hit recoil is a0.24s damped translation/tilt
around fixed feet, not a repeatedly relocated object. Destruction briefly holds3,
uses broken base12 while eight separate lid/panel/wheel/hardware sprites follow
analytic gravity, rotation, damping and bounded bounces, then holds settled15.
Fragments have fixed sizes and expire at0.9s, with a short crossfade into the
settled debris rather than morphing whole boxes. Time sampling is deterministic,
requires no particle accumulation and freezes with simulation time. Reduced
Motion skips recoil/breakup to stable damage/debris states.

Speaker cabinet always draws frame0 at a fixed pivot. Only its clipped cone
region samples the phase's texture frames and is transformed by bounded,
continuous excursion, with a progressive amber lamp. The displayed speaker
output is a single woofer plus horn. Discharge rings are clipped inside the
unchanged hazard rectangle and exist only during its real active phase.
Reduced Motion removes excursion and uses static0/7/8 states/rings.
Renderer's optional stageArt presentation depth-sorts the speaker cabinet while
keeping the exact floor warning beneath actors. Timers, hitboxes, scores and
pickup collection remain simulation-owned.

The owner approved proceeding after reviewing the revised pilot. Main now
instantiates StageArt and loads its2MiB bank only for area1 in each venue.
Before every rival-bank change it aborts/releases stage and guest art, then loads
the new rival bank, stage art if required and at most one requested guest atlas.
`loadAssistSprites(id)` validates the selected ID, releases previous images,
reuses an already ready single-guest bank and allows clean retry after failure.
The default all-guest loader remains available for existing tooling/tests; main
never uses that all-guest mode.

The fixed-step loop checks an eligible ally request before stepping, including
cooldown expiry during the coming tick. Missing art enters existing frozen
loading/Retry/Menu flow. Intent records slot/index/run, is queued once after
successful load and is applied only on a deliberate playing frame. Co-op
requests follow simulation player order; failed/cancelled loading never spends
a charge. Focus loss while loading keeps the request behind Pause; menu/result/
new run clears obsolete intent. Device input uses existing held-input gates.
This intentionally permits a brief asset-preparation pause when changing guest,
without slowing normal combat, weakening attack warnings or disabling allies.

Exact registry-derived budgets including all hero/drink atlases: maximum ready
room with stage art and one guest50MiB; arbitrary old/new rival overlap with
stage/guests released62.375MiB, under the unchanged64MiB limit. No texture
downsampling or increased cap is used to hide a residency violation.

`src/stage.js` owns fixed pilot placement, STAGE_RULES, solid footing, approach
detours, prop contacts and hazard timers. `simulation.js` initializes stage and
stageBreakKeys, synchronizes at wave/area spawning and calls the module only
through the normal fixed-step simulation gate. No combat time scaling.

Cases share active normal/signature hit geometry, not button-press/startup damage.
HP clamps to zero; that transition commits one stable run ID,50 score and one
water pickup. Co-op contacts resolve sequentially against live HP, so simultaneous
impacts cannot duplicate rewards. Broken bodies immediately cease blocking.
The run ledger rejects malformed/duplicate IDs and has at most eight entries.
It survives a structured clone; it is NOT a persistent checkpoint implementation.

Collision uses axis-swept AABBs with18x12 half-size actor footing around36x22
half-size case footprints. Normal movement, dodge and knockback resolve before
enemy/player presentation. Overlap recovery selects a nearest safe face; final
co-op tether correction considers its allowed X interval so it can slide along
Y instead of trapping an actor in a case or widening the800px tether.
Ordinary enemy approaches can choose a clear side around a case. Scripted guest
entry/exit travel ignores solids; guests neither break cases nor take hazard damage.

Hazard damage uses exactly the displayed center-based220x80 floor rectangle.
Phase changes grant a fresh full warning/active duration, rather than consuming
warning time with a coarse-frame overshoot. Per-activation hitSlots record only
successful damage, allowing invulnerability to expire naturally without duplicate
hits. The existing damagePlayer path owns hurt audio, hit feedback, stun, revive
interruption and loss. Enemy attacks and hazards share its invulnerability window.
Empty/cleared rooms reset the speaker to safe; normal non-playing screens stop
all stage clocks. Area entry creates a new bounded stage state, not a timer leak.

Renderer draws static hazard footprints beneath actors and depth-sorts cases;
destroyed rubble is low-profile and gifts spawn outside it. Warning state never
depends on optional motion/impact strength. Existing light/heavy, guard-break and
boss-warning samples are reused. The two stage atlases are the only new decoded
images; no new audio assets or provider requests were added during integration.
`tools/build.js` includes stage after config; all functionality is offline.

Issue2 checkpoints now store the break ledger and score/resources together at
safe entries. Restoring resets the area's hazard phase instead of restoring a
mid-hazard actor state. Stage damage/door rewards remain unchanged.

## Ownership and sources of truth

The assistant owns design, implementation, and initial QA in this small project.
[GDD.md](GDD.md) owns player rules; this document owns technical boundaries.
The next responsible role is the user as playtester and balance reviewer.

## Architecture

Branding is limited to a transparent Drunkard wordmark in the existing header
and h1. The original photo-wall menu/styles remain. The source reference is
archived unchanged as drunkard-logo-source.png and never embedded/rendered.
drunkard-branding.json records the lettering crop, alpha cleanup and hashes.
Retained RGB pixels match the source; only the background/tagline are removed.
The builder embeds the band JPEG and wordmark PNG with their correct MIME types.
No gameplay, controller, character/comic or saved-data changes are involved.

Zero runtime dependencies; native ES modules and Canvas 2D. No framework is
necessary for fewer than 12 concurrent fighters. Node 18+ provides development
server, deterministic tests, and an offline single-HTML build. No CDN calls,
analytics, cookies, external fonts, runtime AI generation, or backend.
Paid asset authoring is an offline step; no provider credentials are shipped.

| Module | Interface / responsibility | Persisted data |
|---|---|---|
| config | Arena and fighter tuning, coordinate constants | None |
| signatures | Central per-hero shapes, contacts, CC, costs, recovery, sounds; pure drink/attack visual phases and geometry | None |
| animation | Pure pose sampling, move timing, two-bone arm/leg solving, instrument anchors and preview framing | None |
| sprite-data / villain-data | Generated atlas layouts, ground pivots, frame names and content bounds | None |
| drink-data | Four compact rectangular two-frame RGBA layouts and stable foot pivots, generated by process-drinks.py | None |
| sprites | Shared image loader, arena-scoped villain-bank swaps/cancellation, named role mapping and frame drawing | None |
| assist-data / assists | Generated guest layouts; simulation-owned guest target roster, movement phases, contact schedules and pure pose sampling | None |
| simulation | createGame, step, attack; sole writer of campaign/fighter state; emits presentation events | None |
| bindings | Validated defaults/profiles, action/token labels, conflicts, dead-zone and menu/buffer timing, intent merging | None |
| input | Multi-pointer/sliding pad and native accessibility activation; legacy keyboard option disabled in main | None |
| device-input | Shared solo/party keyboard/gamepad routing, capture, controller ownership, analog intent, menu contexts/edges and safe release | None |
| coop-input | Native-module compatibility re-export of DeviceInput for existing callers/tests; no duplicate implementation | None |
| controls-ui | Accessible draft editor, binding capture/reset/conflicts, Apply/Cancel and current-binding help | Calls save through main |
| intro | Stable comic panel IDs, image URLs, locations, narration, speaker/text lines, alt descriptions and pure navigation | None |
| encores | Four two-panel victory/travel chapters and pure campaign-progress-to-chapter routing | None |
| renderer | Reads simulation, paints depth-sorted world and effects; CSS-token palette; no gameplay mutation | None |
| audio / music / music-data / sfx / sfx-data | Gesture unlock, independent buses, bounded local music and sample-bank playback, scene/event routing | Existing audio preferences only |
| save | Versioned schema validation and explicit storage warnings; independent co-op score schema/key | Solo best, co-op best, volumes, mute, reduced motion |
| main | Owns DOM screens, fixed-step loop, audio/event routing, focus and persistence | Calls save only |

State: menu / intro / select / playing / paused / loading / settings / controls / help / credits / won / lost.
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

## PC-only local co-op authority / issue12

`createGame(heroId, partnerId = null)` validates distinct IDs and owns `mode`
(`solo`/`coop`) and `players[slot]`; `player` remains a stable alias for P1 so
solo callers retain their contract. `step` accepts one action object in solo
or an ordered two-slot array. Never swap `game.player` to execute P2 actions.
Attack/contact/Hype/guest/buff functions receive an explicit actor; guest state
retains `ownerSlot`. The sole writer is this one browser simulation: no network,
server, predictions, synchronization or additional dependency is introduced.

Each enemy chooses its nearest living hero (weighted depth distance, deterministic
tie-break), but committed direction/impact origin never follows a later target.
Impact geometry checks both living heroes with independent damage grace.
Players never enter enemy-hit collections. Co-op HP scales by1.25/1.45 for
regulars/leaders without changing crowd counts or solo tuning.
Per-hero update clamps only that hero within800 units of the partner; this
includes knockback and a stationary downed body. Camera targets their midpoint;
the existing room limits keep both visible. Presentation labels/rings distinguish
P1/P2 without changing raster assets. Downed heroes use a stable visible K.O.
pose, not the disappearing enemy-body lifetime.

Downed state prevents movement/actions/charge use, not the partner's simulation.
`updateRevival` uses fixed-step time and110x60 proximity; release, helper damage,
distance, stun, jumping or dodge interrupts progress. Two seconds restores35%
HP and2s grace; no timer can expire the body into an unreachable state.
Party defeat is terminal only when all HP is zero. Doors require all alive and
at the threshold, then heal each once and mutate shared refills once. The final
boss retains its immediate victory/comic path; bonus sums remaining party HP.
Guest/cast loading, cancellation, comics, results and replay retain one world.

DeviceInput now owns keyboard/controller input for both modes. The pointer-only
Input adapter stays active in solo and merges its named actions into slot zero;
co-op touch remains off. Both feed one ordered action array and the same step
call, not parallel gameplay implementations. DeviceInput polls gamepads each
presentation frame, routes configured standard controls to owned slots, buffers
short taps and handles menu contexts/edges separately. Default split-keyboard
maps share no gameplay keys; edits are conflict-checked.
The same gamepad cannot own two slots; nonstandard/unavailable mappings block
start/resume with an explicit status. Device changes happen only in the controls
screen and clear all streams. Blur/visibility/device loss pauses the whole run;
held keys require release and held pads require neutral before new actions.
Reconnect cannot activate Resume via a previously held A/Start. No hot join.
Either local player may drive shared menu/comic controls. User-agent/mobile
capability checks exclude phones/tablets, including desktop-UA iPad, without
excluding Windows touch laptops or basing PC support on viewport width.

All four hero atlases were already resident; a second hero adds an actor draw,
not decoded image memory. The offline concatenation list includes device-input,
bindings and controls-ui, not the native-module compatibility re-export;
the build's flat-namespace Script check remains mandatory.
Existing `drunkard-save-v1` bytes/schema/solo best stay unchanged.
`drunkard-coop-best-v1` stores `{version:1,best}` independently, with explicit
load/quota warnings and a session score fallback matching preference behavior.
No campaign checkpoint exists. Future issue2 persistence must validate mode,
both distinct hero IDs, independent fighter state and shared campaign/resources;
never resume a party checkpoint as a solo run or mix score categories silently.

Validation owner: assistant for automated/browser evidence; next responsible
role: user for real two-person feel, hardware rollover and physical controllers.

## Shared control profiles and solo gamepads / issue3

Ownership: assistant for implementation/automated QA; next role: user for real
Xbox/DualSense/DualShock hardware and subjective stick-feel review.
GDD C26 owns intent; bindings.js owns defaults, schema, labels and input timing.
No framework, vendor service, extra artwork or runtime dependency is introduced.

Controls schema1 contains deadZone, devices.solo/p1/p2, and profiles.solo/p1/p2.
Each profile has keyboard/gamepad gameplay maps and a separate controller-menu
map; actions have up to two key/standard button/signed-axis tokens. Validation
rejects unknown shapes/actions, reserved/browser/system keys, unsupported tokens,
duplicates within a context, missing required actions, lost alliance coverage,
shared-keyboard collisions and duplicate co-op pad ownership. Keyboard physical
codes preserve current defaults; Escape is a fixed safety key outside the editable
maps. Native Tab/Enter remain browser-owned; comic navigation also resolves the
current movement-left/right bindings. No unchecked imported data drives controls.

Solo Auto locks to the first used standard pad; keyboard/pointer sources remain
functional. Explicit solo/co-op choices use browser slots0-3. Menu input can come
from either local controller; gameplay routing respects ownership. Nonstandard
mapping, missing required exposed controls and Gamepad API permission errors are
visible failures, never success-shaped controller availability. Standard buttons
0-15 and signed stick axes0-3 are bindable; Home/system controls are excluded.
Family labels infer Xbox/PlayStation from public API IDs without storing IDs;
the editor can preview either family. Last-known family remains available during
disconnect messaging. No remote controller service or telemetry is used.

Raw events never reach gameplay. Per-frame pads produce held/edge states and
dead-zoned proportional vectors; keyboard uses the same named actions. Digital,
analog and touch intent merge once, clamped to unit magnitude. Simulation accepts
optional finite moveX/moveY and keeps its existing normalized digital fallback;
below-unit values retain their magnitude. Dodge direction remains normalized,
and belt-depth perspective scaling is unchanged. Existing120ms source-owned
tap buffering/jump semantics remain; only menu directions repeat after350ms,
then every120ms. Confirm/back/pause/alliance selection are edge-driven.

Main disables the legacy Input keyboard listener, eliminating duplicate default
key handling after remaps. DeviceInput and pointer Input merge before one step
call. Source-owned buffers, held keys, pointers and pad state clear on context/
device changes; physical keys must release and pads must neutralize before new
events. Disconnect/identity changes/focus loss pause the whole run. Reconnection
does not click Resume or resume an old attack; changing assignments occurs only
in Controls and never changes party size. Keyboard/controller menu contexts,
comic reading and input-capture context cannot all consume one press.

ControlsEditor clones a draft, captures keys/buttons/axes, reports conflicts in
an alert, and only applies validated data. Cancel/Back discards it; Reset Profile/
All changes the draft. Capture suppresses initiating held controls, browser
shortcuts and menu/gameplay actions; Escape or the native Cancel button exits.
Controller Back also cancels keyboard capture; an active controller opens the
editor in controller mode, preventing a pad-only user being trapped by key capture.
Required menu controls and emergency keyboard/native touch recovery prevent
binding-induced dead ends. Menu-pause applies a valid draft from anywhere in the
editor. Full-height scrollable Controls/Help reuse the existing credits viewport
pattern, keep an Apply/Cancel footer and preserve44px mobile targets. Gameplay
returns to the existing16:9 layout rather than inheriting the menu viewport.

`drunkard-controls-v1` persists only through save.js, separate from unchanged
preference/solo-best and co-op-best keys. Invalid/unknown records warn and return
fresh defaults without automatically overwriting the record; quota/access errors
warn while valid session controls work. Applying updates prompts/help/menus,
comic hints, canvas accessibility text, pause/revive/signature/alliance labels.
Both co-op players get their own current-binding hints. Device indices are not
stable hardware identities; reconnect order can require reassignment.

The offline builder includes bindings before input/save and controls-ui before
main. Its flat-namespace/Script gate still validates the assembled runtime;
the compatibility re-export is excluded from that concatenation intentionally.
Common-family smoke checks must say whether API packets or physical devices were
used. Browser Gamepad/audio policies and keyboard rollover remain platform limits.

## Distinct drink-first signatures / issue6

Owner: assistant for implementation/automated QA; next role: user for animation
and feel acceptance. GDD C5/C25 own intent; signatures.js owns tuning.
Runtime keeps the named `special` input/action channel, so keyboard, buffered
touch, controller RT and P1/P2 routing do not introduce a second binding path.
`signatureAction` snapshots owner/facing/power and materializes ordered contact
timestamps. Fixed-step `updateSignature` advances a cursor through every crossed
timestamp, preventing skipped/duplicate impacts on coarse frames. Damage and
contact SFX/events never run from the renderer.

Timeline: raise bottle0-.18s, sip.18-.46s, lower.46-.60s; then each member's
authored anticipation/contact(s)/recovery. Grounded-only start, immediate100
personal Hype cost, no self-Hype from signature damage or KOs, no refund on
cancel. Movement stops during drinking; jump cannot start inside the signature.
Dodge/damage/revive cancellation clears the remaining action; terminal/focus/
loading/comic pause freezes it with the world. Existing shield/Overdrive remain
owner-local; Overdrive scales only the attack segment, never the readable sip.
Every contact grants0.16s grace without replacing a longer existing shield.

Hit geometry uses committed facing and current owner/target positions: forward
fan with widening depth, two distinct reach/lane rectangles and a radial ellipse.
The same central shapes drive anticipation outlines and contact pulses; no
generic circular effect for a directional attack. Signatures break guards,
preserve a longer existing enemy stun and use per-contact authored stun/force.
Enemy lists exclude player actors; simultaneous co-op signatures never share
Hype or strike a teammate. Sakis's authored three contacts map to jab/cross/kick
PNG impacts; the other moves use their reviewed heavy windup/contact frames.
Procedural sounds differ by member and fire on those same contacts; a cap/clink
on activation and sip cue at.18s communicate the pre-attack action.

`drinkSprites` is a permanent additional SpriteBank loaded with the initial
hero/rival/guest set; Start and signature preview wait for all four strips.
Loader and paint code support optional rectangular `cellWidth`, preserving
square atlas behavior. Drinking state selects the dedicated bank, not a floating
bottle over an unrelated pose. Four256x160 atlases, two128x160 cells each, add
exactly655360 bytes /0.625MiB. Maximum steady residency is64MiB; rival overlap
remains below64MiB with guests released. Per-hero foot pivots and uniform scale
maximize resolution without changing world ground contacts, physics or power.
Portrait display uses the same phase/data and compensated drawing scale.

`tools/process-drinks.py` reuses verified matte/component helpers, rejects source
cropping, fits both poses uniformly to a shared foot anchor, validates provenance,
preserves selected source PNGs/receipts, and emits drink-data.js plus manifest
entries and signature-generation.json. Savvas's source split is548px to retain
his complete bass; Orestis uses separately generated raise/sip originals after
three invalid collage candidates. All accepted source poses were visually
reviewed with correct hand/bottle-mouth contact and facing, retaining John's
approved rounded waist. No existing hero/villain/guest/comic pixels changed.
Ten requests at verified$0.08/image estimate$0.80 of the approved$1 cap.
Only existing public approved character concepts were provider inputs.

Build concatenation includes signatures before config (hero names derive from
tuning), and drink-data before sprites. Manifest URL embedding includes the
four new PNGs; there is no runtime service, generation call or dependency.
Selection notes/accessibility labels, drink/signature preview, help, named touch
button and both HUDs all identify member-specific behavior and cost.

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
manifest. John's refreshed appearance uses six current intro sources and eight
current encore sources, with exact versions selected in the processor. Earlier
sources remain in history rather than being overwritten. Runtime
PNGs are 1024x572 because the provider's 1K landscape is 1376x768, slightly wider
than exact 16:9. Use contain, not stretch. Six panels have separate limits of
12 MiB encoded / 32 MiB decoded RGBA; character atlas limits remain unchanged.
The build inlines accepted images from both families, compiles the assembled
module namespace and embeds no source/provenance/credential requests.

### John's approved appearance

`public/assets/generated/john-design.json` owns the approved concept hash,
design ID and unchanged mechanical values; the published concept is
`concepts/bandana-concept-v2.png`. Its native request/seed/model record remains
available, but the private user-photo data URI is explicitly redacted to a
SHA-256 reference before any receipt enters the project. Original real photos
and other actors' sprite bytes remain unchanged and have preservation hashes.

The current John source sheet and all14 comic sources must reference the same
approved concept URL/hash. Character-design metadata is attached to derived
provenance and raster acceptance records, independently of sprite layout or
collision data. Runtime asset URLs stay stable, so gameplay, hero previews,
comic viewer and the offline embed all receive the new pixels without alternate
character IDs or hidden scaling hacks. The procedural loading-preview fallback
has a fuller torso/jacket/belt only; fixed shoulder sockets/IK and leg/head scale
are not moved to simulate a wider body.

The art refresh has its own user-approved $2.00 cap; it is not permission for
unlimited retries or automatic publication. A design-reference test plus actual
PNG alpha/bounds/baseline/source-hash tests guard accepted output. All other
36 character atlases and the public band photograph must remain byte-identical.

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

`Input` owns solo pointer/touch and native keyboard/assistive button activation.
Co-op mouse alliance buttons enqueue the explicitly selected caller in DeviceInput.
Both adapters merge named intent before the same simulation call. Movement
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
blur and hidden-page transitions additionally pause. Signature and assist readiness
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
Live character images peak at63.375MiB in the expanded campaign; transitional
rival overlap remains61.75MiB with guests absent. These estimates exclude comic,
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

- `MOVES` owns ordinary clip timing/envelopes; `SIGNATURES` owns each special.
  `jab`, `cross`, `kick`, `heavy`, and `special` are non-looping action clips;
  special has a dedicated drink prelude and one or three authored contacts.
  Simulation owns `action.elapsed`, `duration`, `activeAt`, `resolved`, and facing.
  Input immediately begins anticipation; damage and swing/SFX events occur once
  at contact. Overdrive scales ordinary contact/total duration together;
  signatures preserve the sip and scale attack/recovery only.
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

## Expanded venues / issue one

`WAVES_PER_AREA=4` and each venue's12 encounter arrays are the authoritative
layout. `areaIndex(game)` derives0/1/2 from global-in-venue wave index; no second
mutable room counter can drift. Existing world coordinates use a1480px room at
`arena*ARENA_WIDTH`; interior doors explicitly reset to its left edge and swap
environment/cast, rather than stretching one repeated backdrop across a corridor.
The12 generated scene compositions have separate area names, props, weather/
lighting and geometry. `Renderer.backdrops` retains only the current scene canvas.

After an area's fourth encounter, `cleared` opens its right door. On crossing,
simulation either advances wave into the next area or resets wave/advances venue.
It clears bodies, pickups, guest and temporary player movement/action, applies
one18HP/one-spent-charge interior reward or30HP/all-charges venue reward, then
spawns the next set. Main detects area OR genre changes and freezes into the
existing explicit loading screen before drawing any new-cast actor. Victory
comics continue to key only on venue changes or final `won`, never interior
doors. A failure/cancel/retry cannot repeat a simulation door reward.

Guards block frontal light attacks only while ready; Heavy/Special break guard
for2.4s and guest/rear hits remain valid. Blocks emit an explicit backed text
event without score/Hype or success-shaped damage. The counter keeps a readable
0.7x windup rather than instant retaliation. Echo Duelists backstep on cooldown;
flankers route around the player's depth axis, with synth/EDM variants winding
up a snapshot charge. Stun/damage cancels a charge and committed attacks retain
attack origin/facing/target lane. Charge motion is bounded by the room.

Both leader kinds have health-driven phases at68%/35%, an attack counter and
genre-specific pattern cycle. Phase1 radial; phase2 adds sweep/charge/pulse;
phase3 uses all three. Every windup snapshots the attack, uses its authored
duration for telegraph progress and exposes recovery. Radial/pulse ellipses and
sweep/charge lanes use pattern-specific extents. Phase changes do not cancel
or retarget an attack already winding up. No projectiles, invulnerable waiting
phases, fake timers or new player controls were introduced.

`tools/measure-campaign.js` measures all four heroes with the same aggressive
deterministic legal-input controller (no allies or state cheats). Its215-233s
whole-tour clears are a lower-bound repeatability measure, not human pacing
certification. The3-4min/venue goal needs first-time-player timing; the expansion
adds sixfold encounter content and varied behavior instead of forcing timeouts.

## Generated villains / expanded role roster

Twenty-eight villain designs include the original thirteen plus15 new guards,
flankers, captains and headliners. `villain-data.js` is generated from acceptance
records. `VILLAIN_CAST` maps genre AND role, including independent mini-bosses
and three new bosses; only Greek-pop's boss selects `velvet-king`. `VILLAIN_NAMES` owns
backed display names. Unknown roles/
genres fail explicitly rather than quietly drawing a different faction.

Legacy atlases are1280x960RGBA, twelve320px cells/pivot160,300. New campaign
atlases are1024x768RGBA, twelve256px cells/pivot128,240. Drawing multiplies by
320/cell so both preserve nominal220 logical standing height. Source indices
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

Startup waits for four heroes, five guests and Disco's entrance cast. After `step` changes
area OR arena, main immediately enters `loading`, clears input, stops subsequent
simulation steps and skips drawing the not-yet-ready new world. A successful
cast resumes play, or pause if focus/orientation changed while loading. Failure
keeps the game frozen with named warning/Retry/Menu. Leaving for the menu
invalidates the run request and cancels pending loads; starting over reloads
Disco area0 when necessary. Bank identity and request deduplication both include
genre/area, so a same-venue room change cannot reuse a wrong cast. `areaRoles`
derives its three-to-five needed designs from actual encounter arrays.
No combat state is serialized or advanced during loading.

The self-contained build embeds all thirty-seven character atlases and optional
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

The complete catalog has480 cells:64hero +336villain +80guest, with150.9375MiB
decoded RGBA-equivalent /16,048,872 PNG bytes. Full-catalog limits are160MiB /
24MiB; they do not imply all art is resident. With guests released during rival
swaps, any old/new area overlap peaks at61.75MiB; steady hero/cast/guest images
peak at63.375MiB, retaining the64MiB live-image gate. Comic, strings, caches,
framebuffers and GPU duplication are excluded: this is not physical-phone
memory certification. A renderer smoke pass covers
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

AudioContext failures warn visibly and leave gameplay available. Gesture unlock
has a1.5-second policy timeout rather than waiting indefinitely for resume.
ENABLE AUDIO in the header explicitly retries blocked/failed audio. Native
pointer/keyboard gestures unlock; controller-only actions may still need that
browser gesture. Settings and saved schema/key are unchanged.

### Local soundtrack / issue9

`music-data.js` owns the13 runtime assets and pure scene state. Each venue has
separate venue/captain/headliner recordings; wave7/11 selects the corresponding
leader encounter even after the leader falls. Areas and live leader phases
change low-pass cutoff/gain, not source identity. Menu/opening/selection/credits/
final comic/results share Born As Demons without restarting across those screens.
Other encores use the completed chapter's arena (not the already advanced game
arena). Pause/loading and gameplay overlays freeze position; defeat releases
music. Focus/visibility changes act immediately, not only in requestAnimationFrame.

`MusicPlayer` routes sources through per-track filter/gain into the existing
music bus, then master/compressor. It serializes asynchronous decoding, rejects
stale requests, aborts obsolete fetches and suppresses repeat failures until a
deliberate retry. A source change crossfades for0.35 seconds; a further change
disposes the outgoing voice before loading another. Only current/outgoing loop
buffers are retained: maximum32MiB at48kHz stereo, each at most16MiB.
Pause/mute preserve offsets; zero music/master stops music processing without
changing effects settings. Repeated frames do not schedule new sources or
automation. The full236.45-second band song uses HTMLAudioElement through
MediaElementAudioSourceNode: never decodeAudioData on the full recording.
Native decoder/encoded-media caches are browser-managed and additional to the
explicit loop-buffer accounting; this is not a total browser-memory guarantee.

AI source WAVs are locally trimmed to authored bar lengths with a four-bar
cosine circular overlap, then two-pass loudness normalized and encoded as
44.1kHz stereo96kbps MP3. The loopEnd is clamped to decoded duration to exclude
encoder padding. Source hashes, exact parameters, prompts/request IDs, mix
measurements, permissions and pricing are in the music provenance sidecars and
authoring report. Sample seam checks do not certify rhythmic phrasing, absence
of AI vocal artifacts or subjective fatigue; those require the QA listening pass.
No seed support/deterministic-generation claim is made for this endpoint.

Encoded audio measures7,772,113 bytes against9MiB; offline HTML is gated at64MiB.
The existing64MiB character-pixel budget is unchanged. Current/outgoing loop
buffers plus character pixels have a96MiB explicit budget, excluding native
song decoder, canvas, image transients, JS/HTML and browser overhead. Source-WAV
authoring and FFmpeg are not shipped/runtime dependencies. Offline build embeds
every MP3 as a data URL; production has no remote music or generation requests.

### Sound effects / issue13

Audio engineering owns `sfx-data.js` (sample paths, cue variants/priorities/
cooldowns/gains) and `SfxPlayer`; simulation owns contact authority. Effects are
40 original local MP3s, mono44.1kHz64kbps, trimmed to their useful onset/tail,
edge faded and normalized to a0.42 PCM peak before encoding. The authoring gate
requires decoded peak at most0.5 and duration at most1.2 seconds. It retains
source/output hashes, prompts, model request IDs, commercial-use metadata and
the separate paid-attempt ledger, including rejected first-pass sounds.
Generic adult pain reactions are an explicitly user-approved repair exception
to the original non-vocal pack; no real voice cloning or song sampling.

| Event | Cue / ownership | Priority | Retrigger floor |
|---|---|---:|---:|
| hit | Actual contact; light3/heavy2/finisher2 variants, per player |50/60/65|35/50/50ms|
| hurt | Actual player damage; body-impact plus vocal layers, per player |80/85|100ms|
| pain | Actual opponent damage; authored male/female/neutral profile, global party cooldown |40|220ms|
| block / guard-break | Guard contact / first transition to broken |60/75|60ms|
| swing | Authored attack contact phase, including a miss; never an impact |15|70ms|
| jump / dodge | Committed movement event, per player |20/30|150ms|
| special | Hero-specific guitar/drum/bass sample at each existing contact |80|55ms|
| drink / sip | Existing raise/sip timestamps, per player |35|100ms|
| pickup / ko / assist | Existing confirmed pickup/KO/summon events |45/55/70|100/80/300ms|
| boss-warn | Once when an existing leader windup begins, party-shared |90|400ms|
| downed / revive | Existing state transition, affected player |95|200ms|
| UI confirm/back | DOM button navigation, including controller-generated clicks |25|70ms|
| wave / clear / won / lost | Shared encounter/result notification |45/80/100|250/250/500/500ms|

`land`, `enemy-swing` and `assist-contact` intentionally add no separate sound:
visual landing remains, boss warnings already precede attacks, and guest contact
already emits a real hit. New guard-break and boss-warn events add no gameplay
authority or timing changes. Added slot/contact/impact metadata uses existing
simulation time and a contact index, not the enemy-ID or random sequence.
Each multi-target contact coalesces per cue/owner. Two players and the three
Sakis contacts remain distinct. Contact memory is capped at128 entries and
cleared on scene change; small cyclic variants never repeat immediately.
Non-vocal playback-rate variation is only0.995/1/1.005; vocals always play at1.
`voice-profiles.js` maps all28 genre/role combinations to the existing authored
character descriptions. Four distinct male and four female performances plus
two neutral breath reactions are used, not gender simulated by pitch shifts.
The masked EDM grunt and explicitly androgynous synth guard use neutral profiles.
Player hurt and male NPC pain share a variant cursor to avoid immediately
repeating the same male recording across those event families; female/neutral
variants have separate cursors. All NPC profiles still share one220ms cooldown.

The bank fetches/decodes at most two files concurrently after gesture unlock.
Decoded samples stay resident, at most8MiB; encoded bank at most1MiB. Sources
route through envelope gains to the existing effects bus/master/compressor,
with at most eight active voices. Higher-priority arrivals evict the oldest
lowest-priority voice; lower-priority noise cannot displace warnings/outcomes.
Envelopes start immediately with a3ms attack and12ms tail. Muting, zero effects/
master, focus/context interruption, scene changes and explicit retry stop
transients. Music volume zero does not disable effects, and effects zero does
not disable music. Stored settings/schema are unchanged.

Main dispatches audio after resolving any scene transition so a new victory/
defeat sting is not immediately cut by the transition that caused it. Gameplay
cues are rejected outside playing; UI/outcomes use explicit non-combat scopes.
Loading is reported without delaying play or queuing late sounds. Decode/HTTP/
budget failures release partial data and report a visible retry; there is no
silent synthesis fallback. Component error statuses are aggregated so successful
SFX loading cannot hide a still-blocked music or context error.

The explicit budgets are now64MiB character pixels +32MiB music loop buffers
+8MiB SFX bank =104MiB, excluding native song decoder, canvas, image transients,
JS/HTML and browser overhead. Source WAV/MP3 authoring and FFmpeg are not shipped.
No runtime requests target an AI provider. Musical/realism/voice naturalness
and full-tour fatigue remain listening checks, not claims from peak analysis.

### No-freeze impact feedback / issue10

Scope override: the user explicitly declined the original hit-stop proposal and
selected visual/audio-only improvements. No hit-stop/time-scale controller,
blocking sleeps, simulation accumulator modification or input-buffer changes
were added. The existing fixed60Hz `step` and simulation timers remain the only
combat time authority. UI/music/SFX keep their existing clocks. Tests compare
identical moving-target/co-op/guest/dodge/signature inputs under Normal versus
Off and require identical complete game state and elapsed simulation time.

`impact.js` owns pure contact classification and weight tuning. Eligible events
are positive-damage hit/hurt or an actual guard-break state transition; action
acceptance, misses, voice reactions and signature casts are not impacts.
Simulation adds receiver ID/kind/position/source metadata only. Guard-break/
body events for the same contact/receiver coalesce to the strongest style.
Visual rendering never modifies fighters or hit/hurt volumes.

| Class | Radius at Normal | Lifetime | Camera amplitude | Optional accent scale |
|---|---:|---:|---:|---:|
| Light |12|140ms|2.5px|0|
| Hurt |15|160ms|3.5px|0|
| Heavy |19|180ms|4.5px|0.45|
| Guest |21|180ms|5px|0.45|
| Finisher |24|200ms|6px|0.6|
| Guard break |22|180ms|5px|0; existing guard/body layers remain|
| Boss contact |26|200ms|7px|0.6 on outgoing hits only|

`ImpactFeedback` owns presentation bookkeeping only. Four marks and24 particles
per rendered frame, at most12 active marks, at most32 target-history entries.
Normal per-receiver mark interval75ms; Reduced Motion350ms. Low scales motion/
particle/audio enhancements by0.45, Off removes added marks/shake/accents.
Reduced Motion makes stationary colored stroke marks and stationary impact text,
with zero added particles or shake. Essential health/guard/attack telegraphs,
signature shapes and normal audio remain available at every setting. No new
full-screen fill/flash or strobe is introduced; marks use the existing palette.
Existing procedural fallback hit glow is suppressed/scaled by the same setting.

Camera shake takes the strongest active request, never adds amplitudes, and is
capped at7 logical pixels (vertical factor0.18), decaying with the existing
render delta; shake offsets are integer-aligned. Sparks use at most four alpha
batches/eight stroke-fill calls, and all spokes of a contact mark share one
path. Expired effects are not painted. Per-frame budgets reset exactly once per draw, including when
there are no live effects. Scene context includes screen/arena/wave; a change
clears effect history, particles and shake without resetting logical camera
position. Audio and renderer receive causal events after transition handling,
so old effects cannot survive into pause/loading/comics/results.

The optional `impact-accent` cue reuses two approved heavy-Foley recordings.
It is party-shared, retrigger-limited to150ms and priority35 (below pain,
warnings and outcomes), still inside the existing eight-voice cap. Gain scale
is finite and within[0,1]; no added accent is emitted for misses, casts, blocked
hits or while Off. Existing base damage/guard/signature audio is not replaced.

Preference key `drunkard-impact-v1`, schema `{version:1,level:'off'|'low'|'normal'}`.
Invalid/corrupt reads warn and use Normal for the session without overwriting;
quota/write failures warn but retain the valid session choice. The existing
audio/best/co-op/control keys are not migrated or rewritten. Native buttons
provide keyboard/controller activation and44px touch targets. Settings joins
the existing scrollable viewport layout to keep Done/Back reachable on phones.
No new assets or paid generation; encoded/decoded asset budgets are unchanged.

### Leader encounter flow and binding / issue8

`leaders.js` is the UI binding boundary. It reads the actual living captain/
headliner, validates venue/wave/role/health/phase, and reuses `villainSpriteId`
and `VILLAIN_NAMES` rather than maintaining a second identity list. The
simulation initializes `leaderIntroKeys:[]`; only deliberate UI completion
records a key derived from arena/wave. Keys are unique, limited to the eight
actual encounters and validated. Repeated completion is idempotent and grants
no score, health, alliance charges or progression.

`boss-intro` is a distinct screen, not an opening/victory comic chapter.
The portrait-only first version was rejected by the user. `leader-stories.js`
now owns eight original three-beat narratives: past/motivation, club arrival,
Drunkard confrontation. The common canon is Thessaloniki, with all four fictional
clubs in Ladadika. No real businesses/performers are accused or represented.
`leader-story-art.js` is generated from eight approved pages by
`tools/process-leader-pages.js`; its24 contained panels are registered in the
existing raster manifest. Original pages/provenance (including rejected attempts)
are archived but not embedded in the release.

Back/Next change the panel index without touching the completion ledger. The
third panel's Next action becomes Fight; Skip always completes the whole encounter
story. Arrow keys/controller directions turn panels; native focused buttons use
the existing held-key release gate. Narration, titles and speaker/text lines
remain HTML text rather than generated lettering. Missing/failed art reports
explicitly but leaves story navigation and text usable. Each panel has an alt
description. Requests use a monotonic image token; leaving the intro or changing
panels clears callbacks/src and drops the previous image before loading another.
No reading/auto-start timer; reduced motion has no cinematic movement.

One current640px illustration is resident (about0.93MiB decoded), separate from
the existing0.278MiB portrait canvas fallback;24 encoded scenes total4,149,236 bytes
against a6MiB story budget. The full offline HTML must still pass its64MiB gate.
No runtime provider calls. The user raised the separate art cap to $1.60 total
including previous attempts, and approved the reference-correct pilot as shown
before the remaining batch. Twenty requests are estimated/reserved $1.60, with
no further paid requests authorized at this exhausted cap. All rejected sources
are retained. Every selected page uses four clean approved public hero-pose
references; no ambiguous full hero atlas is used in the selected illustrations.
Each source is1K Nano Banana2 with search/high-thinking disabled; public generated
character references include John's approved fuller design, not real photo uploads.
The existing fixed-step loop runs only in `playing`; card/loading states
therefore freeze all combat movement, damage, actions, guest/AI/revive/buff/
invulnerability timers and simulation time together. No sleep, autoplay timer
or combat hit-stop is added. Input clearing reuses held-key/pad neutral gates.
Fight/Skip completion verifies controller ownership/readiness; Escape/controller
Back skips, and focused native buttons support Enter/Space/touch/confirm.
Focus loss keeps the card visible with an explicit paused note. An obsolete
encounter recovers to deliberate Pause/Resume (or the correct terminal/menu
screen), never silently resumes a changed fight.

The shared rival loader must finish before the card is opened. Its successful
transition may now target `boss-intro` without canceling the just-loaded bank.
A failed combat-art load remains frozen with Retry/Main Menu. Portrait-only
failure is logged/notified and hides the portrait in favor of text, without
blocking completion. `drawLeaderPortrait` draws a static actor copy using the
currently loaded atlas, never mutating the simulation actor. The same260x280
canvas is reused (291,200 RGBA bytes / about0.278MiB of UI canvas overhead),
with no new atlas bank or generated illustration.

The DOM leader HUD is a direct child above `#play-area`. Touch layout reserves
a56px portrait row or48px landscape row, adjusting the existing grid rather
than overlaying player/touch/attack-lane space. The HUD has an accessible
progressbar, current/max HP, phase text and phase markers. HP/phase binding
uses its own snapshot so an unchanged player HUD cannot suppress boss updates.
Only identity/phase transitions announce a polite live status, not every hit.
Defeated leaders hide the strip even if support enemies remain.

`LEADER_PHASE_THRESHOLDS` and `leaderPhaseAtHealth` in config are shared by
simulation and HUD markers. The previous `<0.68` / `<0.35` behavior is preserved,
including exact-boundary semantics and existing co-op HP scaling. Enemy damage,
speed, cooldowns, patterns and all other tuning are unchanged.

Intro music reuses the actual captain/headliner track at gain0.65; entering the
fight changes intensity without changing source ID. Focus/master/music/mute
policies remain centralized in AudioEngine. Base UI/outcome effects remain
available while combat-effect scopes are disabled.

The completion ledger is serializable and supports restoring an in-memory run
with completed or pending intros. A pre-feature in-memory object without the
field explicitly starts with no completed keys; malformed fields fail loudly.
The issue2 checkpoint module now validates/preserves this field for solo Continue,
including safe metadata-only updates after a completed current-area leader story.
Audio/score/control save schemas remain unchanged; checkpoint DTOs use their own
versioned slot. Post-venue/final chapters use its separate pending/completed kinds.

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
CSS, generated character PNGs, procedural visual venues/effects and local MP3 music/SFX.
Serve dist with any static HTTP host.

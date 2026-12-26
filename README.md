# DRUNKARD / Battle of the Bands

A complete belt-scrolling beat 'em up for the web. Choose one of the four
photo-inspired Drunkard heroes and win over four rival music scenes on their own
home turf after managers dismiss metal as yesterday's trend.
Play solo on desktop/mobile, or bring a second hero for PC local couch co-op.

**[Play online](https://melkor54248.github.io/DrunkardBattleOfBands/)** |
[Source repository](https://github.com/melkor54248/DrunkardBattleOfBands)

Created by **Stratos Kourtzanidis & Drunkard**. The in-game credits highlight the
creators and four band members, with compact artwork/audio acknowledgements.
Full technical and generation provenance remains in the source documentation.

## Abusive / second ally / v1.25.0

The second alliance slot is **ABUSIVE**, using the owner's approved
photo-inspired guitarist: long dark curls, a black sleeveless metal shirt,
dark jeans, boots and a sharp angular black guitar. The face was revised and
approved before creating the animation atlas.

**IRON GUARD** still gives the caller immediate five-second invulnerability.
The former uppercut is now a guitar strike: preparation poses6/7/8, then
one30-damage contact on frame9. Targeting, knockback, contact timing, charges,
cooldown, keyboard2/controller/touch controls and co-op ownership are unchanged.
Other allies and saved charge slots are unaffected.

Sixteen whole-body transparent poses replace the old second-guest bank at the
same4MiB decoded size, with a pixel-identical lossless WebP offline variant.
Only the approved musician-only photograph crop was uploaded for reference;
photographs and photographic reference URLs are not shipped.

## Crystal Tears / Thunder Line / v1.24.0

The first alliance slot is now **CRYSTAL TEARS**: the owner-approved drummer
in a black cap, decorated/strass metal vest, open white short-sleeve shirt over
a black/red metal T-shirt, torn jeans and chains, carrying two drumsticks.

**THUNDER LINE** casts three ranged thunder strikes instead of the former
Riffstorm punch/kick/guitar combo. The drummer enters near you and stays planted
while casting at the original call-time targets. Damage remains32/32/31 per
target, with the same contact schedule,720-unit forward targeting/75-depth lane,
one charge and five-second cooldown. Moving outside that original call lane
can make a target miss; new-wave enemies are never added to the captured roster.
The final double-stick visual still resolves only one31-damage contact.

Lightning starts at the actual drumstick tips and fades as small jagged/forked
bolts. Reduced Motion keeps static straight-line strike feedback. Keyboard1,
controller alliance selection/call and touch slot1 remain unchanged, as do all
four other allies and saved charge-array slots.

Photo references were used only with explicit approval, cropped to this drummer
and kept private; original photos and their CDN URLs are not committed. The
approved generated character/atlas has provenance and a lossless offline variant.

## Dedicated signature animations / v1.23.0 / issue16

Each hero now has a different full-body/instrument signature sequence, not a
recolored generic heavy attack:

| Hero | Signature motion |
| --- | --- |
| Orestis | Torso coil, broad horizontal guitar-body sweep and controlled recoil |
| Sakis | Three percussion contacts: stick strike, crossed-arm stroke and final two-stick downward hit; no reused kick |
| Savvas | Raised angular bass, deep heavyweight slam and grounded recovery |
| John | Braced V-guitar windup, powerful forward drive and full follow-through |

The accepted likenesses, Savvas's asymmetric tattoos and John's stocky build
remain. Ordinary attacks and the retsina raise/sip/lower sequence are unchanged.
Damage, contact times, range, Hype cost, buffs, interruption and controls still
come from the existing signature rules. No hit-stop or balance change.

The selection screen's **RETSINA / SIGNATURE** preview uses the new art too.
Signature art participates in existing frozen loading/Retry/Menu handling;
preview failures have an explicit Retry Signature Art button. Reduced Motion
retains essential attack feedback and the existing deliberate preview-play option.

Source PNGs and pixel-preserving lossless WebP offline variants have provenance.
One existing intro image also uses a lossless offline variant to make room;
its source PNG and appearance are unchanged. Modern WebP-capable browsers are
required for the optimized offline build. Rendering/image/payload caps stay intact.

[View old-art versus dedicated-contact comparisons](public/assets/generated/signatures/review-signatures.jpg).

## Illustrated stage backgrounds / v1.22.0 / issue15

Every venue now has **three distinct graphic-novel backgrounds**: twelve rooms
in total, replacing the simple procedural stage scenery during gameplay.
Disco uses rainy Ladadika frontage, a mirrored amber hall and golden showroom;
synth-pop moves through a neon arcade, prismatic gallery and rooftop skyline;
EDM uses a loading dock, generator hall and reactor-themed concert stage;
Greek pop has a velvet terrace, gilded ballroom and crimson royal proscenium.

Architecture and quiet floor textures are cropped and uniformly scaled as
separate layers to register the unchanged fighting lane. Characters, props,
hazard warnings, pickups, exits and HUD stay gameplay-owned, not baked into the
art. Restrained existing rain/light effects remain Reduced Motion-compatible;
no new hit-stop, combat rules, collision, rewards or checkpoint policy.

Only the current room's background is decoded. Room/venue transitions and guest
art loads use the existing frozen artwork-loading screen with Retry/Main Menu;
failed or cancelled loads cannot start combat with missing or stale scenery.
Desktop fullscreen and mobile layouts use the same backgrounds, as does the
self-contained offline build. The accepted JPEGs total2,123,406bytes and have
source/provenance records; original PNGs and comparison sheets are not embedded.

Before/after reviews:
[Disco](public/assets/generated/backgrounds/review-disco.jpg),
[Synth-pop](public/assets/generated/backgrounds/review-synth.jpg),
[EDM](public/assets/generated/backgrounds/review-edm.jpg),
[Greek pop](public/assets/generated/backgrounds/review-greek.jpg).

## Optional fullscreen / v1.21.0 / issue14

Use **ENTER FULLSCREEN / EXIT FULLSCREEN** in the header from the menu, a fight
or Pause. The whole game enters fullscreen: player/leader HUD, comics, menus,
touch controls and alliance buttons stay inside it. Entry is always your choice;
reload and Continue never enter automatically. No new key binding, orientation
lock, pointer lock or saved fullscreen preference.

On large PC screens (at least1000CSS pixels wide), by default
fullscreen combat shows **only the game and HUD**: no header, on-screen movement/
attack buttons or alliance-button panel. The field uses the freed space without
stretching. Keyboard/controller actions and alliance hotkeys still work.
Pause (default **P**, or controller Start) brings the header/settings controls
back; Escape exits fullscreen and pauses. Menus retain their controls, and
phones/tablets keep on-screen controls. On a touchscreen PC, you can explicitly
enable **TOUCH** from Pause to retain those controls in solo fullscreen.

Entering or exiting during combat **pauses the whole tour** and releases held
input. Release keys/center controllers, then deliberately resume. Escape exits
fullscreen without also resuming the fight or skipping a comic; in windowed
mode the existing Escape Pause/Back behavior remains. Focus loss and rotation
retain their normal deliberate-resume rules. No transition/menu time is added
to active-play statistics, and checkpoints/results/history are unchanged.

Support depends on the browser's **standard Fullscreen API** and permissions.
If unsupported or blocked (including some iPhone/iPad browsers and embedded
views), **FULLSCREEN HELP** explains the limitation; windowed play remains
available. Rejected requests show a dismissible error, not a fake fullscreen
mode. Try opening the game in a supported browser tab. Fullscreen canvas size
keeps its16:9 proportions; DPR stays at most2 and backing storage at most
3200x1800. No extra artwork or dependencies.

## Solo tour ranks and performance / issue11

Version1.20.0 adds compact per-venue summaries to solo victory
and defeat results: **score earned, active play time, actual HP lost, best hit
streak, alliance calls and knockouts**. Only played venues appear. Defeats show
an **unranked partial tour**, not fabricated completed results.

Completed, fully tracked solo tours receive an explained0-100 rank:

`60 * max(0, 1 - damageTaken / (4 * heroMaxHP)) + 40 * min(bestHitStreak / 20, 1)`

**S >=85 / A >=70 / B >=50 / C <50**, using unrounded points. Time and score
are useful feedback, not rank inputs. Alliance guests and audiovisual/input
accessibility preferences incur **no rank penalty**. Results identify the
current **Standard difficulty / no optional gameplay assists**; issue4's
additional presets are not implemented here.

Active time advances only with normal fixed-step gameplay (including walking
to exits), not menus, comic reading, art loading, focus pauses or result screens.
Normal combat still has no hit-stop. Damage is actual HP lost, including hazards;
healing does not subtract it. The streak counts existing uninterrupted damaging
enemy contacts, including signatures/guests, until damage or its normal timeout.
The final health bonus is shown separately from earned venue scores.

**TOUR RECORDS** retains the best completed result per hero plus the last10
completed, fully tracked solo tours, locally only. Best compares performance
points then total score, keeping the earlier record on an exact tie. Defeat
summaries are session-only. No telemetry, online leaderboard or account.
Record errors are explicit and preserve previous records/settings.

Checkpoints now include versioned performance data and a stable tour ID; Retry
rolls metrics back with saved resources instead of adding failed attempts.
Reloading the final comic/results cannot add another history entry for the same
tour. Existing version1 checkpoints migrate without losing progress, but their
unavailable earlier statistics are labeled rather than invented: those tours
remain unranked and cannot replace fully tracked performance bests. Existing
score-only best scores remain available unchanged.

## Continue Tour and solo checkpoints / issue2

Version1.19.0 adds **CONTINUE TOUR**, explicit **NEW TOUR**
confirmation and **RETRY CHECKPOINT** after a solo defeat.

- Saves at each subarea entry, **after** door healing and alliance refills.
  Continue restores the chosen hero, health, Hype, score, elapsed tour time,
  knockouts and charges without applying entry rewards again.
- Mid-fight progress is not saved. Retry/reload starts that area again with its
  saved resources, fresh enemies and safe hazard timers; no carried attacks,
  held-input actions, buffs, pickups or guest actors.
- Earlier broken-prop records stay committed with their earned score. Current
  area progress rolls back together, so replaying a case cannot accumulate
  persistent rewards. Completed leader introductions stay seen: their pre-fight
  completion updates only the seen record, not mid-area resources or score.
- Interrupted venue/final comics resume from their first panel before the next
  fight/results. Completed chapters do not repeat. Final victory is saved with
  its bonus already included; completing/skipping the last comic retires Continue.
- New solo tours confirm replacement of an unfinished/unreadable save. The old
  record remains until the new solo tour actually starts. **Co-op stays
  session-only and never overwrites the solo checkpoint.**
- Artwork loads before play; failure offers the existing frozen Retry/Menu
  flow. Corrupt/unsupported saves remain untouched with explicit recovery.
  Storage failures show a warning and preserve the previous checkpoint.

The versioned checkpoint uses its own local-storage key, separate from audio,
controls and best scores. This is browser-local, not a cloud save: different
profiles, site origins and offline file locations may have separate storage.
Private mode/storage restrictions can make a tour session-only. Avoid playing
the same saved tour in multiple tabs; detected conflicting writes are rejected.

## Sakis attack continuity fix / v1.18.2

The cross-contact, heavy-windup and heavy-contact frames had a hard waist splice:
their authored upper bodies were combined with the neutral pose's lower body.
Those three frames now retain their own connected torso/hips/legs, with missing
source-edge boot tips completed from existing artwork. All13 unrelated poses,
head/upper-arm pixels, animation frame choices, hit timing and combat rules stay
unchanged. No paid generation or extra resident image is needed.

The source/offline build and selection previews use the same repaired atlas.
The owner authorized publication on2026-12-22.

## Fighter likeness corrections / v1.18.1

Standard villains now share the heroes' baseline drawing scale at the same
depth; the accidental villain-only reduction is removed. Agile roles remain
slightly smaller and bruisers/captains/headliners larger. Combat hitboxes,
health, damage and movement are unchanged.

Savvas now uses the owner-approved, photo-referenced asymmetric arm tattoos
across16 gameplay/selection poses, both signature-drinking poses and30 existing
comic appearances. His bald head, long beard, black vest, physique and bass
remain. Comic corrections are composited only into reviewed exposed-arm regions
on the original art; other characters/backgrounds and eight hero-free past
panels retain their exact original pixels. Tiny/background tattoos remain
limited by the original panel resolution, not photorealistic reproductions.

The owner approved an initial pose, then a **$2.40 total correction cap including
that pilot and repairs**. Twenty-six requests estimate/reserve **$2.08**; no
invoice total is claimed. Original photographs and arm crops are not distributed.
See [correction report](public/assets/generated/savvas-tattoo-report.json).
The owner authorized publication on2026-12-22.

## Environmental hazards and breakable props / issue7

**Art revision:** the owner approved the revised animation pilot for campaign
integration. Illustrated cases/speakers are now enabled in all four selected
rooms, with damage states, impact recoil and speaker buildup/discharge/recovery
tied to actual simulation timing. Cases use separated lid/panel/hardware pieces with deterministic
flight/rotation/bounce/settling, and a fixed cabinet with independently moving
cone artwork. The independent new art cap is $1 including repairs; three
requests estimate/reserve $0.24 so far.
To preserve the64MiB live-image cap, the game now keeps only one guest fighter
atlas resident. Calling a different guest briefly freezes combat while their
art loads, preserves the request and spends the charge only on actual summon.
Failure offers Retry/Main Menu; focus loss waits for deliberate resume. All five
guests retain their existing moves. Room transitions release guest/stage art
before rival-bank swaps. Worst-case ready images:50MiB; swaps:62.375MiB.

Version1.18.0 adds interactive stage equipment to **Mirrorball
Floor, Prism Gallery, Generator Hall and Gilded Ballroom**: one selected subarea
in each venue, with fixed placements rather than random blockers.

- **Solid road cases:** illustrated metal corners/latches, wheels and HP strips.
  Normal attacks/signatures break them for **50 points and one water gift**.
  They cannot move; walk around them. Broken rubble no longer blocks movement.
- **Overloaded speakers:** a striped floor rectangle and **1.2-second warning**
  precede **12 damage** during a short active phase. They hurt **players only**,
  never opponents, guest allies or fans. Move out, dodge, jump or use protection.
  Critical warnings remain under Reduced Motion and impact Off.
- Cases resolve once per run, including simultaneous co-op impacts and
  reconstructed area state. Props do not gate doors; hazards become safe when
  the room clears. Area changes release their transient state.
- Two new illustrated sprite atlases, no new audio or hero/boss tuning changes.
  Existing Foley/water pickups are reused. The separate issue2 checkpoint
  layer now persists committed break records with score/resources.

See [stage rules](src/stage.js), [technical design](TDD.md) and [QA evidence](QA.md).

## Leader introductions and health display / issue8

Every venue captain and headliner has an original **three-panel graphic-novel
entrance story**, set in **Ladadika, Thessaloniki**, with a personal backstory,
club arrival and confrontation with Drunkard. All four clubs and villains are
fictional. Eight newly illustrated pages provide24 scenes; narration and
dialogue stay editable rather than baked into the images. **Back Panel / Next
Panel / Fight**, **Skip Intro**, Enter/Space on the focused button, Escape, touch and
controller confirm/back deliberately start combat. There is no reading timer.
Players, enemies, guests, damage and all combat timers pause only while the
card/loading flow is open. Normal fights still have no hit-stop.

The shared leader health/phase strip sits **above the canvas**, not over player
health, attack lanes or touch controls. It reflects the actual scaled health and
phase, including the existing strict below68%/35% transitions. In-world boss
health and attack telegraphs remain. Quiet encounter music continues through
the introduction and rises into the fight without restarting.

Completion keys belong to the run and reset on a new tour, not separately per
co-op player. Solo Continue preserves them through the separate checkpoint
layer; Retry does not force rereading a completed leader story. Focus loss leaves the card
waiting for deliberate completion. Portrait failure leaves readable text and
controls; shared art failure uses the existing frozen Retry/Main Menu flow.
Reduced Motion has no cinematic movement to suppress: portraits/cards are
already static.

The initial portrait-only implementation was rejected in favor of these stories.
After rejecting the first batch's character drift, the user raised the Nano
Banana2 art cap to **$1.60 total including all previous attempts and repairs**.
They approved a corrected Platform Titan pilot as shown before the remaining
seven pages were generated. Each selected page now references a clean approved
pose for **all four heroes**, including bald Sakis in plaid, bald/bearded Savvas
in black and John's fuller black-clothed design. All eight selected pages were
visually checked; the owner authorized committing, deploying and closing issue8
after reviewing the repaired batch.
Twenty requests estimate/reserve $1.60; no invoice total is claimed.
The band photo is not uploaded or altered. Original pages
and request provenance are retained with the source; only contained, locally
processed panels are embedded. See [story authoring report](public/assets/generated/leaders/authoring-report.json).
No new audio requests or gameplay tuning changes.

## Combat impact / issue10

The user explicitly chose **visual/audio feedback only, with no hit-stop**.
Combat, input buffers, movement and timers never pause or slow for an impact.
Actual light/heavy/finisher, guest, boss and guard-break contacts receive
weight-specific marks and bounded shake. Casts and misses do not create impact
shake or extra impact accents; signature geometry still acknowledges the move.

Settings offers **Impact feedback: OFF / LOW / NORMAL**, saved separately under
`drunkard-impact-v1`. Off retains damage/guard labels, health, telegraphs,
signature geometry and the normal soundtrack/effects. Reduced Motion gives
stationary low-opacity marks with no added particles/shake. Settings uses the
same scrollable full-height layout as Help/Controls on small screens.

New accents quietly reuse already approved body-impact samples at low priority.
There are no new audio/image assets, paid requests, damage buffs, camera-state
mutation of fighters, input changes or gameplay-clock changes.
The [technical budget](TDD.md) and [verification record](QA.md) document caps,
timing and remaining subjective/device checks.

## Sound effects / issue13

The effects layer uses40 small, locally bundled original AI-assisted samples.
The user requested a more realistic revision: physical hits, movement, guards,
falls and bottle handling use dry natural-Foley descriptions rather than cartoon
percussion. Short, restrained generic adult grunts now accompany confirmed
damage to both players and opponents. They are fictional, nonverbal reactions,
not imitations or recordings of band members. The pain bank has four male, four
female and two neutral performances. All28 villain designs have authored voice
profiles matched to their existing sprite provenance; the helmeted EDM grunt
and androgynous synth guard use neutral reactions rather than a guessed gender.
Vocals are not pitch-shifted, and variant cycling avoids immediate repeats.
Guarded hits and misses do not
produce enemy pain. NPC grunts are globally rate-limited; player damage has its
own higher-priority body-impact and vocal layers.

Light/heavy/finisher impacts and four instrument-flavored signatures remain
distinct. The retsina sip/contact order, combat damage and timing, visuals and
the entire music library are unchanged. Effects have non-repeating impact
variants, minimal pitch variation, an eight-voice priority cap and explicit
pause/focus/mute/scene cleanup. UI and outcome cues are allowed outside combat,
but stale gameplay sounds are not queued or replayed late.

Existing master/effects/mute controls and saves remain independent of music.
The sample bank is mono, decoded with at most two concurrent requests, limited
to8MiB decoded and1MiB encoded. Every sample is embedded in the offline HTML.
Generation, rejected candidates and the realism repair pass share the separately
approved **$0.50 total cap**; exact estimates/reservations and original request
records are in [SFX provenance](public/assets/sfx/authoring-report.json).
No band recording was uploaded, cloned or sampled. No runtime AI or streaming.
The soundtrack's previous budget is not reused.

For reproducible local processing of the preserved generated sources:

```powershell
node tools\process-sfx.js --staging C:\sfx-sources --plan C:\sfx-plan.json --repairs C:\sfx-realistic-repairs.json --voices C:\sfx-voice-variety.json --ledger C:\sfx-budget.json --ffmpeg C:\tools\ffmpeg.exe
```

FFmpeg is authoring-only, not a runtime/test dependency. Full-tour listening,
naturalness and headphone/speaker/real-device approval remain manual QA.
Refreshing a local source preview starts a new run; existing open tabs keep
their already decoded sample bank until refreshed.

## Venue music / issue9

The soundtrack now has12 locally bundled instrumental arrangements: venue,
captain and headliner themes for disco, synth-pop, EDM and Greek pop. Disco's
base theme uses the user-approved relaxed direction; bosses increase intensity.
Area/leader-phase changes shape the mix without restarting the current track.
Drunkard's **Born As Demons**, supplied with composition/master distribution
permission, plays in menus, opening/selection, credits and the final victory.
Other victory comics use a quieter version of the completed venue's music.
Defeat stops music; pause/loading/focus loss freeze it and resume its position.
Music/master/effects/mute retain their existing independent saved controls.
If browser policy blocks sound, use **ENABLE AUDIO** in the header.

Everything is local and embedded in the offline HTML: no streaming service,
runtime AI, YouTube player or uploaded band recording. The long band song uses
the browser's native media decoder, not a full-song Web Audio buffer.
Encoded music is7,772,113 bytes (7.41MiB); the loop-buffer ceiling is32MiB,
separate from the existing64MiB character budget. Full-tour listening and real
mobile/headphone/speaker checks remain on the [QA checklist](QA.md).

Original genre prompts, provider request IDs, source/output hashes, user permission
and measured loudness/loop checks are retained in
[music provenance](public/assets/music/authoring-report.json) and per-track
sidecars. CassetteAI through fal generated13 candidates (one rejected disco
attempt): estimated **$0.208**, conservative reservation **$0.26**, within the
user-approved **$1 total cap including repairs**. These are tariff estimates,
not a reconciled invoice. fal's catalog marked the model commercial-use;
no exclusive AI copyright or unrelated redistribution grant is claimed.
The supplied band WAV is preserved unchanged outside the runtime payload.

For local authoring, provide FFmpeg6.1+ and the preserved source WAVs/ledger:

```powershell
node tools\process-music.js --staging C:\music-sources --band "C:\music-sources\05 Born As Demons.wav" --ffmpeg C:\tools\ffmpeg.exe --ledger C:\music-sources\music-budget.json
```

FFmpeg is an authoring tool only; playing, testing and building need no packages.
The authoring command never calls a generation service or uploads any audio.

## Drunkard wordmark

The original rehearsal-room band photo and start-screen composition are retained.
Only the old typed DRUNKARD lettering is replaced by the band's supplied
[wordmark](public/assets/drunkard-logo.png), in the header and main title.
The logo has a transparent background and contains **DRUNKARD only**: no album
tagline or gas-mask cover image is displayed. The source reference is archived
unchanged; extraction/hash metadata is in
[drunkard-branding.json](public/assets/drunkard-branding.json).
No new image generation or charges. Other colors, gameplay and controls stay
as before, and the wordmark is embedded in the offline HTML.

## Play

The generated **[dist/index.html](dist/index.html)** is self-contained.
Double-click it to play offline in a modern browser. No installation, CDN, or
server is needed for this release file.

For development, from this project folder:

```powershell
npm run dev
```

Open <http://127.0.0.1:5197>. Requires Node.js 18+. There are no packages to
install. Do not double-click the source entry point: its ES modules require HTTP.

If working inside the original workflow scaffold rather than the standalone
game repository, the equivalent command from that scaffold's root is:

```powershell
npm run dev --prefix samples\drunkard
```

If that port is in use, run `npm run dev -- --port 5198`.
Stop the server with Ctrl+C.

## Controllers and remapping / issue3

Open **CONTROLS / KEYS & CONTROLLERS** from the main menu, character selection
or pause. Solo defaults to **KEYBOARD + AUTO CONTROLLER**: connect a standard
Xbox-style or DualSense/DualShock controller, press and release an ordinary
button for browser discovery, then use it. Auto pairs the first controller you
use; it does not let a second pad silently take over during a tour. Keyboard and
solo touch still work. Co-op remains PC-only with explicit P1/P2 assignments.
Device choices show connected controller families or DISCONNECTED/UNMAPPED.

### Default standard-controller layout

| Action | Xbox | PlayStation |
|---|---|---|
| Move / navigate menus | Left stick or D-pad | Left stick or D-pad |
| Strike / heavy / dodge | X / Y / B | Square / Triangle / Circle |
| Jump / signature | A / RT | Cross / R2 |
| Hold revive, co-op only | LT | L2 |
| Select next alliance / call selected | LB / RB | L1 / R1 |
| Pause / resume | Menu | Options |
| Confirm / back or skip comic | A / B | Cross / Circle |

These are defaults, not fixed bindings. The selected alliance is named below
the stage; select/call covers all five, and direct alliance buttons can also be
bound. Menus/comics, character selection, combat, pause, results and replay use
the same intent-based input layer. Last-used device prompts update automatically,
including Xbox versus PlayStation labels; Help shows current bindings for any
profile. Native keyboard menus keep Tab/Enter; Escape always pauses/backs out.
Comics also accept current mapped movement-left/right keys and native arrows.

### Change bindings

1. Choose **SOLO**, **CO-OP P1** or **CO-OP P2**, then KEYBOARD or CONTROLLER.
2. Controller GAMEPLAY and CONTROLLER MENUS are separate contexts. The same
   button may jump in gameplay and confirm in menus without a conflict.
3. Select either binding slot, release held controls, then press a key/button
   or push a stick fully. Escape or CANCEL CAPTURE leaves the binding unchanged.
   Controller Back also cancels keyboard capture; controller buttons remain
   capturable in controller mode, after which Cancel can discard the draft.
4. Clear unused alternatives, or use RESET PROFILE / RESET ALL DEFAULTS.
   The existing solo WASD/arrows/J-K-L and split-keyboard layouts remain defaults.
5. Resolve every displayed conflict and press **APPLY / BACK**. Until Apply,
   changes are only a draft; Cancel/Back discards them. The current controller
   menu-pause binding also applies the draft, making the editor usable by pad.

Each action accepts up to two inputs. Required gameplay/menu actions cannot be
left unusable; alliances need all five direct bindings or both select and call.
Two players sharing a keyboard cannot share gameplay keys (shared pause is OK);
one pad cannot own both players. Keyboard checks use physical key codes, so
printed letters on non-US layouts can differ. Browser/system shortcuts, Escape,
Home/system controller buttons and chords are not remappable.

The shared stick dead-zone slider ranges5-50% (default24%). Outside it, stick
deflection gives proportional speed; diagonal/mixed-device intent is normalized
so it cannot boost maximum speed. Digital movement stays full speed. Button holds
repeat strikes normally, jump still requires a new press, taps keep the existing
120ms buffer, and menu directions have delayed repeat rather than repeated confirm.

Apply persists validated controls under `drunkard-controls-v1`, independently
of solo preferences/best and co-op best. Corrupt/unsupported/conflicting saves
warn and use session defaults without overwriting the old record automatically;
write/quota failures warn while the valid session layout continues working.
Refresh retains valid bindings. Device indices are browser slots1-4, not a
hardware fingerprint; reconnects/browser restarts can change their numbering.

Focus loss, assigned-controller loss or replacement pauses the whole tour.
Reconnect, release keys/center sticks, then resume deliberately; held confirm/
attack input cannot auto-resume or leak into gameplay. To continue without a
missing pad, choose Keyboard in Controls and Apply while paused. Changing a
device never changes party size or silently ends a tour.

Source and self-contained file:// builds use the native Gamepad API, no service,
SDK, runtime dependency or new artwork. Standard mapping is required; unmapped
devices/permission blocks are reported. Gamepad API availability and audio
unlock policies remain browser-dependent; a browser may require a native user
gesture for sound. On touch devices, TOUCH can hide the existing dock for more
space when using a controller. No online/mobile co-op or save checkpoints added.
Automated/browser Xbox and PlayStation checks use emulated standard API packets;
physical hardware and subjective stick-feel review remain manual QA.

## PC local two-player co-op / issue12

On character selection choose **2 PLAYER / PC LOCAL**, then use **P1 / P2** to
choose two different band members. Selecting the other's hero swaps them.
**KEYS / CONTROLLERS** assigns each player a split keyboard or a distinct
standard-mapped controller, before the tour or while paused. Join/leave only
between tours; no online networking and no mobile co-op. Touch-capable Windows
laptops remain supported; a narrow PC window does not change the mode.

| Default action | P1 keyboard | P2 keyboard | Standard controller |
|---|---|---|---|
| Move | WASD | Arrows | Left stick / D-pad |
| Strike / heavy / dodge | F / G / H | J / K / L | X / Y / B |
| Jump / signature | Space / R | Enter / O | A / RT |
| Hold to revive nearby teammate | T | Right Shift | LT |
| Alliances | 1-5 | 6, 7, 8, 9, 0 | LB cycles, RB calls; selection shown below stage |
| Pause | Escape / P | Escape / P | Start |

Use one keyboard, keyboard + controller (either player), or two controllers.
Shared keyboards can have hardware rollover limits; two controllers are
recommended. Controller numbering uses browser slots1-4: connect a controller
and press a button so the browser exposes it. Unsupported/nonstandard mapping
is reported rather than silently interpreted. Solo controller combat and
validated per-profile rebinding are now available; see issue3 controls above.

With default bindings, either player can navigate shared menus/comics: D-pad focuses, A activates,
B backs out/skips the comic, left/right changes device selections, and Start
resumes from pause. Native keyboard/mouse menus still work. Release held
buttons/sticks after a screen change; reconnecting never resumes automatically.
Focus/visibility loss or assigned-controller disconnect pauses the whole tour.

Each player has independent health, Hype, cooldowns and hero stats. There is no
friendly fire; score, combo streak and five alliance charges are shared. Guest
origin, immediate shield/Overdrive and hit Hype belong to the caller. For the
mouse alliance buttons choose **CALL AS P1 / P2**; keyboard/controller calls
always belong to their own player. Simultaneous valid calls resolve P1 first,
and only one charge is spent. The nearest injured living hero collects water
(equal distance: lower health ratio, then P1); water never revives.

A fallen hero stays visible and reachable; hold revive nearby for2 uninterrupted
seconds to restore35% health and2 seconds of invulnerability. Releasing,
leaving range or the helper taking damage resets progress. Holding revive
stops that helper's movement/attacks. Both down ends the tour; one down does not.
The800-unit separation limit stops the moving/knocked-back hero, never drags a
partner or downed body. Both must reach area/venue doors alive; each gets the
existing healing once, while alliance refills remain shared. The final boss
ends the tour with at least one survivor; remaining party HP determines the
final bonus. Regular enemy health is125% of solo, leaders145%; damage and
the four-enemy crowd cap are unchanged. Balance needs human co-op playtesting.

Results and the menu keep a **separate co-op best** without changing existing
solo scores/settings. No mid-tour save/checkpoint is implemented (issue2).
The offline HTML supports the same mode; Gamepad API availability still depends
on the local browser. Existing artwork is reused; no new generation charges.

## Graphic-novel opening

**START THE STORY** opens a six-panel illustrated prologue: unanswered calls,
a dismissive manager, the band's decision to stop asking permission, and a tour
of rival venues to earn new fans. The final panel arrives at Disco Inferno,
then hands off to character selection. This replaces the stolen-slot premise.

Use **NEXT PANEL / BACK** or the arrow keys; **SKIP INTRO** or Escape goes straight
to selection. Read at your pace; there is no automatic page timer. Completion/
skip is remembered only for this page session. **READ INTRO AGAIN** on selection
restarts it; replaying a fight does not force the story again.

Panels keep their full composition on phones and desktops, with independently
readable HTML captions, speaker balloons, image descriptions, focus indicators
and reduced-motion support. Short screens can scroll the story text without
losing navigation. If a comic image fails, the game warns explicitly; text and
Skip still work, and the optional intro does not block valid fighter artwork.

Six initial fal.ai / Nano Banana 2 requests plus four lettering cleanups used
the approved **$0.80 cap** at the verified $0.08/image price. All narrative text
is HTML, not generated image lettering. One reviewed exception is the office's
generic POP/DANCE posters; these are environmental labels, not story dialogue
or real artist branding. No runtime AI, generated voice or video is involved.
Original/repaired PNGs and request provenance are retained; runtime copies are
downsized without cropping for mobile delivery.

## Venue victory comics

After clearing a venue, move through its right exit as before. A two-panel
graphic-novel chapter now shows **all four members playing a live victory set
for that genre's cheering fans**, then travelling to the next venue:

- Disco Inferno concert -> Neon Boulevard.
- Neon Boulevard concert -> Bassline Bunker.
- Bassline Bunker concert -> Bouzoukia Royale.
- Final Greek-pop concert -> a shared encore for all four scenes -> tour results.

The band earns fans; it does not replace their tastes or turn the audience into
enemies. Sakis plays drums, Savvas bass, and Orestis/John guitars. The final bow
completes the intro's promise: metal wins people over on their home turf.

Use the same **NEXT PANEL / BACK**, arrows, **SKIP CHAPTER / Escape** controls.
There is no reading timer. Completing or skipping loads the next venue, not
character selection; the final **SEE TOUR RESULTS** preserves the earned score.
Combat, timers and guest fighters remain frozen, and no new enemy can attack
under the story. Gate healing, score, Hype, selected hero and alliance refills
are preserved. Missing optional comic art warns but cannot block Continue/Skip.
Focus loss while reading leaves the next fight paused for a deliberate resume.
The header wordmark abandons the current tour and returns to the menu.

Eight balanced fal.ai panels used approximately **$0.64**, below the approved
$1.00 cap, without paid retries. Original PNGs/receipts and derived hashes are
retained; all dialogue is readable HTML. Runtime pictures preserve the complete
composition with the intro's mobile/reduced-motion behavior.

[Review all four illustrated chapters](public/assets/generated/concepts/venue-encores-lineup.png).
The eight runtime panels add about 9.8 MiB of PNGs. The offline HTML embeds all
fourteen comic panels and all character art (about 38 MiB total); this is not a
download-size optimization. Source HTTP loads only the current comic image.

## Expanded campaign / issue 1

The four music venues now have **12 subareas, 48 encounter sets and176 opponents**,
up from eight waves/27 opponents. Each venue has an entrance, main floor with
a mini-boss, and headline area with a three-phase boss:

| Venue | Areas | Mini-boss | Headliner |
|---|---|---|---|
| Disco Inferno | Golden Queue -> Mirrorball Floor -> Midnight Showroom | Platform Titan | Mirrorball Monarch |
| Neon Boulevard | Neon Arcade -> Prism Gallery -> Rooftop Transmission | Prism Sentinel | Neon Regent |
| Bassline Bunker | Loading Dock -> Generator Hall -> Reactor Stage | Stackbreaker | Circuit Sovereign |
| Bouzoukia Royale | Velvet Terrace -> Gilded Ballroom -> Royal Headline | Golden Maestro | Velvet King |

Fifteen new original character designs bring the villain roster to **28**.
Every genre gains a counter guard and a circling/lunging flanker, not just
palette swaps. Frontal light hits bounce off a ready guard: break it with HEAVY,
attack from behind, or use your signature/allies. Watch the marked lanes for committed
charges. Mini-bosses/headliners add sweep, charge or pulse patterns below68%
and35% health, with visible windups and recovery windows.

Each area has four mixed fights, with at most four opponents on screen. Clear
them, then move right through the marked doorway. Interior doors restore18
health and the first spent alliance charge; venue exits still restore30 health
and all charges. Concert/travel comics play only after the whole venue, not
between its rooms. Your hero, score, Hype and settings carry through.

The12 procedural environments add marquee alleys, wet loading docks, a fountain
terrace, glass/city frontage, mirrorball dance tiles, prism fixtures, generator
racks, chandeliers, a rooftop skyline and headline-stage risers/LEDs. Rain,
reflections and layered lights are cosmetic and respect reduced motion.
One background canvas is cached; only the area's needed enemy art is loaded.

Pacing intent is **3–4 minutes per venue /12–16 minutes total for a first-time
player**, not forced waiting or inflated health alone. Human timing still needs
playtesting. The repeatable aggressive legal-input bot clears all176 opponents
with all four heroes in215–233 simulated seconds total, excluding comic reading;
that is a speedrun/lower-bound benchmark, not proof of typical human duration.
Run `node tools\measure-campaign.js` to reproduce it.

The approved fal.ai batch used40 successful requests (15 concepts,15 original
sheets,10 repairs), approximately **$3.20**, reaching the approved cap.
All accepted/rejected sheets and provider receipts remain retained; old artwork
is unchanged. [Review the15 new characters](public/assets/generated/concepts/campaign-expansion-lineup.png).
New twelve-frame atlases use256px cells and a128,240 pivot, drawn at1.25 scale
without changing hitboxes. The37 character atlases measure about15.3MiB PNG /
150.9375MiB catalog pixels, but subarea loading keeps steady character images
at most63.375MiB and rival-bank overlap at most61.75MiB with guests released.
These estimates exclude browser/GPU duplicate allocations. The offline HTML
contains all art and is roughly44MiB; source HTTP defers later-area images.

## Four members, four play styles

The supplied band photo appears on the menu and selection screen. Left to right:

| Photo reference | Member / class | Role | Health | Speed | Damage |
|---|---|---|---|---|---|
| Denim vest, short hair, beard, guitar | Orestis / The Shredder | All-rounder | 140 | 245 | x1.00 |
| Bald, plaid shirt, drumsticks | Sakis / The Engine | Speed | 120 | 285 | x0.90 |
| Bald, long beard, leather vest, bass | Savvas / The Low End | Tank | 180 | 215 | x1.08 |
| Bandana, sunglasses, fuller build, leather jacket, guitar | John / The Outlaw | Power | 130 | 235 | x1.25 |

Member names were supplied by the user. Class subtitles are game nicknames.
John's current appearance follows the
[approved fuller-build concept](public/assets/generated/concepts/bandana-concept-v2.png):
a rounder waist/abdomen beneath the open leather jacket, with his original face,
bandana, sunglasses and V guitar. The same design is used in all16 gameplay/
selection poses and all14 opening/victory comic panels. This is visual only:
health130, speed235, damage multiplier1.25, move timing and hitboxes are unchanged.
Real band photographs remain untouched. Earlier source art is retained as history.
Hero art is original stylized illustration inspired by the photo, not
photorealistic likenesses. Version 1.1 replaces the block figures with detailed
faces, layered shading, stitched outfits, instrument hardware, larger
high-DPI selection portraits, and photo-cropped HUD portraits.
Each hero now has a mechanically distinct signature; the shared radial Mosh
has been replaced as described below.

### Retsina-first signatures / issue6

At100 personal Hype, press the existing special input: solo **E** or the named
touch button; co-op **R / O / RT**. The hero must be grounded. Every activation
first raises a retsina bottle, takes a sip, then lowers it before attacking.
The sip lasts0.60s and stops movement; it is cosmetic, never heals, requires no
inventory item and costs no additional resource. Normal hero appearances and
John's approved fuller build are preserved.

| Member / signature | Shape and role | Base damage | Contact after sip | Attack duration after sip |
|---|---|---|---|---|
| Orestis / Feedback Frenzy | Forward fan, reach210, half-depth45-90; broad knockback380 |58 |0.14s |0.72s |
| Sakis / Blast Beat | Three forward strikes, reach115, half-depth45; stay close |18 per beat |0.08 /0.22 /0.36s |0.68s |
| Savvas / Subsonic Doom | Radial ellipse240x135; push650 and1.1s stun |36 |0.28s |1.00s |
| John / Wall of Death | Narrow forward wave, reach320, half-depth55; push780 |92 |0.42s |1.10s |

Base damage uses each hero's existing power multiplier:58,16x3,39 and115
actual damage. Facing commits until recovery. Only Savvas reaches behind.
All signatures break guards, but the vulnerable sip/windup can be interrupted
by damage or dodge, cancelling unresolved contacts. Hype is spent immediately
and never refunded; signature hits/KOs cannot recharge their own Hype.
Brief0.16s protection begins at each actual contact, not at activation.
Abusive's existing shield can still protect a sip. Overdrive speeds the
attack/recovery to60% duration but preserves the full readable0.60s sip.
Player/guest attacks still generate Hype normally; co-op ownership stays personal.

Choose **RETSINA / SIGNATURE** in character previews to watch each full sequence.
Selection notes, help, dual HUDs and the named touch button describe the chosen
move; inputs and all five backstage alliance identities remain unchanged.
Damage, ranges, shapes, contacts, stun, cost and recovery live centrally in
`src/signatures.js`, independent of image size and frame rate.

Four accepted two-frame drinking strips use original approved-art references
and real alpha. Ten generation requests, including rejected layouts/repairs,
estimate **$0.80**, under the approved **$1 cap**. Orestis's two poses were
generated separately after three invalid collage layouts. No private photos
were uploaded. The four resident atlases add only0.625MiB decoded, keeping the
largest steady character set at64MiB. Sources, receipts and the ledger live in
the existing generated-art folders; `tools/process-drinks.py` reproduces imports.
The offline HTML embeds every new asset and uses no runtime AI/network.

Reproduce the accepted drinking imports without making any provider requests:

```powershell
python tools\process-drinks.py --source public\assets\generated\sources
```

The aggressive legal-input solo benchmark now clears all176 opponents in
approximately273-331 simulated seconds versus215-233 before signatures.
The extra sip, vulnerable commitment and no self-recharge deliberately slow
that controller. Savvas needed a360s test ceiling instead of the old300s limit.
These are repeatable bot observations, not proof of typical human duration or
final subjective balance; real-player and physical-controller review is pending.

### Original expanded villain roster / version 1.7

Each genre now has a different grunt, rusher and bruiser design instead of one
character stretched across all three roles. Eight new villains bring the roster
to **thirteen**, including the existing Velvet King:

| Genre | Existing grunt | New rusher | New bruiser |
|---|---|---|---|
| Disco | Mirrorball | Starlight - copper roller dancer | Gold Standard - gold-jacketed bouncer |
| Synth-pop | Velvet Signal | Static - white hair and blue jacket | Chrome - silver-coated enforcer |
| EDM | Drop Unit | Glitch - platinum buns and lime dancewear | Basswall - armored speaker vest |
| Greek pop | Velvet Encore | Spotlight - crimson blazer and ponytail | Velvet Rope - moustached nightclub doorman |

New silhouettes, outfits, faces and animation sheets are original artwork, not
palette swaps or real celebrity portraits. Backed names appear above role/health
labels. In version1.7, stats, hitboxes, timing, eight waves and27 opponents were unchanged;
Starlight's skates are visual character design, not new movement physics.

Review the [eight-character lineup](public/assets/generated/concepts/villain-variety-lineup.png).
The batch used eighteen successful requests (eight concepts, eight sheets,
two attack-pose repairs), approximately **$1.44** at the verified $0.08/image
price, below the approved $2.00 cap.

For mobile memory, only the current arena's three villains load (four in the
final arena including the boss). In that version, gate transitions froze combat while the next
cast loads, then swap complete banks and release old image references. Failure
shows the exact asset with **RETRY ARTWORK / MAIN MENU**; replay loads Disco again.
Leaving a loading screen cancels its requests; losing focus keeps the resumed
venue paused until you explicitly continue.

That version's offline HTML embedded the complete catalog and comic (about22MiB);
arena loading limits decoded images, not that single file's download size.
Source-mode HTTP also defers later venues' image requests.

### Version 1.4 original generated genre rivals

The four genre factions and the Velvet King now use generated animated sprites
matching the heroes' illustrated arcade style:

| Design | Appearance |
|---|---|
| Disco / Mirrorball Mob | Afro, ivory/gold flared suit and platform boots |
| Synth-pop / Velvet Signal | Orange asymmetric hair, silver shoulder panels and cyan-trimmed jacket |
| EDM / Drop Syndicate | Electronic helmet, lime visor and technical stagewear |
| Greek pop / Velvet Encore | Slick hair, ivory blazer, black open-collar shirt and gold chain |
| Velvet King | Broad silver-haired boss, gold lapels and crimson velvet cape |

Each design has a compact twelve-frame RGBA atlas: idle, four walking poses,
short/heavy windup and contact, recoil and knockdown. In version 1.4, grunts, rushers and bruisers
shared the faction design, with existing size/speed differences, width variants,
and readable **GRUNT / RUSHER / BRUISER** labels. The boss has its own art and
**BOSS** marker. Combat stats, attack authority, hit ranges, and campaign content
are unchanged. Rivals are fictional performers, not portraits of real artists.

The villain batch generated ten successful images at the listed $0.08 price,
approximately **$0.80**, below the authorized $1.50 cap. No further paid
generation is needed to play or publish this working tree.
Review the five designs together in the
[villain concept lineup](public/assets/generated/concepts/villain-lineup.png).

### Version 1.3 generated heroes and animation

All four playable members now use generated raster artwork rather than the
procedural fighter drawings. Each hero has a real-alpha 4x4 atlas with 16 authored
poses for breathing, a four-pose walk cycle, jab/cross/kick, heavy attacks, jump,
dodge, recoil, and knockdown. These are limited-frame arcade animations, not
motion-capture or individually generated 60-fps sequences.

The generated concepts, selected source sheets, processing records, and provider
request IDs are preserved under [public/assets/generated/](public/assets/generated/).
The hero batch used balanced Nano Banana 2 generation: 12 image requests
(including repairs), approximately **$0.96** at the verified $0.08 image price,
within the authorized $1.00 cap. The earlier Orestis concept was a separate request.
No key or paid AI connection is needed to play, test, build, or deploy the game.

All four hero atlases, Disco's entrance cast and five guest atlases load before starting.
A missing or malformed starting atlas shows an explicit warning and disables
start rather than silently reverting to old art. Later casts load at every area
door with frozen combat and explicit retry. The offline release embeds all
thirty-seven character atlases and fourteen comic panels.

### Animation timing

Version 1.2 uses adult-proportioned original arcade illustrations,
with a jab/cross/kick combo, overhead instrument swings, planted walking cycles,
jump tuck and landing compression, dodges, hurt recoil, and falling K.O. bodies.
Damage now lands at the visible contact pose, rather than immediately on input.
Wrist-oriented fists and grips replace the old oval hands; fretting and
strumming hands stay attached to the instruments throughout the authored motion.

On character selection, use **ANIMATION PREVIEW** to compare all four members'
stance, walk, combo, heavy, jump, dodge, hit, and K.O. poses. **PAUSE PREVIEW**
freezes the comparison. Reduced motion disables preview autoplay by default.
Pushes to `main` publish the tested build to the public Pages site; rebuilding
locally alone does not publish a new version.

## Controls

The table below lists default solo bindings. Controls and Help show your current
saved keyboard/controller profiles, including all remaps.

| Action | Keyboard | Touch |
|---|---|---|
| Move across belt / depth | WASD or arrows | Slide on eight-way thumb pad |
| Three-hit combo | J, hold or tap | Hold STRIKE |
| Heavy instrument strike / bass slam | K | HEAVY |
| Jump / airborne strike | Space, then attack | JUMP, then STRIKE |
| Invulnerable dodge | L + direction | DODGE + direction |
| Hero signature, retsina sip first | E at100 Hype, grounded | Named signature button |
| Allied band assists | 1-5 | Named ally buttons below stage |
| Pause | Escape / P | Header PAUSE |

Touch controls appear automatically on touch-capable devices (including hybrid
laptops) or windows narrower than 1000 pixels. **TOUCH** in the header overrides
visibility for this page session; refreshing restores automatic detection.
Hold movement and an attack with separate fingers. Sliding across the pad changes
direction; its center and the area outside it stop movement.

During touch play, controls fit the viewport: below the stage in portrait,
beside it in landscape, with all five allies along the bottom. Targets are at
least 44 CSS pixels, safe-area insets are respected, and the stage stays 16:9.
Landscape is recommended for a larger stage. The signature button shows current Hype and is
disabled until full and grounded. Rotating pauses the fight; focus loss also pauses and clears
held controls. Existing keyboard layouts remain available as resettable defaults.

Line up on the depth axis before attacking. Windup areas show where an enemy
will strike. Heavy blows interrupt attacks and push groups back. Land hits to
build Hype; create a safe opening to sip and use your member's signature. Green water pickups restore health.
The floor ring shows dodge recharge. Clear four encounter sets, then move right through
the gate. Defeat the Velvet King and the remaining fighters to win.

## Genre war and backstage allies

| Arena | Fictional rivals | Visual identity |
|---|---|---|
| Disco Inferno | The Mirrorball Mob / disco | Mirrorball, amber beams, curls, flared trousers |
| Neon Boulevard | The Velvet Signal / synth-pop | Neon city windows and angular silver/cyan stagewear |
| Bassline Bunker | Drop Syndicate / EDM | LED equalizer walls, decks, helmeted performers |
| Bouzoukia Royale | The Velvet Encore / Greek pop | Velvet curtains, columns, white suits |

| Key | Ally | Assist |
|---|---|---|
| 1 | Crystal Tears | Drummer casts 32/32/31 ranged thunder from his sticks into the captured forward lane |
| 2 | Abusive | Guitarist strikes nearby targets for30 damage; immediate five-second invulnerability |
| 3 | Steel Revenants | Steel Rider enters and slams nearby targets for 20 damage and three-second stun |
| 4 | Redline Riot | Overdrive delivers a 12/12 dash combo; immediate six-second movement/attack-recovery boost |
| 5 | Ashen Requiem | Pit Reaper leaps between current-wave targets with 42-damage spinning strikes |

Each alliance holds one charge, with five seconds between calls. Interior doors
restore the first spent charge; venue exits refill all, never between encounter
sets. Buttons show readiness and remaining
shared cooldown, and support pointer or keyboard activation. Only one guest can
perform at a time; the called button reads **ON STAGE** until the fighter exits.
Damage now lands on the visible hit frames, not when you press the button.
Target IDs are chosen at call time; dead opponents are skipped and new waves
are not added. Guests enter, approach, attack, recover and run off-screen.
Crystal Tears and Abusive are owner-requested photo-inspired allies.
The other three alliances remain fictional heavy-metal-inspired fighters,
not endorsements or portraits of famous band members. No copied logos,
recordings, lyrics, or signature characters from unrelated bands are included.

Review the [original guest lineup](public/assets/generated/concepts/backstage-guests-lineup.png).
The approved balanced fal.ai batch used twelve successful image requests
(five concepts, five sheets, two repairs), approximately **$0.96**, below the
$1.50 cap. Legacy Riffstorm (now replaced by Crystal Tears) used recorded pose composites to preserve the carried guitar
while combining generated punch/kick and repaired instrument-slam cells.

Each guest has sixteen real-alpha 256px cells, drawn at 1.25 scale. The five
atlases total 20 MiB decoded. They are released before old/new villain banks
overlap at a gate and reloaded after the new cast is ready: final steady
hero/rival/guest images peak at63.375MiB in the expanded campaign, within the64MiB image budget.
This is not a GPU/low-end-phone guarantee. The offline HTML still embeds the
whole catalog (about44MiB with the campaign/comic expansions); no runtime generation or paid connection is used.
Reduced motion removes the decorative aerial spin and reduces its hop, not
hit timing or combat results. Pausing freezes the guest with the world.

## Included

- Four genre-specific venues, twelve subareas,48 mixed encounters and176 opponents.
- Four playable members, five regular enemy roles, four mini-bosses and four phased headliners.
- Directional combos, multi-target heavy swings, knockback, jump attacks,
  invulnerability, telegraphs, score streaks, healing, and a complete win/lose loop.
- Photo-backed main menu, character selection, how-to-play, credits, pause,
  settings, victory, defeat, replay, and touch controls.
- Five animated alliance guests plus original procedural riffs, drums, and event sounds.
- Local best score and audio/accessibility preferences; explicit storage warnings.
- Theme-aware DOM and Canvas, capped-DPI rendering, and reduced-motion setting.

## Test and build

```powershell
npm test
npm run build
npm run preview
```

The build produces a single offline HTML file, including the user-supplied photo,
CSS, JavaScript, generated hero/villain atlases, and procedural stage/audio assets. Preview serves that release at
<http://127.0.0.1:5197>. Build output is ignored by Git and can be regenerated.
The scaffold's root test runner does not run this game's independent test suite.

`npm run validate:assets` checks the actual PNG pixels, alpha, frame bounds,
ground baseline, provenance hashes, memory limits, clip selection, and loader
failures. The ordinary `npm test` includes these checks.

Optional art-authoring tools use Python 3.10+ and Pillow 12.1.1:

```powershell
python -m pip install -r tools\requirements-art.txt
python tools\process-sprites.py --source-dir public\assets\generated\sources --project .
python tools\process-sprites.py --source-dir public\assets\generated\sources --project . --villains
python -m unittest discover -s tools -p test_process_sprites.py
```

The processor reproduces the checked-in atlases and generated runtime metadata
from the preserved provider outputs. It performs no network calls or paid generation.

## Public deployment

The standalone repository deploys through
[.github/workflows/deploy.yml](.github/workflows/deploy.yml).
In repository **Settings > Pages**, set the source to **GitHub Actions**.
Every push to `main` runs the full regression suite, builds the self-contained
release, and deploys only the generated site to GitHub Pages. Deployment can also
be started manually from the workflow's **Run workflow** button.
No npm install, paid hosting, deployment secret, or provider API key is required.

The workflow expects the game at the repository root. It is not intended to
deploy the surrounding workflow scaffold. The supplied photo is public alongside
the game; no credentials or developer-machine configuration should be committed.

## Structure

```text
drunkard/
  .gitignore
  .github/workflows/deploy.yml
  GDD.md
  TDD.md
  QA.md
  README.md
  package.json
  index.html
  public/assets/drunkard-band.jpg
  public/assets/generated/
    *-sprites.png
    *-sprites.json
    *-sprites.provenance.json
    concepts/
    intro/
    encores/
    sources/
  generated-assets.json
  src/
    config.js
    signatures.js
    animation.js
    sprite-data.js                 (generated)
    villain-data.js                (generated)
    assist-data.js                 (generated)
    drink-data.js                  (generated)
    assists.js
    sprites.js
    simulation.js
    input.js
    coop-input.js
    bindings.js
    device-input.js
    controls-ui.js
    intro.js
    encores.js
    renderer.js
    audio.js
    save.js
    main.js
    style.css
  tests/game.test.js
  tests/animation.test.js
  tests/sprites.test.js
  tests/input.test.js
  tests/coop.test.js
  tests/controls.test.js
  tests/signatures.test.js
  tests/intro.test.js
  tests/encores.test.js
  tests/campaign.test.js
  tests/villain-loading.test.js
  tests/assists.test.js
  tests/assist-assets.test.js
  tests/png.js
  tools/build.js
  tools/server.js
  tools/measure-campaign.js
  tools/process-sprites.py
  tools/test_process_sprites.py
  tools/process-intro.py
  tools/test_process_intro.py
  tools/process-assists.py
  tools/test_process_assists.py
  tools/requirements-art.txt
  dist/index.html                 (generated)
```

## Art, audio, and replacement

The supplied band photograph is included unchanged; the read-only original was
not edited. Hero and villain artwork was generated through fal.ai with the user's
authorization and then processed into RGBA animation atlases. The comic intro
uses six separately generated illustrations. Gameplay venues, lighting and
effects remain procedural Canvas art. Music and effects use local MP3 assets
through Web Audio; the band-authorized Born As Demons recording is included.

Visual contracts live in [src/renderer.js](src/renderer.js): `drawFighter`
renders an actor with ground-contact origin `(x,y)`, facing, pose, and jump
height. Preserve that origin, the roughly 80x220 logical-pixel standing fighter envelope,
depth sorting, telegraphs, and collision rules when replacing art. The four
hero IDs and appearance traits live in [src/config.js](src/config.js).
The main-menu photo can be replaced at the same JPEG path and rebuilt.
Character frame selection/loading is owned by [src/sprites.js](src/sprites.js),
with generated layouts in [src/sprite-data.js](src/sprite-data.js) and
[src/villain-data.js](src/villain-data.js). Keep the 320x320 cell, `(160,300)`
ground pivot, hero sixteen-frame order and villain twelve-frame order when
replacing atlases. Source pixels and runtime collision logic are independent.

Comic copy and stable panel IDs live in [src/intro.js](src/intro.js).
To reproduce the accepted runtime PNGs without paid generation:

```powershell
python tools\process-intro.py --source-dir public\assets\generated\sources\intro --project .
python tools\process-intro.py --source-dir public\assets\generated\sources\encores --project . --encores
python tools\process-assists.py --source-dir public\assets\generated\sources --project .
python -m unittest discover -s tools -p "test_process_*.py"
```

This optional authoring step uses the existing Pillow requirements; gameplay,
Node tests, build and deployment do not require Python.

Audio contracts live in [src/audio.js](src/audio.js): retain `unlock`, `apply`,
`tick`, and `play(type, signatureId, event)` when replacing sound assets. Keep
master/music/effects buses, gesture unlock, pause handling, and persisted levels.
Replacing audio requires updating its presentation module. Generated hero art
uses the registered atlas paths; run the processor and rebuild after changing
source sheets. An unreferenced PNG or WAV does not change the game.

For generated production art/audio, `/generate-assets` can generate and integrate
replacements when `FAL_KEY` is configured. Review costs and authorize generation
first; keep provenance and re-run tests/build plus visual and audio checks.
Do not upload the band photo to an external generation service without approval.

## Next playtest

Tune opponent health, windup durations, and hero stats in the config module.
The supplied real names are already wired throughout selection, HUD, and results.
Ask the band to review the likenesses and class nicknames, then commission or
generate final animated sprites if desired.
See [QA.md](QA.md) for verified coverage and remaining human/device checks.

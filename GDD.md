# Drunkard: Battle of the Bands

## Player promise

A short, complete, single-player belt-scrolling beat 'em up about winning over
new audiences after music managers dismiss heavy metal as no longer trendy.
Choose one of the four Drunkard members from the user-supplied band photo and
challenge fictional disco, synth-pop, EDM, and Greek pop rivals in their own
venues, earning the crowd rather than chasing trends. Left to right, the heroes are Orestis, Sakis, Savvas,
and John, as named by the user. Class subtitles are game nicknames. Cartoon combat only;
the title is a band name, not an alcohol mechanic. All music and characters are original.

## Pillars and core loop

Read the crowd, move along the depth axis to line up opponents, commit to a
directional combo, then dodge the counterattack. Risk getting surrounded to build
Hype and cash it in with a crowd-clearing Mosh special.

Every 20-40 seconds: approach a pack, group opponents, attack, evade a telegraph,
collect a recovery pickup, clear the gate, and move right. Target first session:
1-4 minutes; expert clears can be substantially faster.

## Concrete rules and acceptance criteria

| ID | System | Rules / observable acceptance |
|---|---|---|
| C1 | Belt movement | WASD/arrows move horizontally and in depth; speed is normalized diagonally. Fighters only hit opponents in their depth lane. |
| C2 | Combo | J chains a jab, cross, and kick while held or tapped; the kick has extra damage and knockback. Contact occurs at 50/50/70 ms, with 240/260/340 ms total durations. Facing commits until recovery. Jumping adds damage. |
| C3 | Heavy | K winds up an instrument-powered heavy strike; contact at 140 ms, recovery completes at 580 ms. Guitarists swing, Sakis strikes with sticks, and Savvas calls a forward bass slam. It hits multiple enemies and knocks them back. Dodging or taking damage before contact cancels the pending blow. |
| C4 | Evasion | Space jumps; L dodges in the movement/facing direction with a visible cooldown and invulnerability. |
| C5 | Crowd control | Every landed blow builds Hype. At 100 Hype, E starts a radial Mosh blast with contact at 100 ms and 700 ms total duration; it knocks back nearby enemies and grants brief invulnerability. |
| C6 | Opposition | Grunts approach and punch, rushers move faster, bruisers hit harder. Attacks telegraph before impact and can be dodged or interrupted. Boss uses a radial slam with a marked danger area. |
| C7 | Campaign | Four arenas: Disco Inferno (Mirrorball Mob), Neon Boulevard (Velvet Signal), Bassline Bunker (Drop Syndicate), Bouzoukia Royale (Velvet Encore). Each has two waves and a locked right exit. There are 27 opponents total. Last wave contains the Velvet King; defeating all final opponents wins. |
| C8 | Recovery | Start at the chosen hero's maximum health (120-180) and 35 Hype. Every third knockout drops a 28-health water pickup; next arena heals 30. Zero health loses. |
| C9 | Scoring | Hits earn damage-based points; knockouts award bonuses; consecutive hits build a multiplier up to x5 and expire after 2.5 seconds. Damage ends the streak. Best score persists. |
| C10 | Screens | Menu, how-to-play, credits, pause, settings, victory, defeat, and live HUD all work with no external services. Replay resets the campaign. |
| C11 | Audio | Original procedural menu riff, heavier fight riff, impact/jump/dodge/pickup/special/result cues. Separate master/music/effects controls and mute persist. |
| C12 | Accessibility | DOM menus, visible focus, readable controls, reduced-motion toggle, no strobing, touch action buttons, landscape hint. Focus loss clears inputs and pauses. |
| C13 | Hero selection | Four selectable photo-inspired heroes: Orestis, denim guitarist (balanced); Sakis, plaid drummer (fast); Savvas, bearded bassist (durable); John, bandana guitarist (heavy damage). Selection changes sprite, name, health, speed, damage, and special label; replay retains selection. |
| C14 | Allied assists | Keys 1-5 or accessible buttons call Riffstorm, Iron Bastion, Steel Revenants, Redline Riot and Ashen Requiem. One charge per alliance/arena; five-second shared cooldown and one active guest. Guests run in, approach targets, visibly attack and exit; damage lands at contact, not summon. All identities and fighters are fictional. |
| C15 | Animation readability | Walk cycles stop at rest and against boundaries; windup, contact, recovery, hurt, dodge, jump, and knockdown have distinct poses. Hands follow the forearm and stay on instrument anchors. K.O. bodies remain noncombatants for at most 850 ms. |
| C16 | Generated hero art | All four playable members render from accepted 16-frame RGBA atlases in gameplay and selection. Frames have a common ground pivot; damage timestamps and physics do not depend on image dimensions. Start waits for valid artwork, and load errors are visible. |
| C17 | Generated rivals | Thirteen fictional designs: a distinct grunt, rusher and bruiser per genre plus the Velvet King, each with a twelve-frame transparent atlas. Existing sizes/speeds, attack timing and campaign counts remain unchanged. Backed names/role labels distinguish characters; windup/contact, recoil and K.O. use distinct poses. |
| C18 | Mobile controls | Eight-way sliding pad and simultaneous held attacks; releasing/cancelling one pointer must not release another. All actions, allies and pause fit portrait/landscape viewports from 320x568 / 568x320 with at least 44x44 CSS-pixel targets and a 16:9 stage. TOUCH overrides automatic visibility; MOSH reflects Hype readiness. Rotation pauses and clears held input. |
| C19 | Graphic-novel opening | Six illustrated panels establish rejection, resolve and rival home turf, ending at Disco Inferno before selection. Next/Back, arrow keys, Skip/Escape, replay and freely paced reading work on desktop/mobile. Text stays editable, images have descriptions, reduced motion disables reveal effects, and missing comic art warns without blocking selection or combat. |
| C20 | Arena art loading | Start waits for four heroes and three Disco designs. Venue gates freeze the world while the next complete cast loads; final venue also loads the boss. Failures name the asset with Retry/Menu controls. Old banks release after successful swaps; menu cancellation and replay must never activate stale venue art. |
| C21 | Guest combat animation | Five distinct original guest atlases, sixteen poses each. Arrival/approach/windup/contact/recovery/exit are simulation-owned and pause with play. Iron Bastion/Redline Riot retain immediate buffs and gain real attacks. Contact poses match HP changes; dead or next-wave targets cannot receive extra guest hits. Gate/death/victory cancels guests. |
| C22 | Venue victory comics | Three two-panel live-concert/travel chapters appear at completed venue exits. Final victory shows a Greek-pop concert and mixed-scene encore before results. Reuse intro Next/Back/Skip/Escape, no timers. Preserve campaign state and exactly-once gate bonuses; no combat or new-venue rendering under the comic. Missing optional art cannot block progress. |

### Villain identity / role ownership

| Scene | Grunt | Rusher | Bruiser |
|---|---|---|---|
| Disco | Mirrorball - original afro/flared suit | Starlight - copper jumpsuit and roller skates | Gold Standard - gold bomber and broad bouncer build |
| Synth-pop | Velvet Signal - original orange hair | Static - swept white hair and blue jacket | Chrome - dark bob and long silver coat |
| EDM | Drop Unit - original lime-visored helmet | Glitch - platinum buns, headphones and lime dancewear | Basswall - shoulder-speaker vest and powerful build |
| Greek pop | Velvet Encore - original ivory blazer | Spotlight - dark ponytail, crimson blazer and gold boots | Velvet Rope - shaved head, moustache and burgundy waistcoat |

The Velvet King remains the independent silver-haired final boss. This is a
visual roster expansion, not new combat archetypes: no new enemy counts, attack
rules, reach or balance changes. Names and role mappings are presentation owned
by `src/sprites.js`; `src/config.js` still owns all mechanical tuning.

### Ally abilities

- Riffstorm / Thunder Line / Thunder Roadie: forward 720-unit lane, 75-unit depth;
  up to 95 damage per target through a 32/32/31 punch, kick and guitar slam.
- Iron Bastion / Iron Guard / Iron Warden: immediate five-second invulnerability;
  a 30-damage uppercut for targets within 280 horizontal / 150 depth units.
- Steel Revenants / Steel Shock / Steel Rider: nearby targets within 370 horizontal /
  160 depth units take 20 damage and three-second stun on the visible ground slam.
- Redline Riot / Overdrive: immediate six-second 55% movement / 40% attack-recovery
  boost, plus a 12/12-damage dash combo in a forward 600-unit / 110-depth lane.
- Ashen Requiem / Rift Storm / Pit Reaper: leap/spinning strike for 42 damage to each
  living opponent in the current wave when called.

Eligible IDs are snapshotted at the call and visited nearest-first. Guests run
in from off-screen, approach each still-living target and attack within melee
reach; they do not remotely apply damage. Entrance takes 0.34s and exit 0.42s;
target distance adds approach time. Once in range, move contacts occur at local
0.22/0.36/0.49s, 0.23s, 0.28s, 0.18/0.30s and 0.25s respectively.
Dead targets are skipped, not scored twice; a newly spawned wave is not silently
added to the call. A call without eligible targets still has an arrival/salute/
exit and spends its charge. Guests are invulnerable scripted support, not new
enemy AI targets or controllable party members. They never obstruct movement.

Assists are intentionally strong but finite. Wave changes do not refill them;
crossing an arena gate does. Alliance labels are fictional heavy-metal-inspired
names, not famous bands; fighters are not specific celebrity likenesses.
This intentionally changes the old instant-damage summons: stun and damage now
wait for visible contact, while shield/Overdrive remain immediate. Score/Hype
follow actual hits; Riffstorm and Redline Riot can generate separate combo hits.

## Input and UI flow

Keyboard: WASD/arrows move; J strike; K guitar; L dodge; Space jump; E Mosh;
Escape/P pause. On-screen pointer controls offer the same gameplay actions.
Touch-capable devices, hybrids, and narrow windows show them automatically;
TOUCH in the header toggles them for the current page session. Slide to change
direction, hold STRIKE with another finger, and use the five named ally buttons.
Controls dock below the stage in portrait and beside it in landscape. Rotation
pauses for a deliberate resume; no orientation lock is imposed.
Menus use native buttons, Tab, Enter, and Escape for returning from settings/help.
Gamepad and rebinding are out of scope for this release.

Menu -> Opening comic -> Choose member -> Gameplay -> Pause -> Resume / Settings / Menu.
Gameplay -> Clear venue -> Right exit -> Victory concert/travel comic -> Next venue loading -> Gameplay.
Final victory -> Concert/final encore comic -> Results -> Replay / Menu.
Defeat -> Results -> Replay / Menu. Menu also links Settings, How to
Play, and Credits. HUD shows health, Hype, score, combo, arena, wave, and enemies.
Completing or skipping the comic bypasses it on subsequent starts in that page
session. Selection offers READ INTRO AGAIN; a refresh resets that session choice.

## Opening comic / narrative canon

The assistant owns initial narrative, artwork integration and engineering QA;
the user owns band-voice/art approval. `src/intro.js` is the canonical ordered
dialogue and panel mapping; this section owns story intent. This replaces the
old stolen-headline-slot premise. Victory means winning four rival scenes'
audiences, not accepting a manager's preferred trend.

| Stable panel ID | Beat | Voice / intent |
|---|---|---|
| silence | Unanswered calls in rehearsal | Orestis: weary, direct, still committed |
| not-trending | A manager dismisses metal as unfashionable | Manager: commercially dismissive; John: dry defiance |
| last-straw | The band refuses to let gatekeepers define listeners | Savvas: grounded resolve; Sakis: impatient wit |
| the-plan | Visit disco, synth-pop, EDM and Greek-pop venues | John: decisive; Orestis: no trend-chasing |
| their-home-turf | Enter the rival district to earn new fans | Sakis: rhythmic bravado, not contempt for audiences |
| first-stage | Arrive at Disco Inferno / Mirrorball Mob | Orestis: earn the encore; hand off to member selection |

This is a linear English comic, not branching dialogue or a timed cutscene.
No quest variables, voice synthesis or new save fields. Keep each balloon under
110 characters, at most two balloons per panel, with explicit speaker IDs.
Future translations belong in the content layer, never painted into the art.
Crowds are potential fans, not civilian combat targets; the existing fictional
rival performers remain the arcade opponents. Combat, allies and progression
are unchanged. Rival venues are their home turf, not private homes.

### Victory concerts / narrative payoff

`src/encores.js` owns four two-panel chapters (eight original pictures), using
the opening's content fields and voice constraints. The assistant owns initial
integration/QA; the user reviews likenesses, fan representation and band voice.
Each first panel shows all four members playing LIVE to the defeated scene's
cheering audience. The second moves to the next scene, except the ending:

| Chapter | Earned concert | Departure / conclusion |
|---|---|---|
| disco-encore | Golden mirrorball, disco fans dancing to Drunkard | Wave goodbye, walk toward Neon Boulevard |
| synth-encore | Cyan stage, angular fashions, shared hooks | Follow the low end to Bassline Bunker |
| edm-encore | Real drums/bass, lime equalizers, cheering dance crowd | Face the velvet doors of Bouzoukia Royale |
| final-encore | Greek-pop audience applauds the band's live set | Four music scenes unite for one final bow |

These are freely paced graphic-novel stills, not concert video or new recorded
music. Audiences keep their own genre identities while becoming fans of another
band; victory is connection, not cultural erasure or attacking civilians.
Performance art always includes Orestis/John on guitar, Savvas on bass and Sakis
on drums; all four are present regardless of the selected playable member.

Non-final chapters trigger only when the player deliberately crosses the cleared
right gate, never between waves. Simulation performs the existing next-venue
heal/refill once; presentation then freezes the run before that venue can tick.
Continue/Skip loads its cast and resumes the same hero/score/Hype/health.
The last chapter begins after terminal victory, preserving the win bonus and
best score even if the player leaves before viewing results. Defeat never
shows a celebratory comic. Reloading still starts a fresh tour; no checkpoint
or save-schema feature is introduced.

## Art and audio direction

Illustrated arcade/comic aesthetic: charcoal, rose, warm amber, distressed lines,
oversized condensed lettering, speaker stacks, hanging cables, a festival crowd,
and parallax trusses. The belt is a perspective-projected floor; characters have
depth-sorted shadows, jump height, attack poses, jackets, hair, instruments, and
distinct silhouettes. Faces have brows, eyes, noses, mouths, hair, and beard
strands. Denim patches, plaid stitching, leather highlights, boot laces, guitar
frets, strings, knobs, and reflected finishes replace the original block figures.
Portraits are high-DPI character illustrations; the HUD uses cropped band photos.
Enemy roles differ by size; factions use disco curls/flared trousers,
synth-pop keytars, EDM helmets, and Greek pop white suits. Mirrorball lighting,
city windows, equalizer walls, and velvet curtains distinguish the four venues.
Hit sparks, floating impact words, landing dust, and optional camera shake convey
impact without gore. Theme-aware UI and Canvas palette use Clawpilot tokens.

Version 1.2 takes inspiration from the grounded proportions and emphatic combat
poses of classic arcade brawlers, including the user's Final Fight reference,
without copying sprites, characters, logos, or stages. Heads are smaller relative
to the torso and legs; Savvas has the broadest stance, Sakis a lighter silhouette,
and John a stockier jacket. Orestis carries a double-cutaway guitar, Savvas an
angular long-neck bass, John a V-shaped guitar, and Sakis separate drumsticks.
Hands use wrist-oriented palms, thumbs, knuckles, and instrument-specific grips.
The elbow bends outward rather than folding across the chest unnaturally.
Both upper arms stay joined to the outfit's shoulder sockets in every pose;
crosses and heavy swings reposition the hands/weapon rather than detaching an
arm root. Shaded deltoid contours blend the upper arms into those sockets.

Character selection includes stance, walk, combo, heavy, jump, dodge, hit, and
K.O. previews, with a pause control. Reduced motion starts previews paused.
Preview framing fits long weapon arcs and falling bodies inside each card;
gameplay world scale and collision envelopes do not change between moves.

Version 1.3 replaces playable hero drawing with original photo-referenced
generated raster poses, cleaned and assembled into transparent 4x4 atlases.
Each member has two idle poses, four walking poses, jab anticipation/contact,
cross contact, kick, heavy anticipation/contact, jump, dodge, recoil, and K.O.
The source poses are limited-frame arcade animation, not continuously generated
motion. Specials reuse the heavy poses with the existing Mosh effects. Savvas's
heavy poses are a bass-powered fist/slam gesture with a forward sonic arc, not a
literal overhead bass swing. Environments retain procedural art.
The earlier mathematical arm rig remains for those drawings/loading previews;
the generated heroes' visible anatomy is baked into the reviewed sprite pixels.

Version 1.4 extends generated art to every opponent. Disco uses an afro and
ivory/gold flares; synth-pop uses asymmetric orange hair and silver/cyan
stagewear; EDM uses a black electronic helmet and lime accents; Greek pop uses
an ivory blazer and open black collar. The Velvet King is a broad, older,
silver-haired performer with gold lapels and a crimson cape. A subtle rim keeps
the dark EDM silhouette visible against the stage. These are original fictional
characters, not real musicians. Faction roles share the selected design but
remain distinguishable by scale, width, movement/windup pacing and role labels.
The boss retains its existing radial slam, not a new mechanic.

Procedural square/saw riffs, kick/snare/hat patterns, and short synthesized
effects are placeholders, not recordings or imitations of existing songs.

## Scope and decisions

IN: four complete arenas, five allied assists, four opponent roles including boss, directional
combat, generated character atlases, procedural venues/audio, local best score/settings, desktop and touch.
OUT: multiplayer, gamepad, online leaderboard, narrative cinematics, inventory,
licensed music, monetization, real alcohol simulation. The supplied Drunkard
photo is included locally as the menu and selection reference; no other photos
or recordings are used.

| Decision | Why | Implementation | Status |
|---|---|---|---|
| Canvas 2D with a belt plane | Low entity count; full control without network dependencies | renderer / simulation | Decided |
| Lane-based hits | Positioning must matter more than button mashing | attack depth checks | Decided |
| Telegraph attacks | Give a surrounded player a readable escape | enemy windup / dodge | Decided |
| Four short genre arenas | Contrast Drunkard with fictional music-scene rivals | arena data / genre renderers | Decided |
| Hybrid asset pipeline | Generated fighter presentation with offline procedural stages and audio | sprite atlases / renderer / audio | Decided |

Assumptions: modern browser, JavaScript enabled, keyboard or touch available.
Open design questions: none blocking. Balance and subjective music quality
require human playtesting after the automated release pass.

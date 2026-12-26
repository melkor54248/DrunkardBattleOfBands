# Drunkard: Battle of the Bands

## Abusive alliance replacement

Owner approved replacing Iron Bastion in slot2 with **Abusive**, using the
supplied guitarist photograph and a face-resemblance revision approved before
atlas generation. Keep long dark curls, lean build, black sleeveless shirt,
dark jeans/boots and an angular black guitar. No copied logos or audience.

**Iron Guard** retains immediate five-second caller-only invulnerability,
one shared slot2 charge and the five-second shared cooldown. A guitar strike
replaces the uppercut visually: preparation frames6/7/8 and one30-damage frame9
contact at0.23s, with unchanged0.5s duration/280force. Initial targeting remains
strict280horizontal/150depth; actual contact still uses the existing forward
melee check. No damage, buff, targeting or save changes; other allies are intact.

The accepted16-pose bank uses true alpha and the same4MiB decoded size. Only
the approved masked musician crop was uploaded for reference; originals and
photographic CDN URLs stay private. Art/runtime/QA execute directly, with
tests and source/embedded summons as the acceptance path.

## Crystal Tears alliance replacement

Owner approved replacing Riffstorm in slot1 with Crystal Tears, keeping ability
name Thunder Line, charges, five-second cooldown and32/32/31 damage. The selected
reference is the foreground capped drummer (third from the left) in the supplied
band photo. Approved final style: black cap/small goatee, strass/patched black
vest, open white short-sleeve shirt over metal T-shirt, torn jeans, chains and
two drumsticks. No guitar, famous-band logos or other people in the new artwork.

Enter near the summoning player and cast from a fixed position; do not chase
opponents. Capture the original720-forward/75-depth/-16-behind eligible roster
and call origin, then recheck that lane at every authored contact. Three strikes
per living eligible target; no added targets after a wave change. Retain existing
0.22/0.36/0.49 attack contacts and0.64-second attack duration. A two-stick final
bolt is presentation only, never a second damage award. Teammates take no damage.
No empty-call refund or new charge/score bonus.

Contact-linked lightning should look electrical without full-screen flashes,
random flicker, hit-stop or hidden collision changes. Reduced Motion uses static
straight beams; the other four allies retain their original behavior. Existing
saved charge arrays and controls keep slot1; guest IDs are transient, not saves.
Art/runtime/QA execute directly; owner playtest is next, no automatic publication.

## Signature animation identity / issue16

Owner approved the four animation concepts and the repaired Orestis pilot,
then requested more impressive Savvas/John presentation. Keep the accepted
retsina-first activation and all existing combat rules.

- Orestis: rotate from a coiled guitar windup into a horizontal sweep.
- Sakis: three clear percussion contacts with two visible drumsticks, including
  a crossed-arm second stroke and final downward double-stick hit; never reuse
  the ordinary kick. Return to his accepted neutral stance during recovery.
- Savvas: lift the angular long-neck bass, compress into a deep planted slam
  and recover with visible weight. Preserve bald head, long beard and asymmetric
  arm ink; the existing radial force/stun is unchanged.
- John: brace the accepted stocky torso/waist, drive the V-guitar forward from
  a rearward coil and follow through. Keep bandana, sunglasses and beard.

Whole-body motion must remain recognizable without colors/particles alone.
Keep limbs connected, instruments complete and footing registered. Ordinary
attack art and all existing drinking frames remain intact. Presentation reads
the existing authored contact schedule, never creates gameplay hits. Essential
motion/feedback remains available under Reduced Motion; no combat hit-stop.
No rank penalty, extra Hype cost, damage bonus or new input binding.

Art/runtime/QA execute the integration; owner playtest is next. No publication
or issue closure is implied by local implementation.

## Stage visual direction / issue15

Owner selected detailed graphic-novel venue artwork matching the character art,
approved the assembled Disco entrance preview, then approved all twelve rooms.
The visual pass is decorative: preserve the original fighting belt, actors,
encounter placement, cases/speaker hazards, exits, pickups, reward rules,
checkpoints, performance formula and each hero's signature.

| Venue | Entrance | Interior | Headliner room |
| --- | --- | --- | --- |
| Disco Inferno | Golden Queue: aged Ladadika frontage, amber marquee, wet paving | Mirrorball Floor: mirrored paneling, hanging mirrorballs, dark wood | Midnight Showroom: layered gilded arches and amber curtains |
| Neon Boulevard | Neon Arcade: cyan/magenta glass frontage and rainy brick alley | Prism Gallery: glass facets, cyan lines and cold blue floor | Rooftop Transmission: city/waterfront skyline and elevated stage canopy |
| Bassline Bunker | Loading Dock: wet warehouse yard and steel gantries | Generator Hall: back-wall machinery, catwalks and green indicators | Reactor Stage: suspended lighting rings, mesh and LED towers |
| Bouzoukia Royale | Velvet Terrace: ochre courtyard, warm sconces and distant fountain | Gilded Ballroom: chandeliers, fluted columns and quiet wood floor | Royal Headline: crimson velvet proscenium and gold ornament |

Keep rich architecture above the lane and broad lower-contrast floor under
fighters. The scenery must not suggest new collidable obstacles or contain
baked fighters/HUD. Doors/cases/hazard rectangles remain runtime objects.
Existing gameplay exit-door graphics remain authoritative even where the
background contains decorative architecture. No foreground layer may obscure
combat, and no extra parallax/motion is required to communicate depth.
Restrained rain/lighting supplements the art; Reduced Motion freezes optional
motion rather than hiding warning information. Normal combat has no hit-stop.

UI/art/engineering own visual integration and loading; QA owns all-room
comparisons, layout, failure/lifecycle and budget checks. Owner playtest is next.

## Optional immersive display / issue14

Owner-approved policy: choosing fullscreen or returning to windowed mode during
combat pauses the whole tour and clears held inputs; require deliberate resume.
Do not grant rewards, restart an encounter, alter balance, or count paused
transition time as active play. Menus/comics stay on their current screen.

The header offers Enter/Exit Fullscreen on menu/play/pause, with actual browser
state reflected in its label and accessible pressed state. Fullscreen includes
all HUD, announcements, story panels, overlays and touch/alliance controls.
Keep the field proportional and controls reachable in either orientation.
During PC fullscreen play at widths>=1000CSS pixels, by default
hide the header and on-screen control/alliance panels; show only gameplay and
its health/Hype/score/gate/leader HUD. Expand into the freed space, never stretch.
Pause restores header controls and menus remain usable. Keyboard/controller
actions and alliance calls are unchanged. Retain all necessary on-screen
controls for phones/tablets and smaller screens. Touchscreen PCs use the same
clean desktop default unless the player explicitly enables Touch from Pause;
co-op remains keyboard/controller-only.
Browser Escape/system exit must remain available, never also activate Resume,
Back or comic Skip with the same press. Windowed emergency input is unchanged.

This is optional presentation, never a gameplay prerequisite or persisted
preference. No auto-entry, forced orientation, pointer lock or added gameplay
shortcut. Unsupported/restricted platforms retain normal windowed play with
explicit help; rejected requests show dismissible feedback. No extra art,
services or difficulty/rank/checkpoint changes. UI programming owns the
controller/layout; QA validates lifecycle, input and platform limits.

## Solo performance feedback / issue11

Owner-approved rules:
- Per played venue: earned score, active seconds, actual HP lost (including
  hazards, excluding overkill/blocked/invulnerable damage), best uninterrupted
  damaging-hit streak, successful alliance calls and knockouts. Do not invent
  rows for unplayed venues. Defeat is an unranked partial-tour summary.
- Rank only a complete victory with all four venues tracked from their start.
  Points =60*max(0,1-totalDamage/(4*heroMaxHP))+
  40*min(bestHitStreak/20,1), bounded0..100. S>=85, A>=70, B>=50, C<50.
  Use unrounded points for thresholds; show the breakdown and formula.
- Time, score, alliance use and presentation/input accessibility preferences
  never reduce rank. Time is feedback, not a speed-pressure target.
  Standard/no optional gameplay-assist labels describe current balance.
  Alliance guests remain legal, supported gameplay with no grade penalty;
  future difficulty/assist presets still belong to issue4.
- Active play time includes every running gameplay step and exit walk, but no
  menu, comic, loading, focus-pause or result-screen time. Normal combat remains
  unfrozen on impact. Victory health bonus is separate from venue earned score.
- Retain one best COMPLETED performance per hero plus the last10 COMPLETED,
  fully tracked solo tours in browser-local history. Compare raw points then
  total score; keep the prior best on exact ties. No defeat history, co-op
  history, cloud leaderboard, telemetry or account.
- Checkpoint Retry rolls current-area statistics/resources back together.
  Completed prior venues remain committed; Continue/final-comic/result re-entry
  never duplicate aggregate score, stats or a completed-tour history entry.
  Existing pre-statistics checkpoints stay playable but missing metrics remain
  Unavailable, unranked and ineligible to overwrite ranked performance records.
- Corrupt/unsupported history remains untouched and reports a session-only
  recording limitation; ordinary settings/best scores stay intact. History and
  checkpoint schemas are separately versioned and validated.

## Solo tour checkpoints / issue2

Owner-approved policy: keep the latest safe checkpoint on defeat and offer
Retry Checkpoint. One local solo tour slot; co-op remains session-only and
must not replace it.

- Capture initial solo start and every next-area entry after existing18/30
  door healing and one/all alliance refills. Persist hero, destination, HP,
  Hype, score, kills/time, alliance charges and completed prop/intro/chapter
  records. Continue never reapplies those rewards.
- Retry/reload restarts the saved area from its safe entry, not a mid-fight
  position. Current-area damage, score, kills, spent charges and prop gifts
  roll back together. No extra healing, Hype, score or gift accumulation.
  Enemies/hazards reset; temporary action/buff/guest actors are discarded.
- Completing/skipping a leader's pre-fight story records only that seen flag,
  so retries do not force rereading it. It does not advance the resource/score
  checkpoint or persist a mid-fight state.
- Crossing a venue saves the next area plus its waiting victory chapter before
  showing the comic. Continue shows interrupted chapters from their first panel;
  completion/skip marks them seen without applying door rewards again.
- Final victory saves the already-awarded score bonus and waiting final comic.
  Reloads return to that comic, not another fight/bonus. Completion/skip records
  a completed tour and hides Continue; New Tour starts another run.
- New Tour asks before replacing an unfinished/unreadable solo checkpoint and
  replaces only when a new solo game starts. Cancelling leaves the save intact;
  choosing co-op never writes that slot. Best scores/preferences stay separate.
- Invalid/unsupported saves are retained with an explicit recovery message,
  not silently erased. Storage/write errors warn that newer progress is not
  saved; play may continue session-only. Loading failures keep combat frozen
  behind existing Retry/Menu and device/input-neutral gates.

Browser profiles/origins/offline files do not share guaranteed storage. No
accounts, cloud backup, mid-fight save, co-op persistence or migration of an
unsupported campaign format is promised.

## Environmental interactions / issue7

Owner-approved first pass: one interior subarea per venue (Mirrorball Floor,
Prism Gallery, Generator Hall, Gilded Ballroom), fixed solid breakable road
cases, and hazards that damage PLAYERS ONLY. The revised illustrated animation
pilot was approved for campaign integration; three prop-art attempts reserve
$0.24 of a separately approved$1 cap. No new audio.

- Two road cases at local belt positions (560,450) and (1040,580):40 HP,
  illustrated metal corners/latches, wheels and health strip. Contact gives
  damped recoil; breaking releases physical lid/panel/hardware pieces that
  fall, bounce and settle. Reduced Motion uses immediate stable state changes.
  Normal strike/heavy/signature contacts damage them with existing direction,
  range and depth. Guests and enemies cannot break them. No contact damage.
- Cases cannot be pushed. They block player/enemy footing, including dodge and
  knockback, but have clear routes above/below. Enemy approach can detour.
  Breaking gives50 points and exactly one existing28-health water gift, outside
  the collision footprint. No kills, streak or Hype credit. Rubble is non-solid.
- One overloaded speaker at (800,525): a220x80 marked floor rectangle.
  Three seconds safe, at least1.2 seconds warning, then0.25 seconds active.
  Twelve damage once per living player per activation; normal invulnerability,
  dodge, airborne evasion, interruption, downing/revival and defeat rules apply.
  Enemies, scripted guests and fans/civilians are NOT targets.
- Critical striped outline, phase label and countdown remain static and visible
  under Reduced Motion and impact Off. Warning/break announcements also use the
  existing HTML status region. Speakers themselves are nonblocking scenery with
  an explicit OVERLOAD label, not breakable cases.
- All five guest allies remain available. Only the currently requested guest
  atlas stays resident; the first call for a different guest can freeze combat
  briefly while its artwork loads. The request is preserved, no charge is
  spent before summon, focus loss requires deliberate resume and failure offers
  Retry/Main Menu. This is asset preparation, not normal-combat hit-stop.
- Props never gate a set, captain/headliner or door. Hazards turn safe when a
  room clears. Area changes release its props/hazard; new tours reset everything.
  Eight stable break IDs are retained in the run so reconstructing/revisiting
  an area cannot repeat its reward. No random placement or instant-kill trap.

Issue2 now persists stageBreakKeys with the safe-boundary score/resources in one
checkpoint record. Earlier-area gifts cannot repeat. A retry of the current
area rolls back its score/resources and case state together, not just its drops.

## Player promise

A short, complete, solo or PC-local two-player belt-scrolling beat 'em up about winning over
new audiences after music managers dismiss heavy metal as no longer trendy.
Choose one of the four Drunkard members from the user-supplied band photo and
challenge fictional disco, synth-pop, EDM, and Greek pop rivals in their own
venues, earning the crowd rather than chasing trends. Left to right, the heroes are Orestis, Sakis, Savvas,
and John, as named by the user. Class subtitles are game nicknames. Cartoon combat only;
the title is a band name, not an alcohol mechanic. All music and characters are original.

## Pillars and core loop

Read the crowd, move along the depth axis to line up opponents, commit to a
directional combo, then dodge the counterattack. Risk getting surrounded to build
Hype and cash it in with a retsina-first, member-specific signature.

Every 20-40 seconds: approach a pack, group opponents, attack, evade a telegraph,
collect a recovery pickup, clear the gate, and move right. Pacing target:
3-4 minutes per venue / 12-16 minutes per tour for a first-time human player,
excluding freely paced comic reading. This target needs human playtest
certification; the aggressive legal-input benchmark clears faster.

## Concrete rules and acceptance criteria

| ID | System | Rules / observable acceptance |
|---|---|---|
| C1 | Belt movement | Default WASD/arrows, remapped directions or deadzoned sticks move horizontally and in depth. Analog speed is proportional; diagonal/mixed input cannot boost maximum speed. Fighters only hit opponents in their depth lane. |
| C2 | Combo | J chains a jab, cross, and kick while held or tapped; the kick has extra damage and knockback. Contact occurs at 50/50/70 ms, with 240/260/340 ms total durations. Facing commits until recovery. Jumping adds damage. |
| C3 | Heavy | K winds up an instrument-powered heavy strike; contact at 140 ms, recovery completes at 580 ms. Guitarists swing, Sakis strikes with sticks, and Savvas calls a forward bass slam. It hits multiple enemies and knocks them back. Dodging or taking damage before contact cancels the pending blow. |
| C4 | Evasion | Space jumps; L dodges in the movement/facing direction with a visible cooldown and invulnerability. |
| C5 | Signatures | Normal player/guest hits build personal Hype. At100 Hype, grounded E/touch or co-op R/O/RT spends100 and starts a0.60s retsina sip, then a hero-specific attack. No healing or self-recharge/refund. Damage/dodge can interrupt;0.16s protection starts at contact. See C25 and the signature tuning table. |
| C6 | Opposition | Grunts approach and punch, rushers move faster, bruisers hit harder. Attacks telegraph before impact and can be dodged or interrupted. Boss uses a radial slam with a marked danger area. |
| C7 | Campaign | Four venues, each with three distinct subareas and four mixed encounter sets per area:48 sets and176 opponents. Set8 has a themed mini-boss; set12 a phased venue boss. Walk through cleared area doors; only the final door plays the venue concert/travel comic. Final Velvet King encounter completes the tour. |
| C8 | Recovery | Start at hero maximum health120-180 and35Hype. Every third knockout drops28-health water. Interior doors heal18 and restore the first spent alliance charge; venue exits heal30 and refill all alliances. No repeated healing from an already-used door. Zero health loses in solo; co-op uses C24 down/revive rules. |
| C9 | Scoring | Hits earn damage-based points; knockouts award bonuses; consecutive hits build a multiplier up to x5 and expire after 2.5 seconds. Damage ends the streak. Best score persists. |
| C10 | Screens | Menu, how-to-play, credits, pause, settings, victory, defeat, and live HUD all work with no external services. Replay resets the campaign. |
| C11 | Audio | Distinct local venue/boss music, authorized Drunkard menu/final song, original Foley/instrument effects, restrained generic pain reactions on confirmed damage, bounded priority mixing. Separate master/music/effects controls and mute persist. |
| C12 | Accessibility | DOM menus, visible focus, readable controls, reduced-motion toggle, no strobing, touch action buttons, landscape hint. Focus loss clears inputs and pauses. |
| C13 | Hero selection | Four selectable photo-inspired heroes: Orestis, denim guitarist (balanced); Sakis, plaid drummer (fast); Savvas, bearded bassist (durable); John, bandana guitarist (heavy damage). Selection changes sprite, name, health, speed, damage, and special label; replay retains selection. |
| C14 | Allied assists | Keys1-5 call the five fictional alliances. One stored charge each; interior doors restore the first spent charge, venue exits restore all. Five-second shared cooldown and one active guest. Guests run in, visibly attack and exit; damage lands at contact, not summon. |
| C15 | Animation readability | Walk cycles stop at rest and against boundaries; windup, contact, recovery, hurt, dodge, jump, and knockdown have distinct poses. Hands follow the forearm and stay on instrument anchors. Enemy K.O. bodies remain noncombatants for at most850ms; a downed co-op hero remains visible until revival or tour end. |
| C16 | Generated hero art | All four playable members render from accepted 16-frame RGBA atlases in gameplay and selection. Frames have a common ground pivot; damage timestamps and physics do not depend on image dimensions. Start waits for valid artwork, and load errors are visible. |
| C17 | Generated rivals | Twenty-eight original designs: grunt, rusher, bruiser, guard, flanker, mini-boss and boss for every genre. Twelve-frame transparent atlases, distinct names/roles, visible windup/contact/recoil/K.O. Fifteen new designs use compact256px cells; physics never derives from image size. |
| C18 | Mobile controls | Eight-way sliding pad and simultaneous held attacks; releasing/cancelling one pointer must not release another. All actions, allies and pause fit portrait/landscape viewports from320x568 /568x320 with at least44x44 CSS-pixel targets and a16:9 stage. TOUCH overrides automatic visibility; the named signature button reflects Hype and grounded readiness. Rotation pauses and clears held input. |
| C19 | Graphic-novel opening | Six illustrated panels establish rejection, resolve and rival home turf, ending at Disco Inferno before selection. Next/Back, arrow keys, Skip/Escape, replay and freely paced reading work on desktop/mobile. Text stays editable, images have descriptions, reduced motion disables reveal effects, and missing comic art warns without blocking selection or combat. |
| C20 | Area art loading | Start waits for four heroes, guests and entrance cast. Every interior/venue doorway freezes play while the next area's complete cast loads; guests release before overlapping rival banks. Failure/Retry/Menu, cancellation, stale-load protection and replay to entrance all work. Live application-owned character pixels stay within64MiB. |
| C21 | Guest combat animation | Five distinct original guest atlases, sixteen poses each. Arrival/approach/windup/contact/recovery/exit are simulation-owned and pause with play. Abusive/Redline Riot retain immediate buffs and real attacks. Contact poses match HP changes; dead or next-wave targets cannot receive extra guest hits. Gate/party defeat/victory cancels guests; a single downed co-op hero does not. |
| C22 | Venue victory comics | Three two-panel live-concert/travel chapters appear at completed venue exits. Final victory shows a Greek-pop concert and mixed-scene encore before results. Reuse intro Next/Back/Skip/Escape, no timers. Preserve campaign state and exactly-once gate bonuses; no combat or new-venue rendering under the comic. Missing optional art cannot block progress. |
| C23 | Expanded opposition | Frontal guards block light attacks and telegraph counters; heavy/rear/special/guest attacks bypass or break guard. Flankers take depth routes; synth/EDM variants commit to marked lunges. All eight leaders unlock three readable attack patterns over health phases, snapshot attacks, and expose recovery. No invulnerable boss waiting phases. |
| C24 | PC local co-op | Exactly two different heroes, independent keyboard/controller streams and health/Hype, shared screen/score/streak/charges, no friendly fire. Two-second nearby uninterrupted revival restores35% health with2s grace. Damage/distance/release interrupts revival; both down loses.800-unit motion-only tether keeps a downed teammate reachable. Both alive at doors, exactly-once per-member healing and shared refills; final boss victory needs one survivor. Dual named HUDs, P1/P2 markers, separate co-op best, deliberate resume after focus/device loss, full offline support and unchanged solo touch. No mobile or online co-op. |
| C25 | Distinct retsina-first signatures | Orestis forward fan, Sakis three close-lane beats, Savvas low-damage radial push/stun, John charged narrow long-range power wave. Every activation raises/sips/lowers a retsina bottle before any contact; no extra healing/inventory/buff system. Tuning and timestamps central, real drinking art and actual contact effects/SFX, informative selection/previews/HUD/help/touch, owner-safe co-op, interruptible commitment, exactly-once hits, no Hype loop, preserved likeness/offline/art budget and every-hero campaign completion. |
| C26 | Controllers and rebinding | Standard Xbox/PlayStation input covers solo tour/menu/comic/pause/results/replay and all five alliances, while preserving co-op ownership. Solo auto-pairs first used pad; default key layouts remain resettable. Separate solo/P1/P2 keyboard/controller/menu profiles support two bindings per action, conflicts/reset/validated persistence and current-binding prompts. Dead zones5-50% (default24%), proportional capped analog movement, holds/edges, safe disconnect/focus/device changes and deliberate neutral resume. Pointer/touch/native accessibility and offline play remain functional, with no controller service or new multiplayer. |
| C27 | Band wordmark only | Retain the original rehearsal-room band-photo menu, layout, captions and theme. Replace only typed Drunkard lettering in header/title with the supplied transparent wordmark. No gas-mask artwork or album tagline in the UI. Preserve source letter colors, photo bytes, existing actions and offline operation. |

### Logo scope clarification

The user clarified that the band photo must stay as before: the supplied image
is a source for the **DRUNKARD word only**, not a new cover-led screen.
The full-cover redesign was superseded. Only transparent lettering is rendered;
the original reference is archived, not shipped as a menu image. Textured letter
colors are preserved, with a small contrast treatment rather than a menu redesign.

### Controllers and remapping / issue3

User approved solo auto-discovery plus explicit co-op assignments; editable
keyboard/controller gameplay and controller-menu bindings; conflict prevention,
reset, independent persistence, analog movement/dead-zone settings, dynamic
prompts and Escape safety. Target families are Xbox-style and DualSense/
DualShock through browser standard mapping. No new multiplayer mode is added.
See [current/default control rules](README.md#controllers-and-remapping--issue3).
Assignments change only in paused/menu Controls; reconnecting never resumes a
tour automatically. Binding drafts do not affect play until Apply. Required
actions and alliance coverage cannot be cleared; shared-keyboard collisions and
duplicate pad ownership block Apply. Keyboard native Tab/Enter and emergency
Escape remain available even after remapping. Device/permission errors surface
explicitly. Real-controller feel and browser/hardware coverage need manual QA;
emulated standard packets must not be presented as physical-device certification.

### Member signatures / issue6

User approved the four proposed move roles and added an obligatory retsina sip
before every signature. Inputs/resource/counterplay were approved before coding;
new art was separately approved with a hard$1 cap including repairs.
`src/signatures.js` owns the current authored values, summarized in the
[README signature table](README.md#retsina-first-signatures--issue6).
Windup =0.60s sip plus the member's authored anticipation; recovery ends at the
listed attack duration after the sip. Raise0-.18s, mouth contact.18-.46s, lower
.46-.60s. The sip does not skip under Overdrive. Only actual attack contacts
damage targets; the visual footprint matches fan/line/ellipse geometry.
Vulnerability makes placement matter; existing shields remain valid. All moves
break guards. Sakis's first two beats barely push, final beat pushes harder;
only Savvas covers rear targets. Long John startup/recovery trades safety for
damage/reach. No additional key, alcohol-stat simulation or collectible bottle.
Subjective balance remains a human playtest responsibility.

### PC co-op rules / issue12

One browser owns the entire simulation; there is no remote peer or networking.
Menus choose mode, distinct heroes and device ownership before a tour. Either
player owns shared menu/comic navigation; changing player count requires ending
the tour. Device assignments may change while paused, never player identities.
See [README controls](README.md#pc-local-two-player-co-op--issue12) for bindings.
Call-time origin, buffs and guest Hype belong to the summoner; shared resources
resolve sequentially, P1 before P2. Nearest injured living hero collects water;
ties prefer lower health ratio then slot. No pickup auto-revival or bleed-out.
Revival requires both fighters within110 horizontal/60 depth units, helper on
the ground, unstunned and not dodging. Holding revive stops attacks/movement.
Regular enemy HP scales1.25x, leaders1.45x (rounded up); damage/crowd cap do not.
Final remaining-health bonus sums both heroes; downed heroes contribute zero.
Co-op best is separate; checkpoints/Continue are not part of this issue.
Balance, keyboard rollover and physical-controller compatibility need user QA.

### Three-area venues / issue one

| Venue | Entrance / dusk and rain | Main floor / mid-stage captain | Headline / end boss |
|---|---|---|---|
| Disco Inferno | Golden Queue, marquee alley | Mirrorball Floor / Platform Titan | Midnight Showroom / Mirrorball Monarch |
| Neon Boulevard | Neon Arcade, city frontage | Prism Gallery / Prism Sentinel | Rooftop Transmission / Neon Regent |
| Bassline Bunker | Loading Dock, wet concrete | Generator Hall / Stackbreaker | Reactor Stage / Circuit Sovereign |
| Bouzoukia Royale | Velvet Terrace, courtyard | Gilded Ballroom / Golden Maestro | Royal Headline / Velvet King |

Each room teaches, mixes and escalates: entrance introduces a guard amid basic
rivals; main floor introduces flankers before a mixed mini-boss encounter;
headline mixes bruisers/flankers and ends with a leader. At most four fighters
spawn together, keeping mobile readability rather than inflating crowd counts.
Rooms have distinct silhouettes/props, changing lighting and animated foreground/
background depth; rain is cosmetic, never a hidden traction or damage modifier.
Doors explicitly name the destination on the frozen loading screen.

Guards block frontal light attacks only while ready, never while stunned or
attacking. A block yields no damage/score/Hype; it requests a clearly telegraphed
counter. Heavy breaks guard for2.4s; rear, special and ally contacts stay valid.
Echo Duelists retreat during recovery cooldown. Flankers circle above/below the
player until close; Pulse Striker and Drop Dasher use committed lane charges.
Leader phases activate below68% and35% HP, adding sweeps, charges or larger
pulses by venue. Windups remain about one second; only recovery cadence tightens.
No new controls or mandatory waiting timers are introduced.

### Villain identity / role ownership

| Scene | Grunt | Rusher | Bruiser |
|---|---|---|---|
| Disco | Mirrorball - original afro/flared suit | Starlight - copper jumpsuit and roller skates | Gold Standard - gold bomber and broad bouncer build |
| Synth-pop | Velvet Signal - original orange hair | Static - swept white hair and blue jacket | Chrome - dark bob and long silver coat |
| EDM | Drop Unit - original lime-visored helmet | Glitch - platinum buns, headphones and lime dancewear | Basswall - shoulder-speaker vest and powerful build |
| Greek pop | Velvet Encore - original ivory blazer | Spotlight - dark ponytail, crimson blazer and gold boots | Velvet Rope - shaved head, moustache and burgundy waistcoat |

Additional pairs: Groove Guard/Spotlight Flanker, Echo Duelist/Pulse Striker,
Subwoofer Guard/Drop Dasher and Encore Duelist/Velvet Flanker. The Velvet King
remains the independent silver-haired final boss with expanded phases.
Names and role mappings are presentation owned
by `src/sprites.js`; `src/config.js` still owns all mechanical tuning.

### Ally abilities

- Crystal Tears / Thunder Line / drummer: forward720-unit call lane,75-unit depth;
  up to95damage per target through three32/32/31 ranged drumstick thunder contacts.
- Abusive / Iron Guard / guitarist: immediate five-second invulnerability;
  a30-damage guitar strike for targets within280horizontal/150depth units.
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

Assists are intentionally strong but finite. Encounter changes do not refill them;
interior doors restore one spent charge and venue exits restore all. Crystal Tears
uses the owner's explicitly approved band/character reference; the other four
alliance labels remain fictional heavy-metal-inspired names.
This intentionally changes the old instant-damage summons: stun and damage now
wait for visible contact, while shield/Overdrive remain immediate. Score/Hype
follow actual hits; Crystal Tears and Redline Riot can generate separate combo hits.

## Input and UI flow

### Leader encounters / issue8

The owner approved a manual pre-fight pause for the four captains and four
headliners, distinct from combat hit-stop (which remains disabled). A separate
graphic-novel sequence uses the leader's canonical name, venue/faction and
three original illustrated story beats. The owner rejected portrait-only cards.
All four fictional clubs are in **Ladadika, Thessaloniki**; this is now the shared
campaign setting, not a generic unnamed city. Stories remain editable/localizable
and do not depict or accuse real businesses.
Back/Next/last-panel Fight and whole-story Skip have no reading timer;
keyboard, touch and controller input provide equivalent completion.
The entire combat clock, including guests and both co-op players, stays frozen
until deliberate completion. Focus loss does not auto-start the fight.

A protected screen-level health/phase strip above the canvas supplements rather
than replaces in-world telegraphs. It uses actual solo/co-op health and the
unchanged phase thresholds (strictly below68% and35%). It hides on defeat of
the leader, non-combat screens and loading. One shared completion record per
encounter prevents repeat intros/duplicate progression; replay starts fresh.
Portrait failure preserves textual identity/actions, while unavailable shared
combat art requires the existing retry or menu route. Illustration-only failures
preserve narration/dialogue and allow Next or Skip without gameplay progress.

Entrance arcs: Platform Titan built/protects the dancefloor; Mirrorball Monarch
fears losing his remembered spotlight; Prism Sentinel hides behind precision;
Neon Regent guards a voice she once struggled to make heard; Stackbreaker kept
the club alive through a blackout; Circuit Sovereign overcontrols a show after
an early failure; Golden Maestro forgot the openness that built his stage; the
Velvet King must decide whether a kingdom can share its final encore.
Drunkard challenge gatekeeping, not the city or the people who enjoy other genres.
The user approved eight new three-panel illustrations, then raised the total
art cap to $1.60 including earlier rejected attempts after finding character
drift. A reference-correct pilot was explicitly approved as shown before the
remaining batch. Every selected page references all four approved hero poses;
Sakis stays bald/in plaid, Savvas bald/long-bearded/in black, and John retains
his fuller black-clothed build, bandana, sunglasses and V guitar.
No gameplay likeness replacement, extra recorded dialogue or real photo upload.

### Combat impact / issue10 scope decision

The owner selected visual/audio improvements **without hit-stop**. No combat
freeze, time scaling or new input delay is part of this feature. Existing
damage, dodge, invulnerability, guest, boss and retsina timings keep the same
simulation clock. Weight-specific contact marks, small bounded camera shake,
guard-break labels and quiet reused Foley accents improve feedback instead.
Off/Low/Normal controls are independent of audio preferences. Off preserves
essential feedback; Reduced Motion retains stationary marks without added
particles/shake. Scene/focus/pause/result changes cancel transient feedback.

Keyboard: WASD/arrows move; J strike; K guitar; L dodge; Space jump; E signature;
Escape/P pause. On-screen pointer controls offer the same gameplay actions.
Touch-capable devices, hybrids, and narrow windows show them automatically;
TOUCH in the header toggles them for the current page session. Slide to change
direction, hold STRIKE with another finger, and use the five named ally buttons.
Controls dock below the stage in portrait and beside it in landscape. Rotation
pauses for a deliberate resume; no orientation lock is imposed.
Menus use native buttons, Tab, Enter, and Escape for returning from settings/help.
Solo and PC co-op now use the shared remappable device/action layer. Controllers
also navigate menus/comics; Help and prompts reflect the active profiles.
Mobile remains solo with preserved touch controls and optional standard gamepad
support when the browser exposes it.

Menu -> Opening comic -> Choose member -> Gameplay -> Pause -> Resume / Settings / Controls / Menu.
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
shows a celebratory comic. The issue2 solo checkpoint layer now records waiting/
completed chapters and terminal victory so Continue does not duplicate rewards.
The comic controls themselves still do not advance simulation or award score.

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
and John a fuller, rounded waist/abdomen beneath his open leather jacket.
John's user-approved fuller-build concept is canonical across all16 gameplay/
preview poses and every opening/victory comic panel. It is an appearance change,
not a change to his height, hitboxes, power/speed/health or identity. Bandana,
sunglasses, beard and V guitar remain; real band photographs are not retouched.
Orestis carries a double-cutaway guitar, Savvas an
angular long-neck bass, John a V-shaped guitar, and Sakis separate drumsticks.
Savvas's actual asymmetric black-and-grey arm tattoos are canonical: denser
flowing/figural left-arm coverage; more bare upper-right-arm skin with elbow/
forearm designs. The owner supplied arm references and approved a corrected
single-pose interpretation before updates to gameplay, drinking and comics.
Do not invent identical generic sleeves or transfer tattoos to other heroes.
Preserve his existing black vest, physique, bald head, beard and bass.
Standard villains share the heroes' baseline render scale at the same belt
depth, while existing role sizes preserve smaller agile enemies and larger
bruisers/captains/headliners. This does not alter combat reach or hitboxes.
Hands use wrist-oriented palms, thumbs, knuckles, and instrument-specific grips.
The elbow bends outward rather than folding across the chest unnaturally.
Both upper arms stay joined to the outfit's shoulder sockets in every pose;
crosses and heavy swings reposition the hands/weapon rather than detaching an
arm root. Shaded deltoid contours blend the upper arms into those sockets.

Character selection includes stance, walk, combo, heavy, retsina/signature, jump,
dodge, hit and K.O. previews, with a pause control. Reduced motion starts previews paused.
Preview framing fits long weapon arcs and falling bodies inside each card;
gameplay world scale and collision envelopes do not change between moves.

Version 1.3 replaces playable hero drawing with original photo-referenced
generated raster poses, cleaned and assembled into transparent 4x4 atlases.
Each member has two idle poses, four walking poses, jab anticipation/contact,
cross contact, kick, heavy anticipation/contact, jump, dodge, recoil, and K.O.
The source poses are limited-frame arcade animation, not continuously generated
motion. Signatures now add dedicated raise/sip art before member-specific
heavy or three-beat contacts and matching directional/radial effects. Savvas's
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

Venue music uses12 original AI-assisted instrumental arrangements: a venue,
captain and headliner theme for each genre. Disco stays warm and relaxed before
its more energetic boss arrangements; synth-pop emphasizes cold arpeggios, EDM
rhythmic bass/electronic percussion, and Greek pop plucked modal melodies.
Area and leader health phases adjust brightness/intensity without restarting
the recording. Short original AI-assisted Foley/instrument effects remain on
their own bus. The user rejected overly artificial physical cues and requested
more realistic dry impacts, clothing/footwork and bottle handling. Confirmed
player/opponent damage includes restrained fictional nonverbal adult pain
reactions; no real band member's voice is copied or imitated. Misses and guards
do not generate enemy pain. Opponent grunts are limited globally to avoid a
constant wall of voices, with player hurt/downed/revive and boss warnings taking
priority. The four signature identities and drink/contact chronology remain.
The band-authorized **Born As Demons** plays in menus, opening/selection, credits
and final victory. Ordinary venue victory comics retain the completed venue's
theme at reduced intensity. Defeat stops music; pause/loading/focus changes
freeze and resume playback. No audio service is contacted during play.

## Scope and decisions

IN: four three-area venues, five allied assists, seven opponent roles including leaders, directional
combat, generated character atlases, procedural visual venues/effects, local Foley and venue music,
the band-supplied authorized recording, local best score/settings, desktop and touch.
IN also: PC-only local two-player co-op with split keyboard / mixed devices /
two standard-mapped controllers, shared menus, revival and separate co-op best.
IN also: solo controllers, editable validated binding profiles, analog/dead-zone
settings, current-binding Xbox/PlayStation prompts and independent control saves.
OUT: online or mobile multiplayer, nonstandard/custom controller drivers,
online leaderboard, narrative cinematics, inventory,
third-party song licensing, monetization, real alcohol simulation. The supplied
Drunkard photo remains the menu and selection reference; the separately supplied
Drunkard recording is bundled with user-confirmed distribution permission.

| Decision | Why | Implementation | Status |
|---|---|---|---|
| Canvas 2D with a belt plane | Low entity count; full control without network dependencies | renderer / simulation | Decided |
| Lane-based hits | Positioning must matter more than button mashing | attack depth checks | Decided |
| Telegraph attacks | Give a surrounded player a readable escape | enemy windup / dodge | Decided |
| Four three-area genre venues | Contrast Drunkard with fictional scenes through escalating complete levels | arena data / area renderers | Issue1 expansion |
| Hybrid asset pipeline | Generated fighter presentation with offline procedural stages and audio | sprite atlases / renderer / audio | Decided |

Assumptions: modern browser, JavaScript enabled, keyboard or touch available.
Open design questions: none blocking. Balance and subjective music quality
require human playtesting after the automated release pass.

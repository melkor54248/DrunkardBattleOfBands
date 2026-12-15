# DRUNKARD / Battle of the Bands

A complete short belt-scrolling beat 'em up for the web. Choose one of the four
photo-inspired Drunkard heroes, fight through four rival music genres, and reclaim
the festival headline.

**[Play online](https://melkor54248.github.io/DrunkardBattleOfBands/)** |
[Source repository](https://github.com/melkor54248/DrunkardBattleOfBands)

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

## Four members, four play styles

The supplied band photo appears on the menu and selection screen. Left to right:

| Photo reference | Member / class | Role | Health | Speed | Damage |
|---|---|---|---|---|---|
| Denim vest, short hair, beard, guitar | Orestis / The Shredder | All-rounder | 140 | 245 | x1.00 |
| Bald, plaid shirt, drumsticks | Sakis / The Engine | Speed | 120 | 285 | x0.90 |
| Bald, long beard, leather vest, bass | Savvas / The Low End | Tank | 180 | 215 | x1.08 |
| Bandana, sunglasses, leather jacket, guitar | John / The Outlaw | Power | 130 | 235 | x1.25 |

Member names were supplied by the user. Class subtitles are game nicknames.
Hero art is original stylized illustration inspired by the photo, not
photorealistic likenesses. Version 1.1 replaces the block figures with detailed
faces, layered shading, stitched outfits, instrument hardware, larger
high-DPI selection portraits, and photo-cropped HUD portraits.
Each hero has a different special-callout name; all use the same radial Mosh
mechanic, scaled by the hero's damage.

### Version 1.2 sprite and animation pass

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

| Action | Keyboard | Touch |
|---|---|---|
| Move across belt / depth | WASD or arrows | Direction buttons |
| Three-hit combo | J, hold or tap | STRIKE |
| Heavy instrument swing | K | HEAVY |
| Jump / airborne strike | Space, then attack | JUMP, then STRIKE |
| Invulnerable dodge | L + direction | DODGE + direction |
| Mosh crowd clear | E at 100 Hype | MOSH |
| Allied band assists | 1-5 | Named ally buttons below stage |
| Pause | Escape / P | Header PAUSE |

Line up on the depth axis before attacking. Windup areas show where an enemy
will strike. Heavy blows interrupt attacks and push groups back. Land hits to
build Hype; use Mosh when surrounded. Green water pickups restore health.
The floor ring shows dodge recharge. Clear two waves, then move right through
the gate. Defeat the Velvet King and the remaining fighters to win.

## Genre war and backstage allies

| Arena | Fictional rivals | Visual identity |
|---|---|---|
| Disco Inferno | The Mirrorball Mob / disco | Mirrorball, amber beams, curls, flared trousers |
| Neon Boulevard | The Velvet Signal / synth-pop | Neon city windows and keytars |
| Bassline Bunker | Drop Syndicate / EDM | LED equalizer walls, decks, helmeted performers |
| Bouzoukia Royale | The Velvet Encore / Greek pop | Velvet curtains, columns, white suits |

| Key | Ally | Assist |
|---|---|---|
| 1 | Metallica | Thunder Line: 95 damage down a long forward lane |
| 2 | Iron Maiden | Iron Guard: five-second invulnerability |
| 3 | Judas Priest | Steel Shock: nearby damage plus three-second stun |
| 4 | Motörhead | Overdrive: six-second movement and attack-recovery boost |
| 5 | Slayer | Rift Storm: damage every opponent in the active wave |

Each band can be called once per arena, with five seconds between calls. Charges
refill at arena gates, not between waves. Buttons show readiness and remaining
shared cooldown, and support pointer or keyboard activation.
These are unofficial fan-game references, not endorsements. Summon visuals are
original stage avatars, not portraits of famous band members. No logos,
recordings, lyrics, or signature characters from those bands are included.

## Included

- Four genre-specific venues; eight waves and 27 opponents.
- Four playable members, three regular enemy roles, and a radial-slam boss.
- Directional combos, multi-target heavy swings, knockback, jump attacks,
  invulnerability, telegraphs, score streaks, healing, and a complete win/lose loop.
- Photo-backed main menu, character selection, how-to-play, credits, pause,
  settings, victory, defeat, replay, and touch controls.
- Five distinct band assists plus original procedural riffs, drums, and event sounds.
- Local best score and audio/accessibility preferences; explicit storage warnings.
- Theme-aware DOM and Canvas, capped-DPI rendering, and reduced-motion setting.

## Test and build

```powershell
npm test
npm run build
npm run preview
```

The build produces a single offline HTML file, including the user-supplied photo,
CSS, JavaScript, and procedural assets. Preview serves that release at
<http://127.0.0.1:5197>. Build output is ignored by Git and can be regenerated.
The scaffold's root test runner does not run this game's independent test suite.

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
  src/
    config.js
    animation.js
    simulation.js
    input.js
    renderer.js
    audio.js
    save.js
    main.js
    style.css
  tests/game.test.js
  tests/animation.test.js
  tools/build.js
  tools/server.js
  dist/index.html                 (generated)
```

## Art, audio, and replacement

The supplied band photograph is included unchanged; the read-only original was
not edited. Rival performers, illustrated fighters, stage, instruments,
lighting, sparks, riffs, and sound cues are original procedural game art. No paid asset
generation ran. No real band's recordings are included.

Visual contracts live in [src/renderer.js](src/renderer.js): `drawFighter`
renders an actor with ground-contact origin `(x,y)`, facing, pose, and jump
height. Preserve that origin, the roughly 80x220 logical-pixel standing fighter envelope,
depth sorting, telegraphs, and collision rules when replacing art. The four
hero IDs and appearance traits live in [src/config.js](src/config.js).
The main-menu photo can be replaced at the same JPEG path and rebuilt.

Audio contracts live in [src/audio.js](src/audio.js): retain `unlock`, `apply`,
`tick`, and `play(type)` when replacing synthesis with recordings. Keep
master/music/effects buses, gesture unlock, pause handling, and persisted levels.
Replacing procedural fighter art or sound requires updating these presentation
modules; simply dropping an unreferenced PNG or WAV into the folder will not
change the game.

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

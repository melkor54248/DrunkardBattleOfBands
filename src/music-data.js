export const MUSIC_BUDGET = { encodedBytes: 9 * 1024 * 1024, decodedBytes: 32 * 1024 * 1024, crossfadeSeconds: 0.35 };
export const MUSIC_TRACKS = {
  'band-song': { url: "./public/assets/music/born-as-demons.mp3", kind: 'song', title: 'Born As Demons - Drunkard' },
  'disco-venue': { url: "./public/assets/music/disco-venue.mp3", bpm: 100, bars: 16 },
  'disco-captain': { url: "./public/assets/music/disco-captain.mp3", bpm: 120, bars: 16 },
  'disco-headliner': { url: "./public/assets/music/disco-headliner.mp3", bpm: 144, bars: 24 },
  'synth-venue': { url: "./public/assets/music/synth-venue.mp3", bpm: 112, bars: 16 },
  'synth-captain': { url: "./public/assets/music/synth-captain.mp3", bpm: 128, bars: 16 },
  'synth-headliner': { url: "./public/assets/music/synth-headliner.mp3", bpm: 144, bars: 24 },
  'edm-venue': { url: "./public/assets/music/edm-venue.mp3", bpm: 128, bars: 16 },
  'edm-captain': { url: "./public/assets/music/edm-captain.mp3", bpm: 140, bars: 16 },
  'edm-headliner': { url: "./public/assets/music/edm-headliner.mp3", bpm: 160, bars: 24 },
  'greek-venue': { url: "./public/assets/music/greek-venue.mp3", bpm: 108, bars: 16 },
  'greek-captain': { url: "./public/assets/music/greek-captain.mp3", bpm: 126, bars: 16, beats: 3.5 },
  'greek-headliner': { url: "./public/assets/music/greek-headliner.mp3", bpm: 144, bars: 24 },
};

export function musicLoopSeconds(track) { return track.bars * (track.beats || 4) * 60 / track.bpm; }

export function musicState({ screen, returnScreen = 'menu', game, chapter, focused = true }) {
  let paused = !focused;
  if (['settings', 'controls', 'help'].includes(screen)) {
    screen = returnScreen;
    if (screen === 'playing') screen = 'pause';
  }
  if (screen === 'lost') return { id: null, paused: true, level: 0, cutoff: 18000 };
  if (screen === 'intro' && chapter) {
    if (chapter.nextArena === null) return { id: 'band-song', paused, level: 1, cutoff: 18000 };
    return { id: `${['disco', 'synth', 'edm', 'greek'][chapter.arena]}-venue`, paused, level: 0.65, cutoff: 7000 };
  }
  if (['playing', 'pause', 'loading', 'boss-intro'].includes(screen) && game) {
    paused ||= !['playing', 'boss-intro'].includes(screen);
    const role = game.wave % 12 === 11 ? 'headliner' : game.wave % 12 === 7 ? 'captain' : 'venue';
    const leader = game.enemies.find((enemy) => enemy.hp > 0 && ['miniboss', 'boss'].includes(enemy.kind));
    const phase = leader?.phase || 1;
    const area = Math.floor(game.wave / 4);
    return { id: `${['disco', 'synth', 'edm', 'greek'][game.arena]}-${role}`, paused,
      level: screen === 'boss-intro' ? 0.65 : role === 'venue' ? 0.8 + area * 0.08 : 0.7 + phase * 0.1,
      cutoff: role === 'venue' ? 10000 + area * 3000 : 1000 + phase * 5500 };
  }
  return { id: 'band-song', paused, level: 1, cutoff: 18000 };
}

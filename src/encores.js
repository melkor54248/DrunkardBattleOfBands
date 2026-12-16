import { ARENAS } from './config.js';

export const ENCORE_CHAPTERS = [
  {
    id: 'disco-encore', arena: 0, nextArena: 1, series: 'DRUNKARD / THE FIRST ENCORE',
    panels: [
      {
        id: 'disco-live', url: "./public/assets/generated/encores/encore-disco-live-v1.png",
        location: 'DISCO INFERNO / A NEW KIND OF FEVER',
        title: 'The mirrorball meets metal.',
        caption: 'The fight is over. Drunkard plugs in, and the disco floor finds a new reason to move.',
        lines: [
          { speaker: 'Sakis', text: 'Same heartbeat. Louder drums.' },
          { speaker: 'Orestis', text: 'This next riff is for everyone who stayed.' }
        ],
        alt: 'All four Drunkard members perform beneath a golden mirrorball, with Sakis at the drums, as disco fans cheer.'
      },
      {
        id: 'disco-to-synth', url: "./public/assets/generated/encores/encore-disco-to-synth-v1.png",
        location: 'NEXT STOP / NEON BOULEVARD',
        title: 'One crowd won. The city awaits.',
        caption: 'Disco fans wave them off. Ahead, silver doors and cyan lights guard a very different scene.',
        lines: [
          { speaker: 'Savvas', text: 'They asked for another song.' },
          { speaker: 'John', text: 'Then we owe them a return visit. First: the neon crowd.' }
        ],
        alt: 'The band carries its instrument cases from cheering disco fans toward the angular cyan-lit synth-pop venue.'
      }
    ]
  },
  {
    id: 'synth-encore', arena: 1, nextArena: 2, series: 'DRUNKARD / NEON CONVERTS',
    panels: [
      {
        id: 'synth-live', url: "./public/assets/generated/encores/encore-synth-live-v1.png",
        location: 'NEON BOULEVARD / DISTORTION IN FULL COLOUR',
        title: 'Different scene. Same raised hands.',
        caption: 'The synth-pop crowd came for polished hooks. They stay for four musicians playing like they mean it.',
        lines: [
          { speaker: 'John', text: 'Look at that. They know a good hook when they hear one.' },
          { speaker: 'Orestis', text: 'Keep it ringing. This room is with us.' }
        ],
        alt: 'Drunkard plays a live set under cyan geometric lights while silver-jacketed synth-pop fans applaud.'
      },
      {
        id: 'synth-to-edm', url: "./public/assets/generated/encores/encore-synth-to-edm-v1.png",
        location: 'NEXT STOP / BASSLINE BUNKER',
        title: 'Follow the low end.',
        caption: 'Applause follows them into the street. Beneath the next doorway, the pavement shakes to a heavier pulse.',
        lines: [
          { speaker: 'Savvas', text: 'I can feel the next venue from here.' },
          { speaker: 'Sakis', text: 'Good. Saves us asking for directions.' }
        ],
        alt: 'The band leaves the cyan synth club with its cases and heads toward a lime-lit EDM bunker lined with speakers.'
      }
    ]
  },
  {
    id: 'edm-encore', arena: 2, nextArena: 3, series: 'DRUNKARD / BASS WITHOUT BORDERS',
    panels: [
      {
        id: 'edm-live', url: "./public/assets/generated/encores/encore-edm-live-v1.png",
        location: 'BASSLINE BUNKER / NO PLAYBACK REQUIRED',
        title: 'The drop has six strings.',
        caption: 'Drums and bass lock together. The EDM floor answers with a sea of hands and one enormous roar.',
        lines: [
          { speaker: 'Savvas', text: 'Low enough for you?' },
          { speaker: 'Sakis', text: 'They felt that one all the way upstairs.' }
        ],
        alt: 'The four musicians perform with a real drum kit amid lime equalizer lights as an EDM audience celebrates.'
      },
      {
        id: 'edm-to-greek', url: "./public/assets/generated/encores/encore-edm-to-greek-v1.png",
        location: 'FINAL STOP / BOUZOUKIA ROYALE',
        title: 'Velvet doors. No invitation.',
        caption: 'Three scenes behind them. Ahead: ivory columns, crimson curtains, and an audience nobody expects them to reach.',
        lines: [
          { speaker: 'John', text: 'Think they have a dress code?' },
          { speaker: 'Orestis', text: 'We brought our best riffs.' }
        ],
        alt: 'Carrying their cases, the band leaves the dance bunker and faces the columned, velvet-draped Greek-pop nightclub.'
      }
    ]
  },
  {
    id: 'final-encore', arena: 3, nextArena: null, series: 'DRUNKARD / THE WHOLE CITY SINGS',
    panels: [
      {
        id: 'greek-live', url: "./public/assets/generated/encores/encore-greek-live-v1.png",
        location: 'BOUZOUKIA ROYALE / THE LAST ROOM IS LISTENING',
        title: 'Even velvet can shake.',
        caption: 'With the Velvet King defeated, the stage is theirs. The Greek-pop crowd gives Drunkard the loudest welcome yet.',
        lines: [
          { speaker: 'John', text: 'Not bad for something that isn\'t trending.' },
          { speaker: 'Savvas', text: 'Forget the trend. Listen to them.' }
        ],
        alt: 'Drunkard performs on a lavish stage with columns and crimson curtains while Greek-pop fans cheer from their tables.'
      },
      {
        id: 'final-encore', url: "./public/assets/generated/encores/encore-final-encore-v1.png",
        location: 'FOUR SCENES / ONE LAST ENCORE',
        title: 'Not their crowd. Our crowd.',
        caption: 'Disco, synth-pop, EDM and Greek pop. No genre lost its voice. They just found one more band to love.',
        lines: [
          { speaker: 'Orestis', text: 'No permission. No shortcuts. Thank you for listening.' },
          { speaker: 'Sakis', text: 'One more?' }
        ],
        alt: 'Orestis, Sakis, Savvas and John bow together before a united crowd wearing styles from all four music scenes.'
      }
    ]
  }
];

export function encoreForProgress(previousArena, game) {
  if (!Number.isInteger(previousArena) || previousArena < 0 || previousArena >= ARENAS.length) {
    throw new RangeError('Invalid completed arena.');
  }
  if (game.status === 'lost') return null;
  if (game.status === 'won') {
    if (previousArena !== ARENAS.length - 1 || game.arena !== previousArena) throw new RangeError('Victory must complete the final venue.');
    return ENCORE_CHAPTERS[ARENAS.length - 1];
  }
  if (game.status !== 'playing') throw new Error(`Unknown campaign status: ${game.status}`);
  if (game.arena === previousArena) return null;
  if (game.arena !== previousArena + 1 || game.arena >= ARENAS.length) throw new RangeError('Invalid venue progression.');
  return ENCORE_CHAPTERS[previousArena];
}

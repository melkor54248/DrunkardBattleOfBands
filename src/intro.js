export const INTRO_PANELS = [
  {
    id: 'silence',
    url: "./public/assets/generated/intro/intro-01-silence-v1.png",
    location: 'THE REHEARSAL ROOM / ANOTHER FRIDAY NIGHT',
    title: 'The loudest band. The quietest phone.',
    caption: 'Four friends. A room full of riffs. And not a single manager calling back.',
    lines: [{ speaker: 'Orestis', text: 'Three calls. Two messages. Not even a no.' }],
    alt: 'Orestis waits by a silent phone while Sakis, Savvas and John sit among their rehearsal gear.'
  },
  {
    id: 'not-trending',
    url: "./public/assets/generated/intro/intro-02-not-trending-v1.png",
    location: 'THE BOOKING OFFICE / FINALLY, AN ANSWER',
    title: '"Metal isn\'t trending."',
    caption: 'When a door finally opens, it is only to show them out.',
    lines: [
      { speaker: 'Manager', text: 'Heavy metal doesn\'t sell anymore. Come back with something trendy.' },
      { speaker: 'John', text: 'We came with a band. Not a marketing plan.' }
    ],
    alt: 'A distracted manager behind a desk dismisses the four bandmates without looking up from his tablet.'
  },
  {
    id: 'last-straw',
    url: "./public/assets/generated/intro/intro-03-last-straw-v1.png",
    location: 'BACK UNDERGROUND / THE LAST STRAW',
    title: 'No more asking permission.',
    caption: 'Back in rehearsal, frustration finds a better use.',
    lines: [
      { speaker: 'Savvas', text: 'Managers don\'t decide what people love. People do.' },
      { speaker: 'Sakis', text: 'Then let\'s stop playing to answering machines.' }
    ],
    alt: 'Savvas leans over an amplifier as Orestis, Sakis and John gather around him in determination.'
  },
  {
    id: 'the-plan',
    url: "./public/assets/generated/intro/intro-04-the-plan-v1.png",
    location: 'THESSALONIKI / LADADIKA / FOUR RIVAL SCENES',
    title: 'Their stages. Their crowds.',
    caption: 'One night in Ladadika, Thessaloniki. Four fictional clubs: Disco. Synth-pop. EDM. Greek pop. Each has an audience worth winning.',
    lines: [
      { speaker: 'John', text: 'We go where they play. On their own turf.' },
      { speaker: 'Orestis', text: 'No trend-chasing. We win them over our way.' }
    ],
    alt: 'The four friends plan a route between rival venues on a city map, with John pointing out the first stop.'
  },
  {
    id: 'their-home-turf',
    url: "./public/assets/generated/intro/intro-05-their-home-turf-v1.png",
    location: 'LADADIKA, THESSALONIKI / THE NIGHT BELONGS TO EVERYONE',
    title: 'One room at a time.',
    caption: 'No borrowed spotlight. No guaranteed fans. Just four musicians ready to earn every encore.',
    lines: [{ speaker: 'Sakis', text: 'They came for the beat. Let\'s give them thunder.' }],
    alt: 'The band looks down a lively street of mirrorball disco, geometric synth-pop, LED dance and luxurious Greek-pop venues.'
  },
  {
    id: 'first-stage',
    url: "./public/assets/generated/intro/intro-06-first-stage-v1.png",
    location: 'FIRST STOP / DISCO INFERNO',
    title: 'Make them listen.',
    caption: 'The Mirrorball Mob owns this room. Tonight, Drunkard steps into their spotlight.',
    lines: [{ speaker: 'Orestis', text: 'Their home. Our opening riff. Let\'s earn that encore.' }],
    alt: 'Orestis, Sakis, Savvas and John enter a golden disco club as the curious crowd turns toward their instruments.'
  }
];

export function introNavigation(index, action, panelCount = INTRO_PANELS.length) {
  if (!Number.isInteger(panelCount) || panelCount < 1) throw new RangeError('Invalid comic panel count.');
  if (!Number.isInteger(index) || index < 0 || index >= panelCount) throw new RangeError('Invalid intro panel index.');
  if (!['next', 'back', 'skip'].includes(action)) throw new Error(`Unknown intro action: ${action}`);
  const complete = action === 'skip' || (action === 'next' && index === panelCount - 1);
  return { index: complete ? index : action === 'back' ? Math.max(0, index - 1) : index + 1, complete };
}

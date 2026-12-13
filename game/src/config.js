// Golden Hour Fishing — tuning, species and gear.
// One day runs from 06:00 to 18:00. The water is 420 px deep (surface y=300,
// bottom y=720); every depth below is in px under the surface.
export const VIEW = { width: 1280, height: 720 };
export const WATER_Y = 300;
export const WATER_DEPTH = 420;
export const PIER_END_X = 330;
export const STEP = 1 / 60;
export const DAY_START_MIN = 360; // 06:00
export const DAY_END_MIN = 1080; // 18:00
export const DAY_RATE_MIN_PER_SEC = 4; // a day lasts 180 s of play
export const BEST_KEY = 'golden-hour-fishing-best';

// Bite window: how long a fish waits on the hook before it lets go.
export const BITE_WINDOW_S = 0.95;
// Fight: tension above this starts the snap timer, below this the slack timer.
export const SNAP_TENSION = 0.88;
export const SLACK_TENSION = 0.12;
export const SNAP_TIME_S = 0.5;
export const SLACK_TIME_S = 1.1;

// A fish species: where it swims, when it feeds, what it is worth, how it fights.
export const SPECIES = [
  { id: 'minnow', name: 'Minnow', minDepth: 30, maxDepth: 120, fromHour: 6, toHour: 18,
    size: 0.55, value: 1, pull: 0.15, weight: 3.0, body: '#c8ccd2', belly: '#eef1f4',
    fin: '#9aa2ab', mark: 'plain', swim: 26 },
  { id: 'bluegill', name: 'Sunny Bluegill', minDepth: 60, maxDepth: 170, fromHour: 6, toHour: 12,
    size: 0.8, value: 3, pull: 0.25, weight: 2.4, body: '#e8912d', belly: '#f7cf8a',
    fin: '#2d6fa8', mark: 'bars', swim: 34 },
  { id: 'perch', name: 'Silver Perch', minDepth: 120, maxDepth: 270, fromHour: 6, toHour: 18,
    size: 1.0, value: 5, pull: 0.35, weight: 2.2, body: '#8fae94', belly: '#dfe9dc',
    fin: '#5d7d63', mark: 'bars', swim: 42 },
  { id: 'trout', name: 'Dawn Trout', minDepth: 100, maxDepth: 230, fromHour: 6, toHour: 10,
    size: 1.2, value: 8, pull: 0.5, weight: 1.6, body: '#c98a7d', belly: '#f2d7c9',
    fin: '#8a5a4d', mark: 'spots', swim: 52 },
  { id: 'bass', name: 'Emerald Bass', minDepth: 180, maxDepth: 330, fromHour: 10, toHour: 16,
    size: 1.4, value: 12, pull: 0.65, weight: 1.3, body: '#3f7d4a', belly: '#cfe3b8',
    fin: '#2c5a34', mark: 'bars', swim: 58 },
  { id: 'catfish', name: 'Mud Catfish', minDepth: 280, maxDepth: 420, fromHour: 11, toHour: 17,
    size: 1.7, value: 15, pull: 0.8, weight: 1.1, body: '#6b6257', belly: '#b8ac96',
    fin: '#4a4238', mark: 'plain', swim: 44 },
  { id: 'carp', name: 'Golden Carp', minDepth: 240, maxDepth: 390, fromHour: 16, toHour: 18,
    size: 1.6, value: 20, pull: 0.9, weight: 0.8, body: '#d9a520', belly: '#f4d878',
    fin: '#a67c10', mark: 'spots', swim: 48 },
  { id: 'koi', name: 'Ghost Koi', minDepth: 300, maxDepth: 420, fromHour: 17, toHour: 18,
    size: 1.5, value: 30, pull: 1.0, weight: 0.18, body: '#f2ede2', belly: '#ffffff',
    fin: '#c94f38', mark: 'spots', swim: 40 },
];

// Gear sold in the day-end shop. Coins are the day's catch value, 1 coin = $1.
export const RODS = [
  { id: 'bamboo', name: 'Bamboo Rod', price: 0, castBonus: 0, line: 1.0,
    blurb: 'Grandad’s old rod. It bends; it holds.' },
  { id: 'fibreglass', name: 'Fibreglass Rod', price: 25, castBonus: 45, line: 1.25,
    blurb: 'Casts farther, forgives a hard pull.' },
  { id: 'carbon', name: 'Carbon Rod', price: 60, castBonus: 90, line: 1.5,
    blurb: 'Light as a reed, strong as a promise.' },
];
export const BAITS = [
  { id: 'bread', name: 'Bread Crumbs', price: 0, bite: 1.0,
    blurb: 'Stale bread. The minnows do not mind.' },
  { id: 'worms', name: 'Garden Worms', price: 15, bite: 1.6,
    blurb: 'Wriggly. Trout and bass come looking.' },
  { id: 'lure', name: 'Golden Lure', price: 40, bite: 2.2,
    blurb: 'It glints like dusk. Carp cannot resist.' },
];

// Clickable buttons on the day-log screen (shared by world and renderer).
export const LOG_BUTTONS = {
  nextDay: { x: 500, y: 618, w: 280, h: 52, label: 'Fish another day' },
  rod: { x: 700, y: 250, w: 500, h: 86 },
  bait: { x: 700, y: 348, w: 500, h: 86 },
};
export const TITLE_BUTTON = { x: 440, y: 560, w: 400, h: 64, label: 'Cast off — press Space' };

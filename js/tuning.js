// Every number that decides how things drive, break, sound and chase. Change it here, not in the code.
// Speeds are m/s, times are seconds, angles are radians.

// How long a full day and night lasts, in real seconds. 1440 is 24 minutes: one game hour a minute.
export const DAY = 1440;

// How each class of vehicle handles. top, pow (acceleration) and grip live with each model in models.js.
//   brake     stopping power              coast     how fast it slows with nothing pressed
//   lock      steering angle              response  how quickly the wheels follow your hands
//   turn      how quickly the body follows the wheels (less = more inertia)
//   slide     grip left once it slides (less = drifts further)
//   density   weight for its size         tough     how much of a beating it takes
//   roll,dive suspension travel in corners and under braking        spring  how stiff it is
const CAR = { brake: 28, coast: 2.6, lock: .56, response: 9, turn: 8, slide: .55, density: 1, tough: 1, roll: 1, dive: 1, spring: 10, engine: 'four' };
export const CLASSES = {
  economy: { ...CAR, brake: 26, response: 9.5, turn: 8.5, slide: .7, density: .9, tough: .9, roll: 1.2, dive: 1.15, spring: 10, engine: 'small' },
  sedan: { ...CAR },
  sport: { ...CAR, brake: 37, lock: .58, response: 13, turn: 10.5, slide: .5, density: .95, roll: .5, dive: .8, spring: 15, engine: 'sport' },
  super: { ...CAR, brake: 44, lock: .58, response: 15, turn: 12, slide: .6, density: .95, tough: .85, roll: .35, dive: .6, spring: 18, engine: 'twelve' },
  armour: { ...CAR, brake: 42, lock: .58, response: 12, turn: 10.5, slide: .5, density: 1.35, tough: 3, roll: .6, dive: 1.1, spring: 12, engine: 'beast' },
  muscle: { ...CAR, brake: 29, response: 8.5, turn: 7, slide: .34, density: 1.1, tough: 1.1, roll: 1.15, dive: 1.7, spring: 9, engine: 'v8' },
  electric: { ...CAR, brake: 33, coast: 4.2, response: 11, turn: 8.5, slide: .6, density: 1.25, roll: .7, dive: 1.1, spring: 12, engine: 'electric' },
  classic: { ...CAR, brake: 19, coast: 2, lock: .52, response: 5.5, turn: 5, slide: .5, density: 1.1, roll: 2.3, dive: 2.1, spring: 6, engine: 'cruiser' },
  suv: { ...CAR, brake: 24, lock: .52, response: 7, turn: 6, slide: .62, density: 1.1, tough: 1.25, roll: 1.75, dive: 1.5, spring: 8, engine: 'six' },
  truck: { ...CAR, brake: 21, lock: .52, response: 5.8, turn: 4.9, slide: .6, density: 1.15, tough: 1.45, roll: 1.8, dive: 1.6, spring: 7, engine: 'truck' },
  heavy: { ...CAR, brake: 15, coast: 1.9, lock: .6, response: 4, turn: 3.4, slide: .75, density: 1.5, tough: 2.4, roll: 1.5, dive: 1.2, spring: 5, engine: 'diesel' },
  patrol: { ...CAR, brake: 34, response: 11, turn: 9, slide: .6, density: 1.2, tough: 2, roll: .9, dive: 1.1, spring: 12, engine: 'patrol' },
  // Two wheels: they turn by leaning.
  //   lean, bite  furthest lean, and tyre force in a corner: together the sharpest turn at speed     spin  the sharpest turn when slow
  //   quick, free  how fast your hands turn in, and let go     tilt  how fast the lean follows     wobble, steady  unsteadiness, and the speed where it is gone
  motorcycle: { ...CAR, brake: 24, coast: 2.4, lock: .5, turn: 16, slide: .6, density: 2.4, tough: .8, dive: 3.4, spring: 10, engine: 'bike', lean: .92, bite: 17, spin: 2, quick: 5, free: 9, tilt: 11, wobble: .035, steady: 4 },
  scooter: { ...CAR, brake: 15, coast: 2, lock: .62, turn: 16, slide: .7, density: 1.8, tough: .8, dive: 1.6, spring: 10, engine: 'scooter', lean: .75, bite: 17, spin: 2, quick: 5.5, free: 9, tilt: 12, wobble: .04, steady: 3.5 },
  // Pedals: easy and sprint are [turns of the pedals a second, push, top speed]
  bicycle: { ...CAR, brake: 7.5, lock: .72, turn: 16, slide: .8, density: 1.7, tough: .8, dive: .6, spring: 10, engine: null, lean: .66, bite: 14, spin: 2, quick: 5, free: 9, tilt: 11, wobble: .085, steady: 3.6, pedal: { easy: [1.15, 3.1, 8.2], sprint: [1.95, 5.2, 13.5], roll: .42, air: .012 } },
};
export const CLASS_OF = {
  hatch: 'economy', micro: 'economy', sedan: 'sedan', cab: 'sedan', wagon: 'sedan', crossover: 'suv', minivan: 'suv', suv: 'suv', bigsuv: 'suv',
  coupe: 'sport', roadster: 'sport', cabrio: 'sport', muscle: 'muscle', cascade: 'muscle', ev: 'electric', classic: 'classic', pickup: 'truck', crew: 'truck', offroad: 'truck', van: 'truck', parcel: 'truck', icecream: 'truck',
  rosso: 'super', wedge: 'super', royal: 'super', papaya: 'super', bugmobile: 'armour', box: 'heavy', bus: 'heavy', police: 'patrol', moto: 'motorcycle', scooter: 'scooter', bicycle: 'bicycle',
};

// Which cars have nitro, and how it behaves. full: seconds in a full tank, refill: seconds to fill it, wait: pause before it refills, again: how full before it lights up again
export const NITRO = { cars: ['coupe', 'roadster', 'cabrio', 'muscle', 'cascade', 'rosso', 'wedge', 'royal', 'papaya', 'bugmobile'], full: 3.4, refill: 9, wait: 1.3, again: .2, pow: 2, top: 1.28 };

// Damage. A blow of strength 0 to 1 costs scale * blow ^ curve of a car's health (1 = as new); blows under least cost nothing.
// Below critical the engine fades out over fade seconds, and the car rolls to a stop.
export const DAMAGE = { least: .07, scale: .44, curve: 1.25, worn: .7, severe: .4, critical: .13, fade: 8 };

// Engine voices. cyl: how many bangs per two turns, idle and red: revs per minute, gears, cut: how bright, rumble: uneven low end, rasp: air and exhaust noise
export const ENGINES = {
  small: { cyl: 3, idle: 950, red: 6800, gears: 5, cut: 1500, rumble: .25, rasp: .16, gain: .8, harm: [1, .5, .5, .22, .16, .08] },
  four: { cyl: 4, idle: 820, red: 6200, gears: 6, cut: 1050, rumble: .3, rasp: .12, gain: .85, harm: [1, .55, .3, .16, .08] },
  six: { cyl: 6, idle: 700, red: 5400, gears: 6, cut: 720, rumble: .45, rasp: .14, gain: 1, harm: [1, .7, .28, .12, .06] },
  truck: { cyl: 6, idle: 640, red: 4400, gears: 5, cut: 620, rumble: .7, rasp: .2, gain: 1.1, harm: [1, .8, .4, .2, .1] },
  diesel: { cyl: 6, idle: 560, red: 2500, gears: 6, cut: 820, rumble: .85, rasp: .5, gain: 1.15, harm: [1, .9, .7, .5, .4, .3, .2], clatter: true },
  sport: { cyl: 6, idle: 950, red: 8400, gears: 6, cut: 2300, rumble: .3, rasp: .26, gain: 1.05, harm: [1, .7, .6, .45, .3, .2, .14] },
  twelve: { cyl: 12, idle: 1050, red: 9000, gears: 7, cut: 2700, rumble: .18, rasp: .3, gain: 1.15, harm: [1, .55, .75, .5, .42, .3, .22, .16] },
  beast: { cyl: 8, idle: 520, red: 5200, gears: 5, cut: 980, rumble: 1.1, rasp: .55, gain: 1.35, harm: [1, .95, .6, .5, .3, .22, .12] },
  v8: { cyl: 8, idle: 680, red: 6300, gears: 5, cut: 1250, rumble: 1, rasp: .3, gain: 1.2, harm: [1, .85, .5, .35, .2, .12] },
  cruiser: { cyl: 8, idle: 560, red: 4500, gears: 3, cut: 640, rumble: .8, rasp: .12, gain: .95, harm: [1, .7, .25, .1] },
  patrol: { cyl: 6, idle: 750, red: 6600, gears: 6, cut: 1300, rumble: .5, rasp: .2, gain: 1, harm: [1, .7, .4, .25, .12] },
  bike: { cyl: 4, idle: 1300, red: 13000, gears: 6, cut: 3200, rumble: .12, rasp: .3, gain: .8, harm: [1, .45, .55, .3, .3, .16, .12] },
  scooter: { cyl: 2, idle: 1600, red: 8200, gears: 1, cut: 1900, rumble: .1, rasp: .34, gain: .62, harm: [1, .3, .7, .25, .5, .2, .3] },
  outboard: { cyl: 6, idle: 720, red: 5600, gears: 1, cut: 1100, rumble: .5, rasp: .24, gain: 1, harm: [1, .8, .45, .3, .18, .1] },
  marine: { cyl: 6, idle: 480, red: 2100, gears: 1, cut: 560, rumble: .9, rasp: .2, gain: 1.05, harm: [1, .9, .5, .3, .15] },
  auxiliary: { cyl: 3, idle: 620, red: 2600, gears: 1, cut: 640, rumble: .6, rasp: .16, gain: .8, harm: [1, .7, .4, .2, .1] },
  propeller: { cyl: 4, idle: 720, red: 2700, gears: 1, cut: 900, rumble: .8, rasp: .42, gain: 1.15, harm: [1, .85, .6, .45, .3, .2, .14] },
  turbine: { cyl: 10, idle: 1500, red: 5600, gears: 1, cut: 1500, rumble: .1, rasp: 1.5, gain: .5, harm: [1, .1, .22, .05, .08] },
  electric: { electric: true, gain: .5 },
};

// Boats you can ride. top: m/s, pow: push, turn: radians a second, answer: how quickly it starts turning, grip: how well it holds sideways, hands and throttle: how fast wheel and engine follow
//   lift: how far the bow comes up, rise: how far it rises out of the water at speed, lean: into a turn (below 0: out of it), draft: how deep it goes, tall: the bridge has to open for it, planes: throws water behind it, roof: how high the camera looks from
export const CRAFT = {
  dinghy: { name: 'Micro Service', top: 11, pow: 4.6, turn: 1.3, answer: 3.8, grip: 1.6, hands: 6, throttle: 3.2, lift: .09, rise: .08, lean: .02, draft: .2, roof: 1.3, engine: 'outboard', planes: true },
  sail: { name: 'Async Await', top: 9, pow: 1.7, turn: .46, answer: 1.2, grip: 2.4, hands: 2.6, throttle: 1.2, lift: .01, rise: 0, lean: -.03, draft: .8, roof: 4, engine: 'auxiliary', tall: true },
  runabout: { name: 'Quick Commit', top: 24, pow: 8.5, turn: 1.15, answer: 3.4, grip: 1.7, hands: 6, throttle: 3.5, lift: .1, rise: .16, lean: .016, draft: .3, roof: 1.6, engine: 'outboard', planes: true },
  cruiser: { name: 'Cabin Cache', top: 16.5, pow: 4.6, turn: .72, answer: 1.9, grip: 1.5, hands: 4, throttle: 1.8, lift: .06, rise: .12, lean: .009, draft: .55, roof: 3.9, engine: 'marine', tall: true, planes: true },
  yacht: { name: 'Enterprise Edition', top: 14, pow: 2.7, turn: .42, answer: 1.1, grip: 1.3, hands: 2.6, throttle: 1.1, lift: .03, rise: .1, lean: .006, draft: .9, roof: 5.6, engine: 'marine', tall: true },
  sloop: { name: 'Lazy Loader', top: 7.5, pow: 1.9, turn: .62, answer: 1.6, grip: 2.2, hands: 3, throttle: 1.6, lift: .015, rise: 0, lean: -.02, draft: .7, roof: 2.6, engine: 'auxiliary', tall: true },
  yawl: { name: 'Long Poller', top: 8.5, pow: 1.7, turn: .48, answer: 1.3, grip: 2.2, hands: 2.6, throttle: 1.3, lift: .012, rise: 0, lean: -.02, draft: .8, roof: 3, engine: 'auxiliary', tall: true },
};

// Working boats: they sail and they are moored, but nobody hands you the wheel. inside: you can't see who steers
CRAFT.trawler = { name: 'Catch Block', top: 9, pow: 1.6, turn: .42, answer: 1.1, grip: 1.6, hands: 2.4, throttle: 1, lift: .02, rise: 0, lean: -.01, draft: 1, roof: 4, engine: 'marine', tall: true, work: true, inside: true };
CRAFT.tug = { ...CRAFT.trawler, name: 'Pull Request', top: 8, pow: 2.2, turn: .6 }; CRAFT.bus = { ...CRAFT.trawler, name: 'WebSocket Water Bus', top: 14, pow: 2.8, turn: .5, answer: 1.4, draft: .7, roof: 4.6 };
// Life on the water. cruise: how much of its top speed a boat uses. about: how many should be near you. greet: how close you must come before they stop for you (metres), patience: for how long (seconds)
// dock: people on each dock. wakes, long: how many wakes are drawn and how many pieces they have, reach: up to what distance
export const AFLOAT = { cruise: .62, about: 9, greet: 9, patience: 40, dock: 4, wakes: 14, long: 18, reach: 260 };

// The airport. taxi, land and lift: how fast a plane rolls to its place, comes down and leaves the ground (m/s). from: how far south it appears, touch: where the wheels come down
// loud: how far off its engines are half as loud (metres). call: seconds between announcements in the terminal
export const AIRPORT = { taxi: 10, land: 62, lift: 62, from: 2700, touch: 330, loud: 75, call: [32, 60] };

// Breakpoint Bridge. angle: how far the two leaves open, leaf: how long each is, warn, gates and move: seconds for the bells, the gates and the leaves, call: how far off a boat asks for it to open,
// from: how far away boats start, speed: how fast they go, every: seconds between boats
export const BRIDGE = { angle: .62, leaf: 20, warn: 3, gates: 2.2, move: 6, call: 105, from: 620, speed: 6.5, every: [70, 130] };

// Police. They only act on what a patrol car could really have seen.
export const POLICE = {
  sight: 85, view: 1.5, hear: 16, // how far they see, how far to each side of straight ahead (radians), and how close they notice anything
  heavy: .3, reckless: 3, window: 10, // a crash this hard is a crime; so are this many smaller incidents within this many seconds
  cruisers: [2, 2, 3, 4, 5], escalate: [16, 16, 45, 35], // patrol cars at each star, and how many seconds until the next star comes by itself. Heavy crashes bring it closer
  chase: 1.12, catchUp: .3, // engine tuning, and how much extra when they are far behind
  tough: .8, resupply: 11, // how much of each blow counts against them, and how long until a wrecked cruiser is replaced
  ram: 34, back: 1.15, // from how far they line up a hit, and how long they fall back afterwards
  lose: 13, foot: 9, corner: 7.5, hold: 2.6, // seconds out of sight until they give up in a car and on foot; how close and how long to arrest someone on foot
  ring: 85, // how far off they stop while you come down under a parachute
  busted: 3.4, // length of the arrest scene
};

// Street races. cars: who accepts, reach: how close you must pull up, gates: most checkpoints, skill: slowest and quickest drivers, rest: seconds before the same car races again
export const STREET = { cars: ['coupe', 'roadster', 'cabrio', 'muscle', 'cascade', 'ev'], reach: 12, gates: 10, skill: [.84, 1], rest: 90 };

// Talking to people
// reach: how close you need to be, leave: how far before the chat ends, memory: how many exchanges they remember, patience: seconds to wait for the language model before using a written answer
export const TALK = { reach: 2.6, leave: 4.2, patience: 7, memory: 4 };

// Null Beach. people, lite: how many live there on a computer and on a phone, rest: how long they lie about (seconds), wake: they only move, and are only drawn, when you are south of this line
export const BEACH = { people: 104, lite: 30, rest: [35, 110], wake: 20, court: { x: 128, z: 291 }, fire: { x: -64, z: 281 }, towers: [-230, -140, 90, 190], carts: [-150, -40, 104, 190] };

// The sound of the city around you. gain: everything together; foot, car, open: how much of it you hear on foot, in a closed car, and in an open car or on a bike;
// the next line: how loud each layer can get; horn, siren, gull, chat: seconds between two of them, shortest and longest; passing: how many moving cars you hear one by one, and how far
export const STREETLIFE = {
  gain: 1, foot: 1, car: .24, open: .5, phones: .4,
  road: .5, crowd: .5, waves: .6, birds: .2, chatter: .5, gulls: .16, cars: .5, steps: .3, others: .11,
  horn: [14, 46], siren: [80, 210], clink: [.5, 2.6], toot: [22, 70], gull: [7, 24], chat: [5, 15], passing: 4, reach: 42,
};

// The graphics levels: High, Medium and Fast, the three that G goes through, and Fast without shadows for machines that need even less.
// fps: what the game aims for. limit: never draw more often than this (0: as often as the screen can; phones always stop at fps, to spare the battery)
// side: the most pixels along the longer side of the picture (0: no limit). dpr, phone: the most pixels per point on sharp screens, on a computer and on a phone
// floor: how far the picture may shrink when the machine can't keep up, before anything else changes. blades, flowers: share of the grass and flowers
// view: how far you can see, in metres, before haze takes over (0: to the horizon). simple: plain balls for treetops
export const LEVELS = [
  { id: 'high', name: 'High', fps: 60, limit: 0, side: 0, dpr: 1.5, phone: 1.5, floor: .7, shadows: true, blades: 1, flowers: 1 },
  { id: 'medium', name: 'Medium', fps: 60, limit: 0, side: 0, dpr: 1, phone: 1.25, floor: .7, shadows: true, blades: 30 / 52, flowers: 6 / 9 },
  { id: 'fast', name: 'Fast', fps: 30, limit: 30, side: 768, dpr: 1, phone: 1, floor: .7, shadows: true, blades: 14 / 52, flowers: 3.5 / 9 },
  { id: 'fast', name: 'Fast', fps: 30, limit: 30, side: 768, dpr: 1, phone: 1, floor: .55, shadows: false, blades: 0, flowers: 0, view: 240, simple: true },
];

// The settings behind the gear next to Graphics, for people who want to find out for themselves what runs well (panel.js shows them, device.js works them out)
// of: what you can choose, value and label. at: what each graphics level uses. pipe: only possible in browsers that can draw the painted look
export const KNOBS = [
  { id: 'size', name: 'Resolution', text: 'Share of the pixels your screen has. Auto follows the level and drops a little when the game gets slow. Changes speed the most.', of: [[0, 'Auto'], [.5, '50%'], [.75, '75%'], [1, '100%'], [1.5, '150%']], at: [0, 0, 0, 0] },
  { id: 'fps', name: 'Frame rate limit', text: 'The most pictures a second. A limit saves battery and heat.', of: [[30, '30'], [60, '60'], [120, '120'], [0, 'None']], at: [0, 0, 30, 30] },
  { id: 'rays', name: 'Ray tracing', text: 'Real reflections in windows, cars and wet streets. High looks further. Heavy.', pipe: true, of: [[0, 'Off'], [1, 'Low'], [2, 'High']], at: [2, 0, 0, 0] },
  { id: 'shadows', name: 'Shadows', text: 'High has sharper edges.', of: [[0, 'Off'], [1, 'Low'], [2, 'High']], at: [2, 2, 2, 0] },
  { id: 'smooth', name: 'Edge smoothing', text: 'Takes the steps out of slanted lines.', pipe: true, of: [[0, 'Off'], [2, '2x'], [4, '4x']], at: [4, 4, 4, 4] },
  { id: 'paint', name: 'Painted look', text: 'Brush strokes over the whole picture. Off is crisper and quicker.', pipe: true, of: [[0, 'Off'], [1, 'On']], at: [1, 1, 0, 0] },
  { id: 'ao', name: 'Corner shading', text: 'Soft darkness in corners and under cars.', pipe: true, of: [[0, 'Off'], [1, 'On']], at: [1, 1, 0, 0] },
  { id: 'light', name: 'Light effects', text: 'Haze, sun beams, glow, and colours that follow the time of day.', pipe: true, of: [[0, 'Off'], [1, 'On']], at: [1, 1, 0, 0] },
  { id: 'shops', name: 'Shop interiors', text: 'Look into the shops instead of at a picture of them.', of: [[0, 'Off'], [1, 'On']], at: [1, 0, 0, 0] },
  { id: 'grass', name: 'Grass and flowers', text: 'How thickly they grow.', of: [[0, 'Off'], [1, 'Low'], [2, 'Medium'], [3, 'High']], at: [3, 2, 1, 0] },
  { id: 'view', name: 'View distance', text: 'How far you see before the haze takes over.', of: [[240, 'Short'], [600, 'Medium'], [0, 'Far']], at: [0, 0, 0, 240] },
];
// What some of those choices mean. rays: steps across the screen, and city blocks a ray can cross. shadows: pixels along the side of the shadow picture. grass: share of the blades and of the flowers
export const KNOB = { rays: [[14, 0], [16, 4], [34, 9]], shadows: [0, 1536, 3072], grass: [[0, 0], [14 / 52, 3.5 / 9], [30 / 52, 6 / 9], [1, 1]], most: 5120 }; // most: never draw more pixels than this along the longer side

// Extra looks on top of the painted picture. Each has four numbers, one per graphics level: High, Medium, Fast, Fast without shadows. 0 turns it off there.
export const LOOK = {
  grade: [1, 1, 0, 0], // warm sunsets, cool nights: how far the colours move with the time of day
  haze: [1, 1, 0, 0], // air that thickens with distance and lights up towards a low sun
  shafts: [1, .8, 0, 0], // beams of light between buildings and trees when the sun is in view
  lamps: [1, 1, .7, 0], // light under street lamps, stronger in rain and fog
  ripples: [1, 1, 0, 0], // rings where rain falls into puddles
  spray: [1, 1, .5, 0], // water thrown up behind tyres
  glow: [1, 1, 0, 0], // a little more bloom at night and on wet streets
};

// Cracks along the edge of the screen after a crash. A crash is rated 0 to 1; from: anything lighter leaves the screen alone (driving into a wall at 30 km/h is about .3, at 50 about .6)
// Pairs go from the lightest crash that counts to the hardest. hold: seconds they stay; reach: how far along the edges they run; strength: how clear they are.
// fade: how quickly they go afterwards, higher is quicker; most: several crashes in a row can't hold them longer than this, in seconds
export const SCREEN = { from: .2, hold: [1, 1.7], reach: [.42, .85], strength: [.64, .82], fade: 2.2, most: 2.6 };

// How people move. arms: how far they swing, sway: how much the hips go from side to side (1 is what is measured on real people)
export const GAIT = { arms: 1, sway: 1 };

// Bodies, see bodies.js. r: how wide people are (radius, metres), see: how far ahead they look for others to walk round, quick: how fast they step aside, aside: how far from their line at most,
// feel: how fast you have to bump into them before they stagger (metres a second), far: people further away than this are left alone
export const BODY = { r: .255, see: 2.6, quick: .95, aside: .95, feel: 1.1, far: 75 };

// Getting out of the way, see dodge.js. nerve: how many seconds before it hits them people move, margin: how close beside its path is still too close (metres), calm: below this speed they only step aside, angry: how many shake a fist afterwards
export const DODGE = { nerve: [.8, 1.25], margin: .7, calm: 3.5, angry: .35 };

// Planes you can fly. stall: the slowest a wing still carries it (m/s), top: the fastest it goes level, push: how hard the engine pulls (m/s2), cruise: power when you let go of everything, spool: how fast the engine answers
//   pitch, roll: how fast the nose and the wings follow (radians a second), steep: how steeply it climbs or dives, bank: how far it leans in a turn, agile: turns tighter than a real one, load: the most a wing takes, in times its weight, glide: how steeply it comes down while you hold the brakes
//   hard: the hardest touchdown it survives (m/s), eye: the pilot, forward and up, gear: the wheels go up in the air
export const WINGS = {
  trainer: { name: 'Hello World', stall: 20, top: 62, push: 5.6, cruise: .5, spool: .8, pitch: .62, roll: 3.2, steep: .85, bank: .95, agile: 1.75, load: 3.6, glide: .16, hard: 7, eye: [.6, 1.84], engine: 'propeller' },
  suite: { name: 'Private Repo', stall: 33, top: 112, push: 9, cruise: .42, spool: .55, pitch: .42, roll: 2.6, steep: .8, bank: 1, agile: 2, load: 3.2, glide: .13, hard: 6.6, eye: [9.9, 2.4], engine: 'turbine', gear: true },
  hopper: { name: 'Edge Hopper', stall: 35, top: 98, push: 7, cruise: .46, spool: .42, pitch: .33, roll: 1.9, steep: .65, bank: .85, agile: 1.9, load: 2.6, glide: .11, hard: 6.4, eye: [13.9, 2.7], engine: 'turbine', gear: true },
};
// top: as high as planes go. x, n, s: how far out, before the autopilot turns you back. scrape: up to this speed a bump is only a bump. brake, back: on the ground, and how fast it pushes back
export const AIR = { top: 420, x: 1500, n: -1050, s: 1350, scrape: 7, brake: 8, back: 2.6 };
// The two fighter jets after a stolen plane. alarm: seconds the siren howls before the stars come, shock: how long the cockpit shouts after a hit, sink: it shouts again when you fall faster than this (m/s). over: how high you must be, from: how far behind you they appear, gap: seconds between their three warnings, back: how far behind you they shoot from (m), close: how fast they catch up (m/s), low: under this height they hold their fire, stay: seconds they circle after you are down
//   waves: missiles at once, wave after wave. The first and the last wave: speed faster than you (m/s), turn: compared with the best your plane can do, rest: seconds in between. lead: how far the last one thinks ahead, lock: seconds of warning, cue: seconds before the first ones arrive that you are told to turn
export const RAPTORS = { alarm: 3, shock: 10, sink: 8, over: 12, from: 650, gap: 6, back: 135, close: 130, low: 14, stay: 5, waves: [1, 1, 1, 1, 2, 2], speed: [42, 74], turn: [.5, 1.24], rest: [5, 2.4], lead: .8, lock: 1.9, cue: 1.5 };
// Jumping. least: how high a plane must be, floor: below this the parachute no longer opens, fall: free fall speed (m/s), track, drift: how far you can move sideways while falling, and how quickly
// go, sink: gliding with hands off, dive, slow: the same leaning forward and with both handles down, turn: radians a second, soft: a landing slower than this is a good one
// What you hear up there. gain: how loud the air is, phones: the same with headphones on. street: how high above the street the city is fully there, and from where on you hear none of it (m)
export const FALLING = { gain: 3.3, phones: .55, street: [6, 32] };
export const CHUTE = { least: 26, floor: 5, fall: 52, track: 16, drift: .9, go: 10.5, sink: 3.5, dive: [15, 7.5], slow: [5, 2.3], turn: 1.05, soft: 2.7 };

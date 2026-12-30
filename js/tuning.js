// Every number that decides how things drive, break, sound and chase. Change it here, not in the code.
// Speeds are m/s, times are seconds, angles are radians.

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
  muscle: { ...CAR, brake: 29, response: 8.5, turn: 7, slide: .34, density: 1.1, tough: 1.1, roll: 1.15, dive: 1.7, spring: 9, engine: 'v8' },
  electric: { ...CAR, brake: 33, coast: 4.2, response: 11, turn: 8.5, slide: .6, density: 1.25, roll: .7, dive: 1.1, spring: 12, engine: 'electric' },
  classic: { ...CAR, brake: 19, coast: 2, lock: .52, response: 5.5, turn: 5, slide: .5, density: 1.1, roll: 2.3, dive: 2.1, spring: 6, engine: 'cruiser' },
  suv: { ...CAR, brake: 24, lock: .52, response: 7, turn: 6, slide: .62, density: 1.1, tough: 1.25, roll: 1.75, dive: 1.5, spring: 8, engine: 'six' },
  truck: { ...CAR, brake: 21, lock: .52, response: 5.8, turn: 4.9, slide: .6, density: 1.15, tough: 1.45, roll: 1.8, dive: 1.6, spring: 7, engine: 'truck' },
  heavy: { ...CAR, brake: 15, coast: 1.9, lock: .6, response: 4, turn: 3.4, slide: .75, density: 1.5, tough: 2.4, roll: 1.5, dive: 1.2, spring: 5, engine: 'diesel' },
  patrol: { ...CAR, brake: 34, response: 11, turn: 9, slide: .6, density: 1.2, tough: 2, roll: .9, dive: 1.1, spring: 12, engine: 'patrol' },
  // Two wheels: they turn by leaning.
  //   lean  furthest lean     quick  how fast it tips over     bite  tyre force in a corner     wobble, steady  unsteadiness, and the speed where it is gone
  motorcycle: { ...CAR, brake: 24, coast: 2.4, lock: .5, response: 7, turn: 11, slide: .6, density: 2.4, tough: .8, dive: 3.4, spring: 10, engine: 'bike', lean: .92, quick: 5.2, bite: 17, wobble: .035, steady: 4 },
  scooter: { ...CAR, brake: 15, coast: 2, lock: .62, response: 8, turn: 11, slide: .7, density: 1.8, tough: .8, dive: 1.6, spring: 10, engine: 'scooter', lean: .7, quick: 6, bite: 14, wobble: .04, steady: 3.5 },
  // Pedals: easy and sprint are [turns of the pedals a second, push, top speed]
  bicycle: { ...CAR, brake: 7.5, lock: .72, response: 7, turn: 11, slide: .8, density: 1.7, tough: .8, dive: .6, spring: 10, engine: null, lean: .62, quick: 5, bite: 12, wobble: .085, steady: 3.6, pedal: { easy: [1.15, 3.1, 8.2], sprint: [1.95, 5.2, 13.5], roll: .42, air: .012 } },
};
export const CLASS_OF = {
  hatch: 'economy', micro: 'economy', sedan: 'sedan', cab: 'sedan', wagon: 'sedan', crossover: 'suv', minivan: 'suv', suv: 'suv', bigsuv: 'suv',
  coupe: 'sport', roadster: 'sport', muscle: 'muscle', ev: 'electric', classic: 'classic', pickup: 'truck', crew: 'truck', offroad: 'truck', van: 'truck', parcel: 'truck', icecream: 'truck',
  box: 'heavy', bus: 'heavy', police: 'patrol', moto: 'motorcycle', scooter: 'scooter', bicycle: 'bicycle',
};

// Which cars have nitro, and how it behaves. full: seconds in a full tank, refill: seconds to fill it, wait: pause before it refills, again: how full before it lights up again
export const NITRO = { cars: ['coupe', 'roadster', 'muscle'], full: 3.4, refill: 9, wait: 1.3, again: .2, pow: 2, top: 1.28 };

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
  v8: { cyl: 8, idle: 680, red: 6300, gears: 5, cut: 1250, rumble: 1, rasp: .3, gain: 1.2, harm: [1, .85, .5, .35, .2, .12] },
  cruiser: { cyl: 8, idle: 560, red: 4500, gears: 3, cut: 640, rumble: .8, rasp: .12, gain: .95, harm: [1, .7, .25, .1] },
  patrol: { cyl: 6, idle: 750, red: 6600, gears: 6, cut: 1300, rumble: .5, rasp: .2, gain: 1, harm: [1, .7, .4, .25, .12] },
  bike: { cyl: 4, idle: 1300, red: 13000, gears: 6, cut: 3200, rumble: .12, rasp: .3, gain: .8, harm: [1, .45, .55, .3, .3, .16, .12] },
  scooter: { cyl: 2, idle: 1600, red: 8200, gears: 1, cut: 1900, rumble: .1, rasp: .34, gain: .62, harm: [1, .3, .7, .25, .5, .2, .3] },
  electric: { electric: true, gain: .5 },
};

// Police. They only act on what a patrol car could really have seen.
export const POLICE = {
  sight: 85, view: 1.5, hear: 16, // how far they see, how far to each side of straight ahead (radians), and how close they notice anything
  heavy: .3, reckless: 3, window: 10, // a crash this hard is a crime; so are this many smaller incidents within this many seconds
  cruisers: [2, 3, 4], escalate: [32, 45], // patrol cars at each severity, and how long until it goes up by itself
  chase: 1.12, catchUp: .3, // engine tuning, and how much extra when they are far behind
  tough: .8, resupply: 11, // how much of each blow counts against them, and how long until a wrecked cruiser is replaced
  ram: 34, back: 1.15, // from how far they line up a hit, and how long they fall back afterwards
  lose: 13, foot: 9, corner: 7.5, hold: 2.6, // seconds out of sight until they give up in a car and on foot; how close and how long to arrest someone on foot
  busted: 3.4, // length of the arrest scene
};

// Street races. cars: who accepts, reach: how close you must pull up, gates: most checkpoints, skill: slowest and quickest drivers, rest: seconds before the same car races again
export const STREET = { cars: ['coupe', 'roadster', 'muscle', 'ev'], reach: 12, gates: 10, skill: [.84, 1], rest: 90 };

// Talking to people
// reach: how close you need to be, leave: how far before the chat ends, memory: how many exchanges they remember, patience: seconds to wait for the language model before using a written answer
export const TALK = { reach: 2.6, leave: 4.2, patience: 7, memory: 4 };

// Null Beach. people, lite: how many live there on a computer and on a phone, rest: how long they lie about (seconds), wake: they only move, and are only drawn, when you are south of this line
export const BEACH = { people: 104, lite: 30, rest: [35, 110], wake: 20, court: { x: 128, z: 291 }, fire: { x: -64, z: 281 }, towers: [-230, -140, 90, 190], carts: [-150, -40, 104, 190] };

// How far the city has got while it is being built. Each stage counts its own steps, so this is real work done and not a clock.
// share: how much of the whole wait a stage takes. steps: how many there are, where the stage doesn't say so itself.
// These only decide how evenly the bar moves. With a wrong number it waits or jumps a little, but it still ends at 100
export const STAGES = {
  code: { share: 15, steps: 64 }, // files arriving
  cars: { share: 16 },
  city: { share: 33, steps: 66 },
  people: { share: 2, steps: 3 },
  paint: { share: 12 }, // shaders being compiled
  trial: { share: 22 }, // everything drawn once, so nothing stutters later
};

// show gets a number from 0 to 1 that never goes down. Returns the function that every step calls: (stage, how many steps it has)
export function loading(show) {
  const names = Object.keys(STAGES), all = names.reduce((a, k) => a + STAGES[k].share, 0); let now = '', n = 0, most = 0;
  return (stage, of = STAGES[stage]?.steps || 1) => {
    const i = names.indexOf(stage), at = names.indexOf(now); if (i < 0 || i < at) return; if (stage !== now) { now = stage; n = 0; performance.mark(`load-${stage}`); } n++;
    const before = names.slice(0, i).reduce((a, k) => a + STAGES[k].share, 0), v = (before + STAGES[stage].share * Math.min(1, n / of)) / all; if (v > most) show(most = v);
  };
}

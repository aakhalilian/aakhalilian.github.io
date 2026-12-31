// Miles or kilometres, 2:13 PM or 14:13, by the region in the browser's language. The game itself always counts in metres and seconds; this only changes what is written on the screen.
const FT = 3.28084, YD = 1.09361, MI = 1609.344, US = ['US', 'PR', 'GU', 'VI', 'AS', 'MP'], UK = ['GB', 'IM', 'JE', 'GG'];

// 'us': miles and feet, 'uk': miles and yards, 'metric': everywhere else. A language without a region ("en") counts as where most of its speakers are
export function system(lang) {
  try { const r = new Intl.Locale(lang).maximize().region; return US.includes(r) ? 'us' : UK.includes(r) ? 'uk' : 'metric'; } catch { return 'metric'; }
}

const miles = m => `${(m / MI).toFixed(1)} mi`, to = (v, step) => Math.round(v / step) * step;
export function units(kind) {
  const metric = kind === 'metric', us = kind === 'us', one = us ? FT : metric ? 1 : YD, name = us ? 'ft' : metric ? 'm' : 'yd';
  return {
    kind, speedName: metric ? 'km/h' : 'mph',
    speed: v => Math.round(Math.abs(v) * (metric ? 3.6 : 3600 / MI)), // from metres a second
    // How far to go
    far: m => metric ? m > 995 ? `${(m / 1000).toFixed(1)} km` : `${to(m, 10)} m` : us ? m * FT < 975 ? `${to(m * FT, m * FT < 200 ? 10 : 50)} ft` : miles(m) : m * YD < 435 ? `${to(m * YD, 10)} yd` : miles(m),
    near: m => `${to(m * one, us ? 20 : 5)} ${name}`, // something close that comes closer quickly
    high: m => metric ? `${Math.max(0, Math.round(m))} m` : `${Math.max(0, to(m * FT, 5))} ft`, // the British measure height in feet too
    // The longest round length that fits a scale bar, s pixels a metre and at most room pixels: [metres, what to write]
    bar: (s, room) => { const v = [...us ? [2000, 1000] : [], 500, 200, 100, 50, 20].find(v => v / one * s < room) || 10; return [v / one, `${v} ${name}`]; },
  };
}

// Does this language write the time as 2:13 PM? The browser knows
export function twelve(lang) { try { return !!new Intl.DateTimeFormat(lang, { hour: 'numeric' }).resolvedOptions().hour12; } catch { return false; } }
// hours: 0 to 24, with a fraction
export function time(hours, h12 = H12) {
  const m = Math.floor(hours * 60) % 1440, h = Math.floor(m / 60), mm = String(m % 60).padStart(2, '0');
  return h12 ? `${h % 12 || 12}:${mm} ${h < 12 ? 'AM' : 'PM'}` : `${String(h).padStart(2, '0')}:${mm}`;
}
const H12 = twelve(globalThis.navigator?.language);
export const U = units(system(globalThis.navigator?.language));

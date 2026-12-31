// What kind of machine is this, and which graphics should it start with? Only guesses from what the browser is willing to tell; pace.js then measures.
// Nothing here draws, and nothing is stored or sent anywhere. Missing answers are fine: they count neither for nor against.
import { LEVELS, LOOK, KNOBS, KNOB } from './tuning.js';

const SOFT = /swiftshader|llvmpipe|softpipe|lavapipe|software|basic render/i;
const STRONG = /\bRTX\b|TITAN|Quadro P[2-6]\d{3}|GTX (9[78]0|10[678]0|16[56]0)|Radeon.* RX (Vega|[5-9]\d{3}|[45][78]0)|Radeon Pro (5[3-9]|Vega|W)|Arc.* (A[57]|B5)\d\d\b|Apple M\d|Adreno.* (7[4-9]\d|8\d\d)\b|Immortalis|Mali-G(71[05]|720|9\d\d)|Xclipse 9[2-9]\d/i;
const WEAK = /\bGMA\b|\bHD Graphics|UHD Graphics(?! 7[3-7]\d)|GeForce (GT |MX|[2-9]\d{2}(M|A)?\b|GTX [2-6]\d\d)|Radeon (HD|R[2-7])\b|Adreno.* ([2-5]\d\d|6[01]\d)\b|Mali-(T|4|G3|G5[127])|PowerVR|VideoCore/i;
export const gpu = name => !name ? 'unknown' : SOFT.test(name) ? 'software' : /or similar/i.test(name) && !/RTX|Apple M/i.test(name) ? 'fair' : STRONG.test(name) ? 'strong' : WEAK.test(name) ? 'weak' : /^(webkit webgl|mozilla|webgl|google swift)?$/i.test(name.trim()) ? 'unknown' : 'fair';

// Ask the browser. Takes a few milliseconds: one small drawing surface, no speed test
export function probe(nav = navigator, doc = document) {
  const s = { webgl2: false, webgl: false, renderer: '', caveat: false, texture: 0, half: false, cores: nav.hardwareConcurrency || 0, memory: nav.deviceMemory || 0, touch: false, mobile: false }, open = (kind, o) => { try { return doc.createElement('canvas').getContext(kind, o); } catch { return null; } };
  try { s.touch = matchMedia('(pointer: coarse)').matches; s.mobile = nav.userAgentData?.mobile ?? (/Android|iPhone|iPad|iPod|Mobile/i.test(nav.userAgent || '') || /Mac/.test(nav.platform || '') && nav.maxTouchPoints > 1); } catch { /* not told */ }
  let gl = open('webgl2', { failIfMajorPerformanceCaveat: true }); if (!gl) { gl = open('webgl2'); s.caveat = !!gl; } s.webgl2 = !!gl; if (!gl) { gl = open('webgl'); s.webgl = !!gl; return s; } s.webgl = true;
  try {
    let name = String(gl.getParameter(gl.RENDERER) || ''); if (gpu(name) === 'unknown') { const x = gl.getExtension('WEBGL_debug_renderer_info'); if (x) name = String(gl.getParameter(x.UNMASKED_RENDERER_WEBGL) || name); }
    s.renderer = name; s.texture = gl.getParameter(gl.MAX_TEXTURE_SIZE) || 0; s.half = !!(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'));
  } catch { /* a browser that keeps this to itself */ }
  gl.getExtension('WEBGL_lose_context')?.loseContext(); return s;
}

// high, medium or low, and why. Only drawing without a graphics chip decides on its own; anything else needs two signs
export function judge(s) {
  const g = gpu(s.renderer), why = [`graphics chip: ${g}`], low = r => ({ tier: 'low', gpu: g, why: [...why, r] });
  if (g === 'software') return low('drawn by the processor'); if (s.caveat) return low('the browser warns that it will be slow'); if (!s.half) return low('no room for the painted look');
  const signs = [g === 'weak' && 'weak graphics chip', s.cores > 0 && s.cores <= 4 && `${s.cores} cores`, s.memory > 0 && s.memory <= 4 && `${s.memory} GB memory`, s.texture > 0 && s.texture < 8192 && 'small textures only'].filter(Boolean); why.push(...signs);
  if (signs.length >= 2) return { tier: 'low', gpu: g, why };
  return { tier: g === 'strong' && !signs.length && (!s.cores || s.cores >= 6) && (!s.memory || s.memory >= 8) ? 'high' : 'medium', gpu: g, why };
}

// lite: smaller crowds and less traffic. That is settled while the city is built and can't be changed later, so touch screens always get it
// Everything the game wants to know about graphics, in one place. Game keeps it as game.gfx
// saved: what the player picked on an earlier visit, 'high', 'medium', 'fast' or 'custom'. tune: their own settings, if they ever made any. forced: ?q= in the address, for testing
export function plan(s, saved, forced = null, tune = null) {
  const { tier, why, gpu: g } = judge(s), best = s.half ? 0 : 2, fast = tier === 'low' && (g === 'software' || s.caveat) ? 3 : 2, kept = checked(tune), own = saved === 'custom' && !!kept, id = own ? Math.min(kept.level, 2) : ['high', 'medium', 'fast'].indexOf(saved === 'max' ? 'high' : saved) /* it used to be called max */, mine = id >= 0;
  const level = forced ?? (mine ? id === 2 ? fast : Math.max(id, best) : { high: 0, medium: 1, low: fast }[tier]);
  return settle({ kept, mine: own && forced === null ? kept.set : null, pick: mine ? own ? 'custom' : LEVELS[id].id : undefined, tier, why, best, fast, phone: s.mobile || s.touch, manual: mine, forced: forced !== null, smooth: g !== 'software', lite: tier === 'low' || s.touch, scale: 1 }, level);
}
// What the settings are on a level, on this machine
export const standard = (cfg, level) => { const L = LEVELS[level], v = Object.fromEntries(KNOBS.map(k => [k.id, k.at[level]])); v.fps = L.limit || (cfg.phone ? L.fps : 0); if (v.shadows && cfg.lite) v.shadows = 1; return v; };
// Settings from an earlier visit may be from an older version of the game: only keep what still exists
const checked = t => { if (!t || !t.set || !(t.level >= 0 && t.level <= 3)) return null; const set = {}; for (const k of KNOBS) if (k.of.some(o => o[0] === t.set[k.id])) set[k.id] = t.set[k.id]; return { level: t.level | 0, set }; };
// Fill in what belongs to a level: 0 High, 1 Medium, 2 Fast, 3 Fast without shadows. cfg.mine: the player's own settings on top of it, or null
export function settle(cfg, level) {
  const L = LEVELS[level], own = cfg.mine, v = { ...standard(cfg, level), ...own }, look = Object.fromEntries(Object.keys(LOOK).map(k => [k, LOOK[k][level]])); if (cfg.best > 0) for (const k of KNOBS) if (k.pipe) v[k.id] = k.at[3];
  const pipe = !!(v.rays || v.paint || v.ao || v.light); if (own) for (const k of ['grade', 'haze', 'shafts', 'glow']) look[k] = v.light ? look[k] || LOOK[k][1] : 0; const [wet, blocks] = KNOB.rays[v.rays], [blades, flowers] = KNOB.grass[v.grass];
  return Object.assign(cfg, { level, set: v, preset: own ? 'custom' : L.id, fps: own ? Math.min(60, v.fps || 60) : L.fps, limit: v.fps, size: v.size, side: L.side, dpr: cfg.phone ? L.phone : L.dpr, floor: L.floor, effects: { pipe, rays: v.rays, paint: v.paint, ao: v.ao, light: v.light, smooth: v.smooth, wet, blocks, shadows: KNOB.shadows[v.shadows], shops: v.shops, blades, flowers, view: v.view, ...look } });
}
// Pixels to draw for each pixel of the page
export function density(cfg, w, h, screen = 1) { const long = Math.max(w, h, 1); if (cfg.size) return Math.min((screen || 1) * cfg.size, KNOB.most / long); let d = Math.min(screen || 1, cfg.dpr); if (cfg.side) d = Math.min(d, cfg.side / long); return d * cfg.scale; }

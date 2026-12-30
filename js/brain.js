// A small language model, running on the visitor's own graphics card in a background worker. Nothing typed or said leaves the device.
let make; const MODEL = 'HuggingFaceTB/SmolLM2-360M-Instruct', REVISION = 'a10cc1512eabd3dde888204e902eca88bddb4951', LIB = 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.4.0';
onmessage = async ({ data: d }) => {
  try {
    if (d.load) {
      const { pipeline } = await import(LIB), parts = {}; let told = -1;
      make = await pipeline('text-generation', MODEL, { device: 'webgpu', dtype: 'q4f16', revision: REVISION, progress_callback: p => { if (p.status !== 'progress' || !p.total) return; parts[p.file] = [p.loaded, p.total]; let a = 0, b = 0; for (const k in parts) { a += parts[k][0]; b += parts[k][1]; } const n = b > 5e7 ? Math.min(99, Math.floor(a / b * 100)) : 0; if (n > told) { told = n; postMessage({ progress: n }); } } });
      await make([{ role: 'user', content: 'Hi' }], { max_new_tokens: 2 }); postMessage({ ready: true }); // the first answer is slow, so get it out of the way
    } else { const r = await make(d.ask, { max_new_tokens: 44, do_sample: true, temperature: .7, top_p: .9, repetition_penalty: 1.08 }); postMessage({ id: d.id, text: r[0].generated_text.at(-1).content }); }
  } catch (e) { postMessage({ id: d.id, error: String(e?.message || e).slice(0, 200) }); }
};

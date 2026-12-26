import { generate, type BuildId } from '../src/engine/generate';
import { Viewer } from '../src/viewer/viewer';

/** Draws one build off screen. Used by scripts/render.mjs to make every picture on the site. */

(window as never as Record<string, unknown>).shoot = (id: BuildId, w: number, h: number, mode: 'out' | 'in' | 'foundation' | 'walls' | 'outside' | number, q = 0.82, whole = false) => {
  const c = document.createElement('canvas'); c.width = w * 2; c.height = h * 2; document.getElementById('c')!.replaceWith(c); (c as HTMLElement).id = 'c';
  const b = generate(id), v = new Viewer(c, b, { still: true, whole });
  if (mode === 'in') {
    // The furnished ground floor of the main building, lit.
    const lit = b.steps.findIndex((s) => s.phase === 'lighting');
    v.setProgress(b.steps[lit].to, 0); v.setStep(lit);
  } else if (typeof mode === 'number') { v.setProgress(b.steps[mode].to, 0); v.setStep(mode); }
  else if (mode !== 'out') {
    // The end of a phase, seen from the usual spot.
    const last = b.steps.filter((s) => (mode === 'outside' ? s.phase === 'detail' : s.phase === mode)).pop()!;
    v.setProgress(last.to, 0);
  }
  v.renderNow();
  const o = document.createElement('canvas'); o.width = w; o.height = h; const g = o.getContext('2d')!; g.imageSmoothingQuality = 'high'; g.drawImage(c, 0, 0, w, h);
  const url = o.toDataURL('image/webp', q); v.dispose(); c.getContext('webgl2')?.getExtension('WEBGL_lose_context')?.loseContext(); 
  const n = document.createElement('canvas'); c.replaceWith(n); n.id = 'c';
  return url;
};
(window as never as Record<string, unknown>).ready = true;

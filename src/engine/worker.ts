/** Works out a build and its 3D faces away from the page, so a 90,000 block dam does not freeze a phone. */
import { facesOf, type Part } from '../viewer/faces';
import { thrifty } from './survival';
import { generate, plain, type BuildId } from './generate';

onmessage = (e: MessageEvent<{ n: number; id: BuildId; cheap?: boolean }>) => {
  const { n, id, cheap } = e.data;
  try { const b = cheap ? thrifty(generate(id)) : generate(id), faces = facesOf(b); postMessage({ n, build: { ...plain(b), faces } }, { transfer: Object.values(faces).flatMap((f) => Object.values(f as Part).map((a) => a.buffer as ArrayBuffer)) }); }
  catch (err) { postMessage({ n, error: String(err) }); }
};

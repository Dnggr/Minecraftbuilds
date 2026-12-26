import { render } from 'preact';
import '@fontsource/atkinson-hyperlegible/400.css';
import '@fontsource/atkinson-hyperlegible/700.css';
import '@fontsource/pixelify-sans/500.css';
import '@fontsource/pixelify-sans/600.css';
import './ui/style.css';
import { useStore } from './store';
import { BuildPage } from './ui/build';
import { Home } from './ui/home';
import { Library } from './ui/library';
import { NotFound, SavedPage } from './ui/misc';
import { A, useUrl } from './ui/util';

function App() {
  const url = useUrl(), path = url.split('?')[0].replace(/\.html$/, '').replace(/(.)\/+$/, '$1'), n = useStore().saved.length;
  let slug = path.startsWith('/builds/') ? path.slice(8) : null;
  try { slug = slug && decodeURIComponent(slug); } catch { /* a broken address is simply not found */ }
  const page = path === '/' || path === '/index' ? <Home /> : path === '/builds' ? <Library url={url} /> : path === '/saved' ? <SavedPage /> : slug ? <BuildPage slug={slug} /> : <NotFound />;
  return <>
    <a class="skip" href="#main">Skip to the page</a>
    <header class="top"><A href="/" class="brand"><svg viewBox="0 0 16 16" aria-hidden="true" shape-rendering="crispEdges"><path fill="#f7c325" d="M4 1h8v5H4z" /><path fill="#2b47b8" d="M0 7h8v8H0z" /><path fill="#5c8a3a" d="M8 7h8v8H8z" /></svg>Blockwright</A>
      <nav aria-label="Main"><A href="/builds" aria-current={path.startsWith('/builds') ? 'page' : undefined}>Builds</A><A href="/saved" aria-current={path === '/saved' ? 'page' : undefined}>Saved{n > 0 && <b>{n}</b>}</A></nav></header>
    {page}
    <footer class="foot"><div class="wrap"><p>Blockwright draws every building and texture itself. Block names follow Minecraft Java Edition.</p><p>Not an official Minecraft product. Not approved by or associated with Mojang or Microsoft.</p></div></footer>
  </>;
}
const root = document.getElementById('app')!;
root.textContent = '';
render(<App />, root);

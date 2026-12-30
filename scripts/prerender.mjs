#!/usr/bin/env node
/**
 * Last step of `npm run build`: saves the main pages as finished HTML, so
 * words and pictures show before any script runs, and link previews (which
 * run no scripts) get each page's own title.
 *
 *   dist/index.html, dist/shop.html, dist/product/<id>.html …  finished pages
 *   dist/shell.html                                            everything else
 */
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'
import { PassThrough } from 'node:stream'
import { text } from 'node:stream/consumers'
import { pathToFileURL } from 'node:url'
import { renderToPipeableStream } from 'react-dom/server'
import { build } from 'vite'

const SERVER = 'node_modules/.cache/aistylo-server'
await build({
  logLevel: 'warn',
  build: {
    ssr: 'src/entry-server.tsx', outDir: SERVER, emptyOutDir: true, copyPublicDir: false,
    // Under node_modules, only .mjs files count as modern modules.
    rollupOptions: { output: { entryFileNames: '[name].mjs', chunkFileNames: '[name]-[hash].mjs' } },
  },
})
const { pages, pageAt, serverPage, stamp } = await import(pathToFileURL(`${SERVER}/entry-server.mjs`).href)

async function render(path) {
  const out = new PassThrough()
  const html = text(out)
  await new Promise((resolve, reject) => {
    // Wait for the page's own code too, not just the frame around it.
    const { pipe } = renderToPipeableStream(pageAt(path), {
      onAllReady: () => { pipe(out); resolve() }, onError: reject,
    })
  })
  return { html: await html, ...serverPage }
}

const shell = readFileSync('dist/index.html', 'utf8')
const manifest = JSON.parse(readFileSync('dist/.vite/manifest.json', 'utf8'))

const escape = (s) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;')
/** Replace exactly one thing, or stop the build: a silent miss would ship a broken page. */
const swap = (html, find, put) => {
  if (html.split(find).length !== 2) throw new Error(`Expected one ${find} in index.html`)
  return html.replace(find, () => put)
}

/** Styles and scripts a page's own code needs, beyond what every page loads. */
function filesFor(source) {
  const css = new Set(), js = new Set()
  const visit = (key) => {
    const chunk = manifest[key]
    if (!chunk || chunk.isEntry || js.has(chunk.file)) return
    js.add(chunk.file)
    chunk.css?.forEach((f) => css.add(f))
    chunk.imports?.forEach(visit)
  }
  if (source) {
    if (!manifest[source]) throw new Error(`${source} is not in the build`)
    visit(source)
  }
  return [
    ...[...css].map((f) => `<link rel="stylesheet" crossorigin href="/${f}">`),
    ...[...js].map((f) => `<link rel="modulepreload" crossorigin href="/${f}">`),
  ].join('\n    ')
}

const TITLE = shell.match(/<title>.*?<\/title>/)[0]
const DESCRIPTION = shell.match(/<meta name="description".*?>/)[0]
const OG_TITLE = shell.match(/<meta property="og:title".*?>/)[0]
const OG_DESCRIPTION = shell.match(/<meta property="og:description".*?>/)[0]

for (const { path, source } of pages) {
  const page = await render(path)
  if (!page.html.includes('<h1')) throw new Error(`${path} was built without its content`)
  const [title, description] = [escape(page.title), escape(page.description)]
  let html = swap(shell, TITLE, `<title>${title}</title>`)
  html = swap(html, DESCRIPTION, `<meta name="description" content="${description}" />`)
  html = swap(html, OG_TITLE, `<meta property="og:title" content="${title}" />`)
  html = swap(html, OG_DESCRIPTION, `<meta property="og:description" content="${description}" />`)
  html = swap(html, '</head>', `  ${filesFor(source)}\n  </head>`)
  html = swap(html, '<div id="root"></div>', `<div id="root" data-page="${path}" data-built="${stamp}">${page.html}</div>`)
  const file = path === '/' ? 'dist/index.html' : `dist${path}.html`
  mkdirSync(dirname(file), { recursive: true })
  writeFileSync(file, html)
}
writeFileSync('dist/shell.html', shell)
rmSync('dist/.vite', { recursive: true })
console.log(`Built ${pages.length} pages ahead of time.`)
// Imported app code may hold timers open.
process.exit(0)

#!/usr/bin/env node
/**
 * Saves every product's drawing to `public/garments`, and where to measure it
 * to `src/data/garment-marks.json`. Runs as part of `npm run build`; run it
 * yourself (`npm run draw`) after changing a product or a drawing in dev.
 *
 * Fails when a product has no drawing, so none can go live without a picture.
 */
import { mkdirSync, writeFileSync } from 'node:fs'
import { build } from 'esbuild'

const { outputFiles } = await build({
  stdin: {
    contents: `export { catalog } from './src/data/catalog'
               export { drawGarment } from './scripts/garments/drawings'`,
    resolveDir: process.cwd(), loader: 'ts',
  },
  bundle: true, format: 'esm', write: false, alias: { '@': `${process.cwd()}/src` },
})
const { catalog, drawGarment } = await import(
  `data:text/javascript;base64,${Buffer.from(outputFiles[0].text).toString('base64')}`)

mkdirSync('public/garments', { recursive: true })
const marks = {}
for (const p of catalog) {
  const drawn = drawGarment(p.name, p.color)
  writeFileSync(`public/garments/${p.id}.svg`, drawn.svg)
  if (drawn.marks) marks[p.id] = drawn.marks
}
// One product per line keeps changes easy to review.
writeFileSync('src/data/garment-marks.json',
  `{\n${Object.entries(marks).map(([id, m]) => `  "${id}": ${JSON.stringify(m)}`).join(',\n')}\n}\n`)
console.log(`Drew ${catalog.length} garments.`)

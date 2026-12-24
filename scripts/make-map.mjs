// Draws src/lib/worldMap.ts from the public-domain Natural Earth map. Run with "npm run map" only if the map must change.
import { readFileSync, writeFileSync } from 'node:fs'
import { geoArea, geoNaturalEarth1, geoPath } from 'd3-geo'
import iso from 'i18n-iso-countries'
import { feature } from 'topojson-client'

const load = (name) => {
  const topo = JSON.parse(readFileSync(new URL(`../node_modules/world-atlas/${name}.json`, import.meta.url)))
  return feature(topo, topo.objects.countries).features
}
const codeOf = (f) => (f.properties.name === 'Kosovo' ? 'XK' : f.id ? iso.numericToAlpha2(f.id) : undefined)
const [coarse, fine] = [load('countries-110m'), load('countries-50m')].map((list) => list.filter((f) => codeOf(f) !== 'AQ'))

const WIDTH = 960
const projection = geoNaturalEarth1().fitWidth(WIDTH, { type: 'FeatureCollection', features: coarse })
const path = geoPath(projection).digits(1)
const height = Math.ceil(path.bounds({ type: 'FeatureCollection', features: coarse })[1][1])

const shapes = coarse.map((f) => [codeOf(f) ?? '', path(f)])
// Too small to see or click as a shape, so these also get a dot.
const dots = fine
  .filter((f) => codeOf(f) && geoArea(f) < 0.0003)
  .map((f) => [codeOf(f), ...projection([...geoPath().centroid(f)]).map((n) => Math.round(n * 10) / 10)])
  .filter(([, x, y]) => Number.isFinite(x) && y < height)

writeFileSync(
  new URL('../src/lib/worldMap.ts', import.meta.url),
  `// Made by scripts/make-map.mjs from Natural Earth (public domain). Do not edit by hand.
export const MAP_SIZE = { width: ${WIDTH}, height: ${height} }
/** Country code (empty when it has none) and outline. */
export const SHAPES: [string, string][] = ${JSON.stringify(shapes)}
/** Countries too small to see as a shape: code, x, y. */
export const DOTS: [string, number, number][] = ${JSON.stringify(dots)}
`,
)
console.log(shapes.length, 'shapes', dots.length, 'dots', height)

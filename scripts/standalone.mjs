/** Package the wallet as a single HTML file without a web server or remote assets. */
import { build } from 'vite'
import { readFile, writeFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { strToU8, zipSync } from 'fflate'

const root = new URL('../', import.meta.url)
const path = (name) => new URL(name, root)
const read = (name) => readFile(path(name), 'utf8')
const asset = async (name, mime) =>
  'data:' + mime + ';base64,' + (await readFile(path('public/' + name))).toString('base64')

const result = await build({
  root: fileURLToPath(root),
  configFile: false,
  publicDir: false,
  build: {
    write: false,
    assetsInlineLimit: 500000,
    cssCodeSplit: false,
    modulePreload: false,
    rolldownOptions: {
      input: fileURLToPath(path('src/main.tsx')),
      output: { codeSplitting: false },
    },
  },
})
const output = [result].flat().flatMap((bundle) => bundle.output)
const chunks = output.filter((f) => f.type === 'chunk')
const styles = output.filter((f) => f.fileName.endsWith('.css'))
if (chunks.length !== 1 || styles.length !== 1)
  throw Error('Expected one JS chunk and one stylesheet.')

const mark = await asset('mark.svg', 'image/svg+xml')
const script = chunks[0].code
  .replaceAll('/coin.webp', await asset('coin.webp', 'image/webp'))
  .replaceAll('/mark.svg', mark)
const css = styles[0].source
if (/<\/script/i.test(script) || /<\/style/i.test(css) || /url\(\//.test(css))
  throw Error('Check the scripts and fonts before embedding them in HTML.')

// Only the generated script and stylesheet are authorized to run inline.
const hash = (value) => "'sha256-" + createHash('sha256').update(value).digest('base64') + "'"
const policy = [
  "default-src 'none'",
  'script-src ' + hash(script) + " 'wasm-unsafe-eval'",
  'style-src ' + hash(css),
  'img-src data:',
  'font-src data:',
  'connect-src https://mempool.space/testnet4/api/',
  "base-uri 'none'",
  "form-action 'none'",
  "object-src 'none'",
].join('; ')

const { packages } = JSON.parse(await read('package-lock.json'))
const notices = []
for (const [dir, meta] of Object.entries(packages)) {
  if (!dir || meta.dev) continue
  const license = await read(dir + '/LICENSE')
  notices.push(dir.slice('node_modules/'.length) + ' ' + meta.version + '\n' + license)
}
const page = [
  '<!doctype html><html lang="en"><head><meta charset="utf-8">',
  '<meta http-equiv="Content-Security-Policy" content="' + policy + '">',
  '<meta name="viewport" content="width=device-width,initial-scale=1">',
  '<meta name="referrer" content="no-referrer">',
  '<title>Lattice — Bitcoin Testnet4</title>',
  '<link rel="icon" href="' + mark + '">',
  '<style>' + css + '</style></head><body><div id="root"></div>',
  '<script type="module">' + script + '</script>',
  '</body></html>',
].join('')
const archive = zipSync(
  {
    'Lattice-Testnet4.html': strToU8(page),
    'THIRD-PARTY-LICENSES.txt': strToU8(notices.join('\n\n')),
  },
  { level: 9, mtime: new Date(2020, 0, 1) },
)
await writeFile(path('docs/Lattice-Testnet4.zip'), archive)
console.log('Wrote docs/Lattice-Testnet4.zip')

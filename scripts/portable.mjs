import {checkPackedCode} from './embedded.mjs'
import {notices} from './notices.mjs'
import {plainBasisPlugin} from './plainBasis.mjs'
import {build} from 'vite'
import {mkdir, readFile, readdir, writeFile} from 'node:fs/promises'
import {extname, join, relative, sep} from 'node:path'
import {fileURLToPath} from 'node:url'

const root = fileURLToPath(new URL('../', import.meta.url))
const {output} = await build({
  root, configFile: false, base: '/', plugins: [plainBasisPlugin()],
  build: {
    write: false, copyPublicDir: false, modulePreload: false,
    cssCodeSplit: false, assetsInlineLimit: Number.MAX_SAFE_INTEGER,
    rollupOptions: {output: {inlineDynamicImports: true}}
  }
})
const js = output.find(asset => asset.type === 'chunk' && asset.isEntry)
const css = output.find(asset => asset.fileName.endsWith('.css'))
let html = output.find(asset => asset.fileName === 'index.html').source
if (!js || !css || js.imports.length || js.dynamicImports.length || output.length !== 3) {
  throw new Error('Expected only index.html, one stylesheet and one self-contained script.')
}

// Vite inlines imported assets but intentionally leaves public URLs unchanged.
// Match literal paths in markup, CSS and JS, including nested and encoded names.
const mime = {
  svg:'image/svg+xml', webp:'image/webp', ktx2:'image/ktx2', png:'image/png', jpg:'image/jpeg',
  hdr:'application/octet-stream',
  jpeg:'image/jpeg', avif:'image/avif', gif:'image/gif', ico:'image/x-icon',
  woff:'font/woff', woff2:'font/woff2', ttf:'font/ttf', otf:'font/otf',
  json:'application/json', mp3:'audio/mpeg', wav:'audio/wav', ogg:'audio/ogg', flac:'audio/flac', webm:'audio/webm',
  glb:'model/gltf-binary', gltf:'model/gltf+json'
}
const publicDir = join(root, 'public')
const paths = new Map()
for (const file of await readdir(publicDir, {recursive:true, withFileTypes:true})) {
  if (!file.isFile()) continue
  const path = join(file.parentPath, file.name)
  const name = relative(publicDir,path).split(sep).join('/')
  paths.set(name,path)
  paths.set(name.split('/').map(encodeURIComponent).join('/'),path)
}
const escape = text => text.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')
const names = [...paths.keys()].map(escape).join('|')
const reference = new RegExp('(^|[\\s(=\x22\x27\x60])(?:\\.?/)?('+names+')(?:\\?[^\\s)\x22\x27\x60#]*)?(?=[\\s)\x22\x27\x60#]|$)','g')
const embedded = new Map()
async function collect(text) {
  if (!paths.size) return text
  for (const [, ,name] of text.matchAll(reference)) {
    const path = paths.get(name)
    if (embedded.has(path)) continue
    const type = mime[extname(path).slice(1).toLowerCase()] ?? 'application/octet-stream'
    embedded.set(path,'data:'+type+';base64,'+await readFile(path,'base64'))
  }
}

async function inline(text) {
  await collect(text)
  return text.replace(reference,(_,prefix,name) => prefix+embedded.get(paths.get(name)))
}

// Avoid a second copy of the large cover image in its preload hint.
html = await inline(html.replace(/<link\b[^>]*rel="preload"[^>]*>/gi,''))
// Treat assets as inert HTML data blocks. The JS parser gets the code and
// short indices, not a 100+ MB module full of long strings. The first read
// unlinks a block; repeated references share its one original data string.
await collect(js.code)
const blocks = new Map()
const literal = new RegExp('(["\\x27\x60])(?:\\.?/)?('+names+')(?:\\?[^\\s)\\x22\\x27\x60#]*)?\\1','g')
const program = js.code.replace(literal,(_,quote,name)=>{
  const path=paths.get(name)
  if(!embedded.has(path))throw Error('Missing asset '+name)
  if(!blocks.has(path))blocks.set(path,blocks.size)
  return '__rallyAsset('+blocks.get(path)+')'
})
if (reference.test(program)) throw Error('A public URL in the game code is not an embedded literal')
checkPackedCode(program,paths.keys())
const data = Array.from(blocks,([path,i])=>
  '<script type="application/x-rally-asset" id="rally-'+i+'">'+embedded.get(path)+'</script>').join('\n')
const runtime = `const __rallyFiles=[];
function __rallyAsset(i) {
  if (__rallyFiles[i]) return __rallyFiles[i];
  const node=document.getElementById("rally-"+i);
  if (!node) throw Error("Missing game file " + i);
  __rallyFiles[i]=node.textContent;
  node.remove();
  return __rallyFiles[i];
}\n`
const code = runtime + program.replace(/<\/script/gi,'<\\/script')
console.log('Packed',blocks.size,'assets outside the',Buffer.byteLength(code),'byte game module')
const style = (await inline(css.source)).replace(/<\/style/gi,'<\\/style')
html = html.replace(/<script\b[^>]*src="[^"]+"[^>]*><\/script>/i,'')
  .replace(/<link\b[^>]*rel="stylesheet"[^>]*>/i,'')
if (/\b(?:src|href)=["'](?!data:|#)/i.test(html) || /url\((?!["']?(?:data:|#))/i.test(style)) {
  throw new Error('Portable HTML or CSS still references a separate file.')
}
const policy = "default-src 'none'; script-src 'unsafe-inline' 'wasm-unsafe-eval' data:; style-src 'unsafe-inline'; img-src data: blob:; font-src data:; media-src data: blob:; connect-src data: blob:"
html = html.replace('<head>', '<head>\n  <meta http-equiv="Content-Security-Policy" content="'+policy+'">')
  .replace('</head>', () => '<style>'+style+'</style>\n</head>')
  .replace('</body>', () => data+'\n<script type="module">'+code+'</script>\n</body>')

for (const [name, path] of paths) {
  if (!name.endsWith('/credits.txt')) continue
  const credits = await readFile(path, 'utf8')
  html += '\n<!-- '+name+'\n'+credits.replaceAll('--','—')+'\n-->\n'
}
html += '\n<!-- LICENSES\n'+(await notices()).replaceAll('--','—')+'\n-->\n'
const target = join(root,'release','1300Rally.html')
await mkdir(join(root,'release'),{recursive:true})
await writeFile(target,html)
// Older bookmarks and existing file:// saves use this second address.
await writeFile(join(root,'release','Dacia Rally.html'),html)
console.log('Portable game:',target, '·', (Buffer.byteLength(html)/1e6).toFixed(2), 'MB')

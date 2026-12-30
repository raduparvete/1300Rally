import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile,readdir} from 'node:fs/promises'
import {createRequire} from 'node:module'
import {fileURLToPath} from 'node:url'
import {CompressedTexture,RGBAFormat,RGBA_ASTC_4x4_Format,RGBA_BPTC_Format,RGB_ETC2_Format,RGBA_ETC2_EAC_Format,
  RGB_S3TC_DXT1_Format,RGBA_S3TC_DXT5_Format} from 'three'
import {blockFor,fitSurfaces,isScan,scanMap,stackLayers,unpack} from '../src/surfaceFiles.js'
import {recipe} from '../tools/surfacePacks.mjs'
import {plainBasis} from '../scripts/plainBasis.mjs'

const root=new URL('../',import.meta.url),libs=new URL('node_modules/three/examples/jsm/libs/basis/',root)
// The transcoder as both builds pack it, without code compiled from text.
async function transcoder(){
  const module={exports:{}}
  new Function('module','exports','require','__dirname','__filename',plainBasis(await readFile(new URL('basis_transcoder.js',libs),'utf8')))(
    module,module.exports,createRequire(import.meta.url),fileURLToPath(libs),fileURLToPath(new URL('basis_transcoder.js',libs)))
  const basis=await module.exports({wasmBinary:await readFile(new URL('basis_transcoder.wasm',libs))})
  basis.initializeBasis()
  return basis
}
const chip=(...names)=>fitSurfaces({extensions:{has:n=>names.includes(n)}})
const list=async folder=>(await readdir(new URL(folder,root),{recursive:true}))

test('every surface the game names is there, with its picture in the masters',async()=>{
  const files=new Set((await list('public/')).filter(f=>f.endsWith('.ktx2')))
  const masters=(await list('masters/surfaces/')).filter(f=>f.endsWith('.webp')).map(f=>f.replace('.webp','.ktx2'))
  assert.deepEqual([...files].sort(),masters.sort())
  const named=new Set()
  for(const f of await list('src/'))if(f.endsWith('.js'))
    for(const [,url] of (await readFile(new URL('src/'+f,root),'utf8')).matchAll(/'\/([\w/-]+\.ktx2)'/g))named.add(url)
  assert.deepEqual([...named].sort(),[...files].sort())
})

test('surfaces unpack with every smaller copy, for each kind of graphics chip',async()=>{
  const basis=await transcoder()
  const files={road:'road/asphalt_02_nor_gl',wall:'ground/old_stone_wall_diff',trees:'ground/verge'}
  const read=async f=>unpack(basis,await readFile(new URL('public/'+f+'.ktx2',root)))
  for(const [names,road,wall] of [
    [['WEBGL_compressed_texture_astc','WEBGL_compressed_texture_etc'],RGBA_ASTC_4x4_Format,RGB_ETC2_Format],
    [['EXT_texture_compression_bptc'],RGBA_BPTC_Format,RGBA_BPTC_Format],[[],RGBAFormat,RGBAFormat]]){
    chip(...names)
    for(const [file,format] of [[files.road,road],[files.wall,wall]]){
      const {width,height,mipmaps,format:got}=await read(file)
      assert.equal(got,format)
      assert.deepEqual([width,height,mipmaps.length,mipmaps.at(-1).width],[1024,1024,11,1])
      assert.equal(mipmaps[0].data.length,1024*1024*(format===RGBAFormat?4:format===RGB_ETC2_Format?.5:1))
    }
  }
  chip()
  const {mipmaps:[{data}]}=await read(files.trees)
  let clear=0
  for(let i=3;i<data.length;i+=4)clear+=data[i]<8
  assert.ok(clear>data.length/4*.3,'the gaps between the blades stay open')
})

test('unpacking with plain wrappers gives the same bytes',async()=>{
  const load=async change=>{
    const module={exports:{}},text=change(await readFile(new URL('basis_transcoder.js',libs),'utf8'))
    new Function('module','exports','require','__dirname','__filename',text)(module,module.exports,createRequire(import.meta.url),fileURLToPath(libs),'')
    const basis=await module.exports({wasmBinary:await readFile(new URL('basis_transcoder.wasm',libs))})
    basis.initializeBasis()
    return basis
  }
  const [old,plain]=await Promise.all([load(t=>t),load(plainBasis)])
  chip('WEBGL_compressed_texture_astc','WEBGL_compressed_texture_etc')
  for(const name of ['road/snow_02_relief','ground/canopy','people/'+(await list('public/people/')).find(f=>f.endsWith('.ktx2')).replace('.ktx2','')]){
    const bytes=await readFile(new URL('public/'+name+'.ktx2',root))
    assert.deepEqual(await unpack(plain,bytes),await unpack(old,bytes),name)
  }
  assert.throws(()=>new plain.KTX2File(),/invalid number of parameters/)
})

test('each chip gets the best blocks it can read',()=>{
  chip('WEBGL_compressed_texture_etc')
  assert.equal(blockFor(true,false).format,RGBA_ETC2_EAC_Format)
  assert.equal(blockFor(false,true).format,RGBA_ETC2_EAC_Format)
  chip('WEBGL_compressed_texture_s3tc','WEBGL_compressed_texture_s3tc_srgb')
  assert.equal(blockFor(false,false).format,RGB_S3TC_DXT1_Format)
  assert.equal(blockFor(true,false).format,RGBA_S3TC_DXT5_Format)
  chip('WEBGL_compressed_texture_s3tc')
  assert.equal(blockFor(false,false).format,RGBAFormat)
  chip()
})

test('layers of a stack keep their order and must match',()=>{
  const layer=(n,format=1)=>({format,width:4,height:4,mipmaps:[{data:new Uint8Array(4).fill(n),width:4,height:4},{data:new Uint8Array(2).fill(n),width:2,height:2}]})
  const {depth,mipmaps}=stackLayers([layer(1),layer(2),layer(3)])
  assert.equal(depth,3)
  assert.deepEqual(mipmaps.map(m=>[...m.data]),[[1,1,1,1,2,2,2,2,3,3,3,3],[1,1,2,2,3,3]])
  assert.throws(()=>stackLayers([layer(1),layer(2,5)]),/differ/)
})

test('layers of one stack are stored alike, and only scans with their own meshes stand upright',async()=>{
  const kinds=paths=>new Set(paths.map(p=>recipe(p).uastc)).size
  for(const f of ['src/world/winter/snowLook.js','src/world/sighisoara/masonry.js']){
    const text=await readFile(new URL(f,root),'utf8')
    for(const [,set] of text.matchAll(/const (?:colour|relief)=\[([^\]]+)\]/g))
      assert.equal(kinds([...set.matchAll(/'\/([\w/-]+)\.ktx2'/g)].map(m=>m[1]+'.webp')),1,f)
  }
  const upright=(await list('masters/surfaces/')).filter(f=>f.endsWith('.webp')&&recipe(f).upright)
  assert.equal(upright.length,15)
})

test('surfaces are known by their name online and by their type offline',async()=>{
  assert.ok(isScan('/ground/verge.ktx2'))
  assert.ok(!isScan('/env/ridges.webp')&&!isScan('data:image/webp;base64,AAAA'))
  const pack=await readFile(new URL('scripts/portable.mjs',root),'utf8')
  const type=pack.match(/ktx2:'([^']+)'/)[1]
  assert.ok(isScan('data:'+type+';base64,AAAA'))
})

test('without a page a surface is an empty texture',()=>{
  const map=scanMap('/ground/verge.ktx2')
  assert.ok(map instanceof CompressedTexture)
  assert.equal(map.version,0)
})

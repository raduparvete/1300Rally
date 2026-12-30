import {assetBytes} from './assetBytes.js'
import * as T from 'three'
import {Pace} from './steps.js'

// The scanned surfaces are KTX2 files. They stay compressed on the graphics
// chip, where they take a quarter to an eighth of the space of an open
// picture. Every chip reads its own block format, so the file is rewritten
// for the one at hand while the stage loads. tools/surfacePacks.mjs makes
// the files from the pictures in masters/surfaces.
const plain={code:13,format:T.RGBAFormat}
const blocks={
  astc:{needs:['WEBGL_compressed_texture_astc'],code:10,format:T.RGBA_ASTC_4x4_Format},
  bptc:{needs:['EXT_texture_compression_bptc'],code:7,format:T.RGBA_BPTC_Format},
  etc:{needs:['WEBGL_compressed_texture_etc'],code:0,format:T.RGB_ETC2_Format},
  etcAlpha:{needs:['WEBGL_compressed_texture_etc'],code:1,format:T.RGBA_ETC2_EAC_Format},
  dxt:{needs:['WEBGL_compressed_texture_s3tc','WEBGL_compressed_texture_s3tc_srgb'],code:2,format:T.RGB_S3TC_DXT1_Format},
  dxtAlpha:{needs:['WEBGL_compressed_texture_s3tc','WEBGL_compressed_texture_s3tc_srgb'],code:3,format:T.RGBA_S3TC_DXT5_Format}
}
// Best first, for the fine and the small kind of file.
const order={
  fine:['astc','bptc','etcAlpha','dxtAlpha'],
  small:['etc','bptc','dxt'],
  smallAlpha:['etcAlpha','bptc','dxtAlpha']
}
let known=new Set()

// Tell which block formats the graphics chip reads. Without this call, or
// on a chip that knows none of them, surfaces are unpacked in full.
export function fitSurfaces(renderer){
  known=new Set(Object.keys(blocks).filter(k=>blocks[k].needs.every(n=>renderer.extensions.has(n))))
}
export function blockFor(fine,alpha){
  const key=order[fine?'fine':alpha?'smallAlpha':'small'].find(k=>known.has(k))
  return blocks[key]??plain
}

let tools
function transcoder(){
  return tools??=(async()=>{
    const [{default:start},{default:url}]=await Promise.all([
      import('three/examples/jsm/libs/basis/basis_transcoder.js'),
      import('three/examples/jsm/libs/basis/basis_transcoder.wasm?url')])
    const basis=await start({wasmBinary:await assetBytes(url,'The surface reader is missing')})
    basis.initializeBasis()
    return basis
  })().catch(error=>{tools=null;throw error})
}

export async function unpack(basis,bytes,pace=new Pace()){
  const file=new basis.KTX2File(new Uint8Array(bytes))
  try{
    if(!file.isValid()||!file.startTranscoding())throw Error('Malformed surface file')
    const {code,format}=blockFor(file.isUASTC(),file.getHasAlpha()),mipmaps=[]
    for(let level=0;level<file.getLevels();level++){
      if(pace.due)await pace.rest()
      const {origWidth:width,origHeight:height}=file.getImageLevelInfo(level,0,0)
      const data=new Uint8Array(file.getImageTranscodedSizeInBytes(level,0,0,code))
      if(!file.transcodeImage(data,level,0,0,code,0,-1,-1))throw Error('Malformed surface file')
      mipmaps.push({data,width,height})
    }
    return {format,mipmaps,width:file.getWidth(),height:file.getHeight()}
  }finally{
    file.close()
    file.delete()
  }
}

// Files arrive side by side and are unpacked one after another, with pauses
// that let the page and the builders of the stage carry on.
const pace=new Pace()
let line=Promise.resolve()
async function read(url){
  const [basis,bytes]=await Promise.all([transcoder(),assetBytes(url,'A surface texture is missing')])
  return line=line.catch(()=>{}).then(()=>unpack(basis,bytes,pace))
}

const page=()=>!!globalThis.document?.createElementNS

function fill(tex,{format,mipmaps,width,height,depth}){
  tex.image=depth?{width,height,depth}:{width,height}
  tex.mipmaps=mipmaps
  tex.format=format
  tex.needsUpdate=true
  return tex
}
function repeating(tex,anisotropy){
  tex.wrapS=tex.wrapT=T.RepeatWrapping
  tex.anisotropy=anisotropy
  return tex
}
// The loading manager of a stage waits for its surfaces like any picture.
function watched(manager,url,work){
  manager?.itemStart(url)
  return work.then(result=>{
    manager?.itemEnd(url)
    return result
  },error=>{
    console.error(error)
    manager?.itemError(url)
    manager?.itemEnd(url)
    throw error
  })
}

// The offline game holds its files as data URLs, which name only the type.
export const isScan=url=>url.endsWith('.ktx2')||url.startsWith('data:image/ktx2;')

export function scanMap(url,manager){
  const tex=repeating(new T.CompressedTexture([],1,1),4)
  if(page())watched(manager,url,read(url).then(data=>fill(tex,data))).catch(()=>{})
  return tex
}
export async function loadScan(url){
  return fill(repeating(new T.CompressedTexture([],1,1),4),await read(url))
}

// Several scans of one size in a single array texture. The layers keep
// their own coordinates and mips but share one texture unit, which leaves
// room for shadows, reflections and tyre tracks on 16-sampler hardware.
export function stackLayers(layers){
  const [{format,width,height,mipmaps}]=layers
  if(layers.some(l=>l.format!==format||l.width!==width||l.height!==height||l.mipmaps.length!==mipmaps.length))
    throw Error('The layers of a surface stack differ')
  return {format,width,height,depth:layers.length,mipmaps:mipmaps.map(({data,width,height},level)=>{
    const all=new Uint8Array(data.length*layers.length)
    layers.forEach((l,i)=>all.set(l.mipmaps[level].data,data.length*i))
    return {data:all,width,height}
  })}
}
export function scanStack(urls,manager,color=false){
  const tex=repeating(new T.CompressedArrayTexture([],1,1,urls.length),color?8:4)
  if(color)tex.colorSpace=T.SRGBColorSpace
  if(page())watched(manager,urls[0]+' and others',Promise.all(urls.map(read)).then(all=>fill(tex,stackLayers(all)))).catch(()=>{})
  return tex
}

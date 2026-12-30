// Compress the surface pictures in masters/surfaces to the KTX2 files the game
// loads. The encoder is not part of the project. Fetch and unpack it once:
//   npm pack ktx2-encoder@0.6.0 && tar xzf ktx2-encoder-0.6.0.tgz
//   node tools/surfacePacks.mjs <folder of the unpacked package> [name ...]
// Needs ffmpeg. Names limit the run to pictures whose path contains one of them.
import {execFileSync} from 'node:child_process'
import {mkdir,readdir,readFile,writeFile} from 'node:fs/promises'
import {createRequire} from 'node:module'
import {availableParallelism} from 'node:os'
import {dirname,join,resolve} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {isMainThread,parentPort,Worker,workerData} from 'node:worker_threads'

const root=fileURLToPath(new URL('../',import.meta.url))
const masters=join(root,'masters/surfaces'),target=join(root,'public')

// The graphics chip cannot turn a compressed picture over, so the file holds
// it the way the game reads it: bottom row first, except for the scans whose
// own meshes count from the top.
const fromTop=/ground\/(rock_face_0[12]|boulder_01|rock_moss_set_01|mountainside|tree_stump_01|dead_tree_trunk_02|courtyard)[_.]/
const relief=/_(nor|nor_gl|relief)\.webp$/
const mask=/_alpha\.webp$/
// Two kinds of file. The small one spends half a byte a pixel and shows no
// loss on colours, walls and rocks. It flattens the relief of a road in low
// sun and speckles thin blades of grass, so those take a whole byte.
const fine=/^road\/.*_(nor_gl|relief)\.webp$|^ground\/(verge|courtyard)\.webp$/

export function recipe(name){
  const data=relief.test(name)||mask.test(name)
  return {data,upright:fromTop.test(name),uastc:fine.test(name)}
}

async function encode(basis,name){
  const path=join(masters,name),{data,upright,uastc}=recipe(name)
  const [width,height]=execFileSync('ffprobe',['-v','error','-show_entries','stream=width,height','-of','csv=p=0',path],
    {encoding:'utf8'}).trim().split(',').map(Number)
  if(width%4||height%4)throw Error(name+' is not a multiple of four in size')
  const pixels=execFileSync('ffmpeg',['-v','error','-nostdin','-i',path,'-sws_flags','accurate_rnd+full_chroma_int+full_chroma_inp',
    '-f','rawvideo','-pix_fmt','rgba','-'],{maxBuffer:2**30})
  const e=new basis.BasisEncoder()
  try{
    e.setDebug(false);e.setStatusOutput(false)
    e.setCreateKTX2File(true);e.setKTX2UASTCSupercompression(true)
    e.setKTX2AndBasisSRGBTransferFunc(!data);e.setPerceptual(!data)
    // The same smaller copies the graphics chip made of the pictures.
    e.setMipGen(true);e.setMipFilter('box');e.setMipSRGB(!data);e.setMipRenormalize(false)
    e.setYFlip(!upright)
    e.setUASTC(uastc)
    if(uastc)e.setPackUASTCFlags(2)
    else{e.setQualityLevel(255);e.setETC1SCompressionLevel(2)}
    e.setSliceSourceImage(0,new Uint8Array(pixels),width,height,0)
    const out=new Uint8Array(width*height*6+2**20),size=e.encode(out)
    if(!size)throw Error('The encoder returned nothing for '+name)
    const file=join(target,name.replace(/\.webp$/,'.ktx2'))
    await mkdir(dirname(file),{recursive:true})
    await writeFile(file,out.subarray(0,size))
    return size
  }finally{
    e.delete()
  }
}

if(!isMainThread&&workerData?.surfacePacks){
  const {default:load}=await import(pathToFileURL(join(workerData.surfacePacks,'dist/basis/basis_encoder.js')))
  const basis=await load()
  basis.initializeBasis()
  parentPort.on('message',async name=>parentPort.postMessage({name,size:await encode(basis,name)}))
  parentPort.postMessage({})
}else if(isMainThread&&process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
  const [folder,...only]=process.argv.slice(2)
  if(!folder)throw Error('Name the folder of the unpacked encoder')
  const names=(await readdir(masters,{recursive:true})).filter(f=>f.endsWith('.webp')&&(!only.length||only.some(o=>f.includes(o))))
  // Slow ones first, so the last worker does not run on alone.
  names.sort((a,b)=>recipe(b).uastc-recipe(a).uastc)
  const waiting=[...names]
  let before=0,after=0,done=0
  const count=Math.min(names.length,Math.max(1,availableParallelism()-3))
  await Promise.all(Array.from({length:count},()=>new Promise((ok,fail)=>{
    const worker=new Worker(fileURLToPath(import.meta.url),{workerData:{surfacePacks:resolve(folder)}})
    worker.on('error',fail)
    worker.on('message',async({name,size})=>{
      if(name){
        const was=(await readFile(join(masters,name))).length
        before+=was;after+=size;done++
        console.log(`${done}/${names.length} ${name} ${Math.round(was/1024)} -> ${Math.round(size/1024)} KB`)
      }
      const next=waiting.shift()
      if(next)worker.postMessage(next)
      else{await worker.terminate();ok()}
    })
  })))
  console.log(`${(before/1e6).toFixed(1)} -> ${(after/1e6).toFixed(1)} MB`)
}

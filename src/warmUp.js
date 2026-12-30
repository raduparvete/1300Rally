import * as T from 'three'
import {Pace} from './steps.js'

// The first picture of a stage used to hand every shader, texture and mesh to
// the graphics chip at once and hold up the page for a second or more. While
// the loading screen is still up, the same things now go over a few at a time.
const drawable=o=>o.isMesh||o.isPoints||o.isLine||o.isSprite
const sent=new WeakMap()
const patience=8000

// Three compiles by walking down from an object. Hand it a list instead.
const listed=list=>({traverse(visit){list.forEach(visit)},traverseVisible(){}})
const materials=o=>[o.material].flat().filter(Boolean)

// Each view is a scene, its camera and the size of its shadow-free target.
// `linear` tells whether the picture goes to a buffer before the screen: the
// colour conversion is part of each shader.
export async function warmUp(renderer,views,linear,samples=0){
  const fresh=[]
  for(const {scene,camera} of views){
    if(!sent.has(scene))sent.set(scene,new WeakSet())
    const seen=sent.get(scene),list=[]
    scene.traverse(o=>{if(drawable(o)&&o.material&&!seen.has(o)){seen.add(o);list.push(o)}})
    if(list.length)fresh.push({scene,camera,list})
  }
  if(!fresh.length)return
  const pace=new Pace(),properties=renderer.properties
  const target=linear?new T.WebGLRenderTarget(16,9,{samples,type:T.HalfFloatType,
    depthTexture:new T.DepthTexture(16,9,T.UnsignedIntType)}):null
  try{
    // The driver compiles the shaders side by side. Only asking for one that
    // is not ready would make the page wait.
    const started=new Set()
    for(const {scene,camera,list} of fresh)for(const part of parts(kinds(list),6)){
      renderer.setRenderTarget(target)
      for(const m of renderer.compile(listed(part),camera,scene))started.add(m)
      renderer.setRenderTarget(null)
      if(pace.due)await pace.rest()
    }
    await compiled(renderer,started)
    await upload(renderer,texturesOf(fresh,properties))
    pace.start=performance.now()
    // Draw a handful of objects into a few pixels. That sends their meshes,
    // the shaders of their shadows and the state of each draw call.
    for(const {scene,camera,list} of fresh){
      const masks=new Map(),seen=sent.get(scene)
      // Some objects cost a hundred times more than others. Start small.
      for(let from=0,n=2;from<list.length;){
        // The player can leave for the garage or a stage in any pause and take
        // the car along. Look again what is here after each of them, and put
        // everything back before the next.
        const size=renderer.getViewport(new T.Vector4())
        masks.clear()
        scene.traverse(o=>{if(drawable(o)){masks.set(o,o.layers.mask);o.layers.mask=0}})
        try{
          do{
            const part=[],began=performance.now()
            for(const o of list.slice(from,from+=n))
              if(masks.has(o))part.push([o,o.frustumCulled])
              else seen.delete(o)
            if(!part.length)continue
            for(const [o] of part){o.layers.enable(0);o.frustumCulled=false}
            try{
              renderer.setRenderTarget(target)
              if(!target)renderer.setViewport(0,0,16,9)
              renderer.render(scene,camera)
            }finally{
              for(const [o,culled] of part){o.layers.mask=0;o.frustumCulled=culled}
            }
            n=Math.max(1,Math.min(24,performance.now()-began<4?n*2:n>>1))
          }while(from<list.length&&!pace.due)
        }finally{
          for(const [o,mask] of masks)o.layers.mask=mask
          renderer.setRenderTarget(null)
          renderer.setViewport(size)
        }
        if(pace.due)await pace.rest()
      }
    }
  }finally{
    renderer.setRenderTarget(null)
    if(!target)renderer.clear()
    target?.depthTexture.dispose()
    target?.dispose()
  }
}

// Wait for the driver to finish these shaders. A material that is thrown away
// in the meantime never reports back.
export async function compiled(renderer,started){
  const limit=performance.now()+patience
  while(performance.now()<limit){
    for(const m of started){
      const program=renderer.properties.get(m).currentProgram
      if(!program||program.isReady())started.delete(m)
    }
    if(!started.size)return
    await new Promise(resolve=>setTimeout(resolve,10))
  }
}
export async function upload(renderer,maps){
  const pace=new Pace()
  for(const map of maps){
    renderer.initTexture(map)
    if(pace.due)await pace.rest()
  }
}
function* parts(list,n){
  for(let i=0;i<list.length;i+=n)yield list.slice(i,i+n)
}
// Objects that share a material and a build share the shader as well.
function kinds(list){
  const known=new Set()
  return list.filter(o=>{
    const g=o.geometry?.attributes??{},build=[o.type,!!o.isInstancedMesh,!!o.instanceColor,!!o.isSkinnedMesh,
      !!g.color,g.color?.itemSize,!!g.tangent,!!g.normal,!!g.uv1,o.receiveShadow]
    const key=materials(o).map(m=>m.uuid).join()+build.join()
    return !known.has(key)&&known.add(key)
  })
}
function texturesOf(views,properties){
  const maps=new Set()
  const add=map=>{
    if(!map?.isTexture||map.isRenderTargetTexture||!map.version)return
    const {image}=map
    if(image&&image.complete!==false)maps.add(map)
  }
  for(const {list} of views)for(const o of list)for(const m of materials(o)){
    for(const v of Object.values(m))add(v)
    for(const set of [m.uniforms,properties.get(m).uniforms])
      for(const u of Object.values(set??{}))[u?.value].flat().forEach(add)
  }
  return maps
}

import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile,readdir} from 'node:fs/promises'
import {BasicShadowMap,ShaderChunk,ShaderLib} from 'three'
import {shadowKind} from '../src/world/shadow.js'

// The game's surfaces hook into the shaders of three.js by their text. A new
// version can move that text, and a hook that finds nothing says nothing.
const sources=Object.values(ShaderLib).flatMap(s=>[s.vertexShader,s.fragmentShader])

test('every hook in the shaders still finds its place',async()=>{
  const root=new URL('../src/',import.meta.url),missing=[]
  for(const file of await readdir(root,{recursive:true})){
    if(!file.endsWith('.js'))continue
    const text=await readFile(new URL(file,root),'utf8')
    for(const [,hook] of text.matchAll(/\.replace\('(#include <\w+>)'/g))
      if(!sources.some(s=>s.includes(hook)))missing.push(file+' '+hook)
  }
  assert.deepEqual(missing,[])
})

test('the shadow filters read plain depths and soften every other shadow',()=>{
  assert.equal(shadowKind,BasicShadowMap)
  const chunk=ShaderChunk.shadowmap_pars_fragment
  assert.equal(chunk.split('shadow = evenShadow(').length,2)
  assert.doesNotMatch(chunk,/float depth = texture2D\( shadowMap, shadowCoord\.xy \)/)
})

test('the panorama lights polished surfaces, not leaves and grass',()=>{
  const chunk=ShaderChunk.lights_fragment_maps
  assert.match(chunk,/getIBLIrradiance/)
  assert.doesNotMatch(chunk,/defined\( LAMBERT \)/)
})

// The ground and the road read the wide shadow map. A chip refuses to draw
// them while that map is still an empty picture, and says so only in its log.
test('the wide shadow map is there before the first surfaces are drawn',async()=>{
  const text=await readFile(new URL('../src/render.js',import.meta.url),'utf8')
  const warm=text.slice(text.indexOf('  async warm('),text.indexOf('  draw(vehicle,'))
  const map=warm.indexOf('this.world.updateSun?.('),first=warm.indexOf('await warmUp(')
  assert.ok(map>0&&map<first)
})

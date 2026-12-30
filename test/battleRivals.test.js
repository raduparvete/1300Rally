import test from 'node:test'
import assert from 'node:assert/strict'
import {Box3,BufferGeometry,Frustum,Matrix4,Mesh,OrthographicCamera,ShaderLib,Vector2,Vector3} from 'three'
import {battleCars} from '../src/battle/cars.js'
import {battleTracks} from '../src/battle/tracks.js'
import {parts} from '../src/battle/breakage.js'
import {strike} from '../src/damage.js'
import {Vehicle} from '../src/physics.js'
import {waterLayer} from '../src/world/wetMirror.js'
import {compactPasses} from '../src/compactPasses.js'

// Only the canvas ink is stubbed. Build the production body, both ranges of
// its index buffer, the actual materials and all detachable assemblies.
async function rival(car){
  const noop=()=>{}
  const paint=new Proxy({measureText:text=>({width:8*text.length}),
    createLinearGradient:()=>({addColorStop:noop}),createRadialGradient:()=>({addColorStop:noop})
  },{get:(obj,key)=>obj[key]??noop})
  const previous=globalThis.document
  try{
    globalThis.document={createElement:()=>({getContext:()=>paint})}
    return await car.rival()
  }finally{
    if(previous)globalThis.document=previous
    else delete globalThis.document
  }
}

function shader(material){
  const source=material.isMeshDepthMaterial?ShaderLib.depth:ShaderLib.standard
  const data={vertexShader:source.vertexShader,fragmentShader:source.fragmentShader,uniforms:{}}
  material.onBeforeCompile(data)
  return data
}

// Geometry.boundingBox sees all vertices, including unused ones. Measure
// the actual selected triangles so a missing mirror or brace can't hide.
function drawnBounds(mesh,distant=false){
  const {drawRange,index,attributes}=mesh.geometry
  const box=new Box3(),point=new Vector3()
  for(let i=drawRange.start;i<drawRange.start+drawRange.count;i++){
    const vertex=index.array[i]
    if(distant&&attributes.finish)assert.equal(attributes.finish.getW(vertex),0)
    box.expandByPoint(point.fromBufferAttribute(attributes.position,vertex))
  }
  return box
}

// Exercise the exact argument order in WebGLRenderer and WebGLShadowMap.
// Count the index range the renderer sees between callbacks.
function passCost(mesh,name){
  const shadow=name==='Shadow',pass=shadow?'Shadow':'Render'
  const g=mesh.geometry,range=g.drawRange,{start,count}=range
  const camera={name:shadow?'Chase':name}
  const args=shadow?[{},mesh,camera,{},g,mesh.customDepthMaterial,null]:[{},null,camera,g,mesh.material,null]
  mesh['onBefore'+pass](...args)
  const cost=g.drawRange.count
  assert.ok(g.drawRange.start+cost<=g.index.count)
  mesh['onAfter'+pass](...args)
  assert.equal(g.drawRange,range)
  assert.equal(g.drawRange.start,start)
  assert.equal(g.drawRange.count,count)
  return cost
}

test('all rival assemblies retain their silhouette, panes and shadow casters across both LOD thresholds',async()=>{
  for(const car of battleCars){
    const model=await rival(car)
    const near=new Map(),panes=new Set()
    model.root.traverseVisible(mesh=>{
      if(!mesh.geometry)return
      near.set(mesh,drawnBounds(mesh))
      const {paneSlot}=mesh.geometry.attributes
      if(paneSlot)for(const slot of paneSlot.array)panes.add(slot)
    })
    const expected=car.livery.estate?[0,1,2,3,4,5,6,7]:car.livery.family==='pickup'?[0,1,3,5]:[0,1,2,3,4,5]
    assert.deepEqual([...panes].sort(),expected,car.name)
    const centre=new Vector2(.481,.506)
    model.setFinish(null,.6,.35,true,.2,centre)
    const shell=model.root.getObjectByName('Rival coachwork skin')
    const colour=shader(shell.material),depth=shader(shell.customDepthMaterial)
    assert.deepEqual(colour.uniforms.shadowCentre.value,centre)
    assert.ok(colour.fragmentShader.includes('nearShade('))
    assert.equal(colour.uniforms.battleRoad,depth.uniforms.battleRoad)
    for(const pass of [colour,depth])assert.ok(pass.fragmentShader.includes('battleRoad.w*detailOnly'))
    let reflection=0,main=0,sun=0,casters=0
    for(const mesh of near.keys()){
      const {near:count,distant}=mesh.geometry.userData
      reflection+=passCost(mesh,'Water reflection')
      assert.equal(passCost(mesh,'Side mirror'),count)
      if(mesh.castShadow){
        sun+=passCost(mesh,'Shadow')
        casters+=count
        assert.equal(passCost(mesh,'Shadow'),distant)
      }
      assert.equal(passCost(mesh,'Chase'),count)
      main+=count
    }
    assert.ok(reflection<.35*main,car.name+' reflection')
    assert.ok(sun<.35*casters,car.name+' sun')
    for(const [distance,far] of [[37,false],[48,false],[53,false],[56,true],[52,true],[47,false]]){
      model.update({exitFade:.63},false,distance)
      const weather=colour.uniforms.battleRoad.value
      assert.equal(weather.z,.63)
      assert.equal(weather.w===1,distance>=49)
      assert.equal(shell.geometry.drawRange.start!==0,far)
      for(const mesh of near.keys())if(!mesh.material.transparent){
        assert.ok(mesh.castShadow&&mesh.receiveShadow,mesh.name)
        assert.equal(mesh.customDepthMaterial,shell.customDepthMaterial)
      }
    }
    model.update({},false,80)
    for(const [mesh,close] of near){
      const far=drawnBounds(mesh,true)
      const cost=passCost(mesh,'Water reflection')
      assert.equal(passCost(mesh,'Chase'),cost)
      if(mesh.castShadow)assert.equal(passCost(mesh,'Shadow'),cost)
      for(const end of ['min','max'])
        assert.ok(close[end].distanceTo(far[end])<.04,car.name+' '+mesh.name)
    }
    model.dispose()
  }
})

test('compact passes chain existing hooks and leave custom ranges and alternate geometry alone',()=>{
  const g=new BufferGeometry()
  g.userData={near:60,distant:15}
  g.setIndex(Array.from({length:75},(_,i)=>i))
  g.setDrawRange(0,60)
  const mesh=new Mesh(g)
  mesh.castShadow=true
  const calls=[]
  for(const name of ['onBeforeRender','onAfterRender','onBeforeShadow','onAfterShadow']){
    mesh[name]=function(...args){
      assert.equal(this,mesh)
      assert.equal(args.length,name.endsWith('Shadow')?7:6)
      calls.push(name)
    }
  }
  compactPasses(mesh)
  assert.equal(passCost(mesh,'Water reflection'),15)
  assert.equal(passCost(mesh,'Shadow'),15)
  assert.deepEqual(calls,['onBeforeRender','onAfterRender','onBeforeShadow','onAfterShadow'])
  g.setDrawRange(3,18)
  assert.equal(passCost(mesh,'Shadow'),18)
  assert.equal(passCost(mesh,'Water reflection'),18)
  g.setDrawRange(0,60)
  mesh.geometry=g.clone()
  assert.equal(passCost(mesh,'Shadow'),60)
  assert.equal(passCost(mesh,'Water reflection'),60)
})

test('an offscreen impact sheds a full wheel with a stable shadow independent of donor fade and distance',async()=>{
  const car=battleCars.find(c=>c.id==='battle-1304-r'),v=new Vehicle(battleTracks[0],car.dynamics),model=await rival(car)
  const wheels=model.root.getObjectsByProperty('name','Gravel tyre and eight-spoke rim')
  const wheel=wheels[2].children[0]
  wheel.layers.enable(waterLayer)
  model.root.visible=false
  v.film.deposits.mud[2]=.615
  strike(v,{x:.61,y:.43,z:-1.22,nx:-1,nz:0,closing:41,delta:35,carContact:true})
  v.film.deposits.mud[2]=.12
  model.loose.update(v)
  assert.ok(v.condition.missing&parts.wheels[2])
  assert.equal(wheels[2].visible,false)
  const tyre=model.loose.getObjectByName('Detached '+wheels[2].name).children[0]
  assert.notEqual(tyre.geometry,wheel.geometry)
  assert.equal(tyre.layers.mask,wheel.layers.mask)
  assert.ok(tyre.castShadow)
  assert.equal(tyre.customDepthMaterial,undefined)
  const uniforms=shader(tyre.material).uniforms,details=uniforms.battleRoad
  model.root.visible=true
  const camera=new OrthographicCamera(-2,2,2,-2,.1,18)
  for(const [seconds,distance] of [[.11,4],[.31,97],[2,1],[6,100]]){
    v.elapsed=seconds
    model.update({...v.view,exitFade:.99},false,distance)
    model.loose.update(v)
    assert.equal(tyre.geometry.drawRange.start,0)
    assert.equal(passCost(tyre,'Shadow'),tyre.geometry.userData.near)
    assert.equal(passCost(tyre,'Water reflection'),tyre.geometry.userData.near)
    assert.equal(details.value.z,0)
    assert.equal(details.value.w,0)
    assert.equal(uniforms.coat_mud.value.z,.615)
    model.loose.updateMatrixWorld(true)
    const centre=tyre.parent.position
    camera.position.copy(centre).add(new Vector3(3,8,2))
    camera.lookAt(centre)
    camera.updateMatrixWorld(true)
    const light=new Frustum().setFromProjectionMatrix(new Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
    assert.ok(light.intersectsObject(tyre))
  }
  let disposed=0
  tyre.geometry.addEventListener('dispose',()=>disposed++)
  model.dispose()
  assert.equal(disposed,1)
})

test('a detached Break tailgate keeps its rear glass damage and does not duplicate its torn wing',async()=>{
  const car=battleCars.find(c=>c.livery.estate),v=new Vehicle(battleTracks[0],car.dynamics)
  const model=await rival(car)
  strike(v,{x:.25,y:.51,z:2,nz:-1,closing:13,delta:7.8,carContact:true})
  v.condition.rearScreen=.73
  model.update(v.view)
  model.loose.update(v)
  const gate=model.loose.getObjectByName('Detached Break tailgate')
  const glass=gate.children.find(o=>o.material.transparent)
  assert.equal(gate.getObjectByName('Rear wing skin'),undefined)
  assert.ok(model.loose.getObjectByName('Detached Rear wing'))
  const released=shader(glass.material).uniforms.tailStrain
  v.condition.rearScreen=1
  model.update({...v.view,exitFade:.95})
  assert.equal(released.value.x,.73)
  const mounted=model.root.getObjectByName('Break tailgate').children.find(o=>o.material.transparent)
  assert.equal(shader(mounted.material).uniforms.tailStrain.value.x,1)
  assert.ok(glass.material.opacity>mounted.material.opacity)
  model.dispose()
})

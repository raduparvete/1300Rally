import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import * as T from 'three'
import {build} from './stageWorld.js'
import {stages,stagePoint} from '../src/stages.js'
import {passRange} from '../src/world/parangRange.js'
import {springDrain} from '../src/world/passSites.js'
import {springRunoff} from '../src/surface.js'
import {Daylight} from '../src/daylight.js'
import {Mist,fogGrid} from '../src/mist.js'

const track=stages.find(t=>t.id==='transalpina')
const w=build(track)

test('Rânca has a rolling opening and two separated hairpin pairs above the valley',()=>{
  const balea=stages.find(t=>t.id==='balea')
  const pins=t=>t.notes.filter(n=>n.hairpin).map(n=>n.s)
  const [a,b,c,d]=pins(track)
  assert.ok(a>1000&&a>pins(balea)[0]+400)
  assert.ok(b-a<400&&d-c<400&&c-b>900)
  assert.ok(track.length-d>950)
  assert.ok(track.width<balea.width-.7)
  assert.equal(track.gallery,undefined)
  let run=0,descent=0
  for(let s=0;s<a;s++){
    run=track.sample(s).slope<0?run+1:0
    descent=Math.max(descent,run)
  }
  assert.ok(descent>180)
})

test('the spring drains downhill to the wet shoulder without crossing the crown',()=>{
  const path=springDrain(track,w.ground)
  const [s,d,,,skew]=springRunoff
  for(const [i,p] of path.entries()){
    assert.ok(w.plots.clear(p.x,p.z))
    assert.ok(p.y>w.ground(p.x,p.z))
    if(i)assert.ok(p.y<path[i-1].y)
    const n=w.nearest(p.x,p.z)
    assert.ok(n.d>=track.width*.5)
    assert.ok(Math.abs((n.s-s)-(n.lateral-d)*skew)<.12)
  }
  const exit=w.nearest(path.at(-1).x,path.at(-1).z)
  assert.ok(exit.d-track.width*.5<.045)
})

test('Transalpina has a clear crown and shoulders through both hairpin pairs',()=>{
  const half=track.width/2
  for(let s=0;s<track.length;s+=.71)for(const d of [-half,0,half]){
    const p=stagePoint(track,s,d)
    const clearance=p.y-w.ground(p.x,p.z)
    assert.ok(clearance>.035&&clearance<.16,`${s} m, ${d} m, clearance ${clearance}`)
  }
  assert.equal(track.notes.filter(n=>n.hairpin).length,4)
  assert.ok(track.sample(780).y<track.sample(380).y)
  assert.ok(track.elevation>200)
  assert.ok(w.firs.filter(f=>f.y<50&&f.h>8).length>2500)
  assert.ok(w.firs.filter(f=>f.y>130&&f.h>5).length<20)
})

test('the mountain rescue station, sheepfold and lookouts have clear level plots and solid walls',()=>{
  assert.deepEqual(w.plots.sites.map(p=>p.kind),['shelter','station','radio','fold','spring','cross'])
  for(const p of w.plots.sites){
    assert.ok(w.nearest(p.x,p.z).d-p.b>track.width/2+2)
    assert.ok(Math.abs(w.ground(p.x,p.z)-p.y)<.13)
    assert.ok(w.buildings.some(b=>Math.hypot(p.x-b.x,p.z-b.z)<.5))
    assert.ok(w.course.objects.some(o=>o.mass===0&&o.h>1.8&&Math.hypot(o.x-p.x,o.z-p.z)<1))
    assert.ok(!w.firs.some(f=>Math.hypot(f.x-p.x,f.z-p.z)<p.b))
  }
  const rails=w.course.objects.filter(o=>o.material==='wood'&&o.work>0&&o.a>1)
  assert.ok(rails.length>90)
  assert.ok(rails.every(o=>w.nearest(o.x,o.z).d>track.width/2+1))
  w.windSock(50)
  w.windSock(0)
})

test('the polar terrain has a closed seam and valid triangle indices all the way to the horizon',()=>{
  const data=readFileSync(new URL('../public/topography/transalpina-ridges.bin',import.meta.url))
  const geo=passRange(data.buffer,track.startAltitude,false,w.survey)
  const p=geo.attributes.position,indices=geo.index.array
  const side=896
  const mirror=passRange(data.buffer,track.startAltitude,true,w.survey)
  assert.ok(mirror.index.count<indices.length/12)
  const m=mirror.attributes.position
  assert.ok(p.count<65536)
  for(let j=0;j<m.count/(side/4);j++)for(let i=0;i<side/4;i++){
    const reflected=j*side/4+i,full=4*j*side+4*i
    for(let k=0;k<3;k++)assert.equal(m.array[3*reflected+k],p.array[3*full+k])
  }
  mirror.dispose()
  for(const i of indices)assert.ok(i<p.count)
  for(let i=side;i<p.count;i++){
    const j=i%side===side-1?i-side+1:i+1
    assert.ok(Math.hypot(p.getX(i)-p.getX(j),p.getZ(i)-p.getZ(j))<145)
    assert.ok(Number.isFinite(p.getY(i)))
  }
  for(let k=0;k<indices.length;k+=side*6){
    const seam=indices.slice(k+side*6-6,k+side*6)
    assert.ok(seam.some(n=>n%side===0)&&seam.some(n=>n%side===side-1))
  }
  geo.dispose()
})

function dawn(){
  const profile=w.climate
  const scene=new T.Scene(),sun=new T.DirectionalLight(),bounce=new T.HemisphereLight()
  scene.fog=new T.FogExp2(profile.fog,profile.density)
  return {scene,sun,day:new Daylight(track,profile,scene,sun,bounce)}
}

test('the same two cloud layers stay in the valley when the car climbs or a replay rewinds',()=>{
  const {day,scene}=dawn()
  const at=s=>{
    const a=day.sample(s,s/16)
    assert.equal(a.mistLift,0)
    assert.equal(a.inversion,true)
    assert.equal(a.rain,0)
    return [a.opening,a.sun,a.mist,a.seconds,scene.environmentIntensity,scene.fog.color.getHex()]
  }
  const a=at(0),b=at(1550),c=at(2130),d=at(3544)
  assert.ok(a[0]<.05&&c[0]<.36)
  assert.ok(b[0]>.95&&d[0]>.95)
  assert.ok(d[1]>c[1]&&c[1]>a[1])
  assert.ok(d[2]===a[2]&&c[2]===a[2]&&a[2]>0)
  assert.deepEqual(at(2130),c)
  assert.deepEqual(at(0),a)
})

test('byte and HDR fog use the same world field and lamps with or without a live sun map',()=>{
  const {day,sun,scene}=dawn()
  const camera=new T.PerspectiveCamera()
  camera.position.set(6,7,-90)
  camera.updateMatrixWorld()
  const renderer={
    shadowMap:{enabled:true},
    setRenderTarget(buffer){this.buffer=buffer},
    render(){this.rendered=true}
  }
  const mast=new T.Texture()
  sun.shadow.map={depthTexture:mast}
  const lamps={
    lampPower:{value:1.26},lampFrame:{value:new T.Matrix4()},headPosition:{value:new T.Vector3()},
    bulbsOn:{value:new T.Vector4(0,1,1,0)},innerSpot:{value:new T.Vector3()},auxiliary:{value:.75}
  }
  const volumes=[new Mist(),new Mist(false)]
  const sky=day.sample(1200,82.5)
  for(const [i,m] of volumes.entries()){
    renderer.shadowMap.enabled=!i
    renderer.rendered=false
    m.draw(renderer,scene,camera,sun,sky,scene.fog,1920,1080,[.22,1],lamps,2*i)
    const u=m.uniforms
    assert.equal(renderer.buffer,m.buffer)
    assert.ok(renderer.rendered&&m.buffer.scissorTest)
    assert.equal(m.buffer.texture.type,i?T.UnsignedByteType:T.HalfFloatType)
    assert.equal(u.occluder.value,i?null:mast)
    assert.deepEqual(u.eyeToWorld.value,camera.matrixWorld)
    assert.deepEqual(u.bulbsOn.value,lamps.bulbsOn.value)
    assert.equal(u.lampPower.value,lamps.lampPower.value)
    assert.equal(u.hazeData.value.w,82.5)
    assert.ok(u.marchCount.value>=16)
    m.draw(renderer,scene,camera,sun,sky,scene.fog,1920,1080,null,null,2*i)
    assert.equal(u.lampPower.value,0)
    assert.equal(m.buffer.scissorTest,false)
  }
  const [full,low]=volumes.map(v=>v.uniforms)
  assert.ok(full.marchCount.value>low.marchCount.value)
  assert.ok(full.airSize.value.x>low.airSize.value.x)
  assert.deepEqual(full.banks.value.image.data,low.banks.value.image.data)
  for(const m of volumes){
    m.dispose()
    m.uniforms.banks.value.dispose()
  }
  mast.dispose()
})

test('volumetrics use the output grid, with bounded cost and no step at Auto reductions',()=>{
  assert.deepEqual(fogGrid(1280,720,true,4),[320,180])
  for(const inversion of [false,true]){
    const target=fogGrid(1920,1080,inversion,2)
    for(const level of [3,4])assert.deepEqual(fogGrid(1920,1080,inversion,level),target)
    const [w,h]=fogGrid(3840,2160,inversion,4)
    assert.ok(w*h<136000&&Math.abs(w/h-16/9)<.01)
  }
})

test('directional filtering keeps the solar bearing, reuses both targets through a weather change and skips clear air',()=>{
  const {sun,scene}=dawn()
  const camera=new T.PerspectiveCamera(54,16/9,.06,3000)
  camera.setViewOffset(1280,720,11,3,1280,720)
  camera.updateMatrixWorld()
  const field=new T.Data3DTexture()
  const mist=new Mist(false,field)
  const draws=[]
  const renderer={
    shadowMap:{enabled:false},setRenderTarget(t){this.target=t},
    render(){draws.push(this.target)}
  }
  sun.position.set(1,2,-7)
  const draw=mistValue=>mist.draw(renderer,scene,camera,sun,
    {mist:mistValue,mistSun:1,mistLift:0,seconds:0},scene.fog,1280,720,[.14,.91],null,4)
  draw(.00099)
  const projected=sun.position.clone().project(camera)
  const dir=mist.direct.projected
  assert.ok(Math.abs(dir.x/dir.z-(1+projected.x)*mist.buffer.width/2)<.00001)
  assert.ok(Math.abs(dir.y/dir.z-(1+projected.y)*mist.buffer.height/2)<.00001)
  assert.ok(mist.raw.scissor.y<mist.buffer.scissor.y)
  const state=()=>[mist.raw.texture.version,mist.buffer.texture.version,mist.uniforms.marchCount.value]
  const before=state()
  draw(.00102)
  assert.deepEqual(state(),before)
  assert.deepEqual(draws,[mist.raw,mist.buffer,mist.raw,mist.buffer])
  draw(0)
  assert.equal(draws.length,4)
  assert.equal(mist.uniforms.hazeData.value.x,0)
  let released=0
  for(const t of [mist.raw,mist.buffer,field])t.addEventListener('dispose',()=>released++)
  mist.dispose()
  assert.equal(released,2)
  field.dispose()
})

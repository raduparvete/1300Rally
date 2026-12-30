import {test} from 'node:test'
import assert from 'node:assert/strict'
import {DirectionalLight,Object3D,PerspectiveCamera,Scene,Vector2,Vector3} from 'three'
import {stages} from '../src/stages.js'
import {cars} from '../src/cars/index.js'
import {Vehicle} from '../src/physics.js'
import {coverAt} from '../src/surface.js'
import {RallyRenderer} from '../src/render.js'
import {DrivingMirrors} from '../src/rearview.js'
import {DirectPass} from '../src/optics.js'
import {shadowWindow} from '../src/daylight.js'
import {bodyLight,lampsOver} from '../src/world/canopy.js'
import {build} from './stageWorld.js'

const stage=id=>stages.find(t=>t.id===id),town=stage('sighisoara')
const world=build(town)

// Draw the car at one point of a stage with the real shading code and a
// stand-in for the graphics card. Returns the light that the paint and the
// cabin are told about.
function lit(track,s,w={track}){
  const vehicle=new Vehicle(track,cars[0].dynamics),told={}
  vehicle.recover(s)
  const mirrors=new DrivingMirrors(false),body=new Object3D()
  const renderer=Object.assign(Object.create(RallyRenderer.prototype),{
    car:cars[0],cam:new PerspectiveCamera(60,16/9,.13,1500),mirrors,frame:0,quality:'high',direct:new DirectPass(false),
    probe:{capture(){return null}},marker:new Object3D(),
    ext:{root:body,update(){},setFinish(probe,wet,soil,lamps,roof,shade,glow){Object.assign(told,{roof,shade:shade.clone(),glow:glow?.clone()})}},
    world:{lightAt:bodyLight(w),lampsAt:lampsOver(w),update(){},reflect(){},rearView(){}},
    cockpit:{scene:new Scene(),update(){},lightCabin(way,direct,colour,ambient){told.cabin=ambient}},
    illumination:{sample(){return vehicle.climate}},
    roadAhead:new Vector3(),sun:new DirectionalLight(),sunVector:new Vector3(-90,120,65),
    r:{shadowMap:{},getRenderTarget(){return null},setRenderTarget(){},render(){},clear(){},clearDepth(){}}
  })
  renderer.aimSun=shadowWindow(renderer.sun,renderer.sunVector,new Vector2())
  for(const mode of [2,0])renderer.draw(vehicle,mode,1/60)
  mirrors.dispose()
  return told
}

test('a town gate takes no more light from the car than its walls already do',()=>{
  for(const {name,from,to} of town.passages)for(let s=from-3;s<=to+3;s+=1.5){
    const {roof,shade}=lit(town,s,world)
    assert.equal(roof,0,`${name} at ${s}`)
    // The houses around are part of the general shade on the body.
    if(s>from&&s<to)assert.ok(shade.x>.45&&shade.x<.8,`${name} at ${s}: ${shade.x}`)
  }
})
test('the cabin keeps the light of the street in a town gate',()=>{
  for(const {name,from,to} of town.passages){
    const open=lit(town,from-30,world).cabin,inside=lit(town,(from+to)/2,world).cabin
    assert.ok(inside>.5*open,`${name}: ${inside.toFixed(2)} of ${open.toFixed(2)}`)
  }
})
test('the open gallery and the rock tunnel dim the car as they dim their own road',()=>{
  for(const id of ['balea','bicaz']){
    const track=stage(id),[a,b]=track.gallery
    for(const s of [a-6,a,a+2,a+12,(a+b)/2,b-2,b+6])assert.equal(lit(track,s).roof,coverAt(track,s),`${id} at ${s}`)
    assert.equal(lit(track,(a+b)/2).roof,1)
  }
})
test('the lanterns in a gate light the car like the cobbles under it, and a dark gate stays neutral',()=>{
  const warm=name=>{
    const {from,to}=town.passages.find(p=>p.name===name),at=[]
    for(let s=from+1;s<to-1;s+=.5)at.push(lit(town,s,world).glow)
    return at
  }
  for(const name of ['Tailors’ Tower','Clock Tower']){
    const glow=warm(name)
    assert.ok(Math.max(...glow.map(c=>c.x))>.2,name)
    for(const c of glow)assert.ok(c.x>=c.y&&c.y>=c.z&&c.x<.75,`${name} ${c.toArray()}`)
  }
  for(const name of ['Strada Zidul Cetății','Strada Turnului'])for(const c of warm(name))assert.equal(c.length(),0,name)
  // In the open the sky outshines the street lamps, as it did before.
  for(let s=0;s<town.length;s+=6)if(!coverAt(town,s))assert.equal(lampsOver(world)(town.sample(s),s,0,new Vector3()).length(),0)
})
test('the lamps in the rock tunnel pass over the car one by one without a jump',()=>{
  const track=stage('bicaz'),[a,b]=track.gallery,over=lampsOver({track,gorge:true})
  const at=(s,d=1.6)=>over(track.sample(s),s,d,new Vector3()).clone(),step=(b-a)/6
  for(let i=0;i<6;i++){
    const lamp=a+(i+.5)*step,side=i%2?-1:1
    // They hang on the right and on the left by turns.
    assert.ok(at(lamp,1.6*side).x>1.5*at(lamp,-1.6*side).x,`lamp ${i}`)
    if(i)assert.ok(at(lamp,1.6*side).x>1.5*at(lamp-step/2,1.6*side).x,`between lamps ${i}`)
  }
  for(let s=a-8;s<b+8;s+=.05)assert.ok(at(s).distanceTo(at(s+.05))<.012,`${s.toFixed(2)}`)
  for(const s of [a-6,b+6])assert.equal(at(s).length(),0)
  assert.equal(lampsOver({track:stage('balea')})(new Vector3(),380,0,new Vector3()).length(),0)
})

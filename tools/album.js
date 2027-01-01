// Photographs for the stage selector, taken from the playable cars and roads.
// Open one stage, compose a shot, then repeat it for every paint:
//   await album.open('balea')
//   await album.shoot('galben',{at:[station,side,rise,focal,frameX,frameY]})
//   await album.save('galben',shot,'http://127.0.0.1:5318/')
// The receiver gets a PNG named <stage>-<paint>.png. Encode at 1920 × 1080:
//   cwebp -preset photo -q 82 balea-galben.png -o balea-galben.webp
// The current plates of every car except the Logans, the wild and battle ones
// included (a battle car's paint has the car's own id, battle-1304-r), use
//   balea     {at:[2288,-3.2,1.05,40,.62,.54,2279.5],offset:.8,lights:true}
//   santa     {at:[91,-2.2,1,42,.68,.54,100],offset:.5,lights:true}
//   apuseni   {at:[159,4.1,1,38,.4,.56,168],offset:.6}
//   bicaz     {at:[412,-2.6,1,38,.62,.55,403],offset:.6,lights:true}
//   dobrogea  {at:[112,3.2,.95,40,.62,.55,102.5],offset:-.5,speed:20,frames:60}
//   transalpina {at:[2268,-3.6,.9,43,.66,.51,2277],offset:.55,speed:17,frames:22,lights:true}
// and every car on the winter stage uses
//   sighisoara {at:[3457.4,2.5,.95,25,.615,.56,3452],speed:12,lights:true,tyres:'snow',snow:.42}
// and every car on the dam uses
//   vidraru   {at:[2905,10.6,2.8,38,.585,.5,2896.5],lights:true}
// and every car on the hillclimbs, with the Sphinx and the White Tower clear of
// the stage list, uses
//   costila   {at:[611,-.3,1,40,.74,.6,602.6],speed:14,offset:.9}
//   poiana    {at:[848,2.2,1.05,34,.66,.6,839.5]}
// Does not read or write player settings or times.
import {RallyRenderer} from '../src/render.js'
import {TripodShot} from '../src/photography.js'
import {driverInput} from './pilot.js'
import {Vehicle,stepSize} from '../src/physics.js'
import {rallyCars as cars,inLivery} from '../src/cars/index.js'
import {battleCars} from '../src/battle/cars.js'
import {stages} from '../src/stages.js'

const canvas=document.getElementById('screen')
const renderer=new RallyRenderer(canvas),r=renderer.r
renderer.blur=1
let track,vehicle
function frame(){
  renderer.resize('high')
  renderer.aspect=renderer.cam.aspect=1920/1080
  renderer.cam.updateProjectionMatrix()
  renderer.cockpit?.resize(renderer.aspect)
  r.setPixelRatio(1)
  r.setSize(1920,1080,false)
}
const entries=new Map()
const choose=paint=>{
  if(!entries.has(paint))entries.set(paint,inLivery([...cars,...battleCars].find(c=>c.liveries.some(l=>l.id===paint)),paint))
  return entries.get(paint)
}
async function open(id){
  track=stages.find(t=>t.id===id)
  if(!renderer.car)await renderer.setCar(choose('galben'))
  frame()
  await renderer.race(track)
  return track.id+' '+Math.round(track.length)+' m'
}
// Roll up to the station under power, so spray, suspension and shutter
// blur belong to the moving car.
async function shoot(paint,{at,speed=16,offset=0,frames=30,height=.7,roll=0,lights=false,tyres,snow=0,yaw=0}){
  const car=choose(paint)
  if(renderer.car!==car){
    await renderer.setCar(car)
    await renderer.race(track)
  }
  frame()
  const [station,side,rise,focal,frameX=.66,frameY=.5,stop=station]=at
  const spec=tyres?{...car.dynamics,tyreSet:tyres}:car.dynamics
  vehicle=new Vehicle(track,spec,renderer.climate,renderer.world.course,car.livery)
  vehicle.recover(stop-speed*frames/60)
  vehicle.offset=offset
  vehicle.u=speed
  vehicle.gear=Math.min(car.dynamics.ratios.length,speed>24?4:speed>16?3:2)
  vehicle.rpm=vehicle.wheelRpm(vehicle.u,vehicle.gear)
  vehicle.lights=lights
  // Snow that settled on the way here, and a slide already under way.
  if(snow)vehicle.film.deposits.snow=[.8*snow,snow,.76*snow,snow]
  if(yaw){
    vehicle.yaw=yaw
    vehicle.u=speed*Math.cos(yaw)
    vehicle.v=-speed*Math.sin(yaw)
  }
  renderer.chaseHeading=null;renderer.frame=0
  renderer.spray?.clear()
  const shot=new TripodShot({station,side,rise,focal,frameX,frameY,height,roll,depth:false})
  let bank=0
  for(let i=0;i<frames;i++){
    bank+=1/60
    while(bank>=stepSize){
      const input=driverInput(vehicle,speed)
      if(offset)input.turn=Math.max(-1,Math.min(1,input.turn+.56*offset))
      vehicle.advance(input);bank-=stepSize
    }
    renderer.draw(vehicle,2,1/60,.5,shot)
  }
  return paint+' at '+vehicle.s.toFixed(1)+' m'
}
async function save(paint,options,receiver){
  await shoot(paint,options)
  const blob=await new Promise(done=>canvas.toBlob(done,'image/png'))
  const reply=await fetch(receiver+track.id+'-'+paint+'.png',{method:'POST',body:blob})
  return track.id+'-'+paint+' '+reply.status+' '+blob.size
}
window.album={open,shoot,save,renderer,get track(){return track},get vehicle(){return vehicle}}
document.title='album ready'

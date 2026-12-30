// Fixed views of every stage and circuit, to compare two versions of the game
// pixel by pixel. Shared rendering code can change without anyone noticing.
//   plates.html?to=http://127.0.0.1:5319/before/
//   plates.html?only=santa,berca&to=...
// The receiver stores each picture under the name it is posted to. Nothing
// here reads or writes player settings or times.
import {RallyRenderer} from '../src/render.js'
import {Vehicle,stepSize} from '../src/physics.js'
import {driverInput} from './pilot.js'
import {cars,inLivery} from '../src/cars/index.js'
import {stages} from '../src/stages.js'
import {battleTracks} from '../src/battle/tracks.js'
import {raceWeather} from '../src/forecast.js'

// Trees, sparks and rain ask for random numbers. Hand out the same ones.
let seed=1
Math.random=()=>{
  seed=seed+0x6d2b79f5|0
  let t=Math.imul(seed^seed>>>15,1|seed)
  t=t+Math.imul(t^t>>>7,61|t)^t
  return((t^t>>>14)>>>0)/4294967296
}
const params=new URLSearchParams(location.search),to=params.get('to'),only=params.get('only')?.split(',')
const canvas=document.getElementById('screen')
const renderer=new RallyRenderer(canvas),car=inLivery(cars[0],cars[0].liveries[0].id)
renderer.blur=0
const settings={transmission:'automatic',sensitivity:1}
async function paint(track,changing){
  const tag=track.id+(track.circuit?'-circuit':'')+(changing?'-changing':'')
  seed=1
  await renderer.race(track,raceWeather(track,changing))
  for(const part of changing?[.45]:[.12,.45,.8])for(const camera of [0,2]){
    seed=9
    const vehicle=new Vehicle(track,car.dynamics,renderer.climate,renderer.world.course,car.livery)
    vehicle.recover(track.length*part)
    // Three seconds on the road lets the springs settle and the lamps aim.
    for(let i=0;i<360;i++)vehicle.advance(driverInput(vehicle,14),settings,stepSize)
    renderer.frame=0
    renderer.chaseHeading=null
    for(let i=0;i<4;i++)renderer.draw(vehicle,camera,1/60,0,null)
    const name=`${tag}-${Math.round(part*100)}-${camera}`
    const blob=await new Promise(done=>canvas.toBlob(done))
    if(to)await fetch(to+name+'.png',{method:'POST',body:blob})
    window.plates.push(name+' '+blob.size)
  }
}
window.plates=[]
async function run(){
  await renderer.setCar(car)
  renderer.resize('high',{width:960,height:540})
  for(const track of [...stages,...battleTracks]){
    if(only&&!only.includes(track.id))continue
    document.title='plates: '+track.name
    await paint(track,false)
    if(!track.circuit)await paint(track,true)
  }
  document.title='plates ready'
}
window.platesDone=run().catch(e=>{console.error(e);document.title='plates failed';window.plates.push(String(e.stack))})

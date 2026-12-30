// Look around a stage from any point, or compare several views on one sheet.
// Each view is [station, offset, height, turn, tilt, field of view]. Turn is
// in degrees to the right of the road, tilt in degrees above the horizon.
//   look.html?stage=sighisoara
//   await look.at(3230,0,1.6,-20,8,60)
//   await look.sheet([[3230,0,1.6],[3260,0,1.6,180]],2)
//   await look.run(2600,20,[0,2],{top:16,tyres:'snow'})
// look.beacon=true switches on the blue lamps of a car that has them.
// With &weather=changing, look.clock=115 shows the sky 115 s after the start.
// Does not read or write player settings or times.
import {RallyRenderer} from '../src/render.js'
import {Vehicle,stepSize} from '../src/physics.js'
import {driverInput} from './pilot.js'
import {cars,inLivery} from '../src/cars/index.js'
import {stages,stagePoint} from '../src/stages.js'
import {raceWeather,updateConditions} from '../src/forecast.js'
import {RaceFilm} from '../src/raceFilm.js'
import {RallyTape,replayReader} from '../src/replay.js'
import {toggleBeacon} from '../src/beacon.js'

const canvas=document.getElementById('screen'),sheet=document.getElementById('sheet')
const params=new URLSearchParams(location.search)
// &paint=militia-arhiva looks at another car than the first.
const paint=params.get('paint')||cars[0].liveries[0].id
const renderer=new RallyRenderer(canvas),r=renderer.r,car=inLivery(cars.find(c=>c.liveries.some(l=>l.id===paint)),paint)
renderer.blur=0
r.info.autoReset=false
const track=stages.find(t=>t.id===(params.get('stage')||'sighisoara')),rad=Math.PI/180
let view,vehicle
const shot={depth:false,place(c,root,v,world){
  if(view.place){
    const [x,z,up,heading,tilt=0,fov=50]=view.place
    c.position.set(x,(world.ground(x,z)||0)+up,z)
    c.rotation.set(tilt*rad,-heading*rad,0,'YXZ')
    c.fov=fov
    return
  }
  const [s,d=0,up=1.4,turn=0,tilt=0,fov=55]=view
  const p=stagePoint(track,s,d),base=Math.abs(d)>track.width/2+.5?world.ground(p.x,p.z):p.y
  c.position.set(p.x,base+up,p.z)
  c.rotation.set(tilt*rad,-p.heading-turn*rad,0,'YXZ')
  c.fov=fov
}}
// A car on the road at the time of day that look.clock asks for.
function placed(s,spec=car.dynamics){
  vehicle=new Vehicle(track,spec,renderer.climate,renderer.world.course,car.livery)
  vehicle.recover(s)
  vehicle.elapsed=window.look.clock
  updateConditions(vehicle)
  if(window.look.beacon)toggleBeacon(vehicle)
}
function draw(next,frames=3){
  view=next
  const s=next.place?next.s??0:next[0]
  placed(Math.max(0,Math.min(track.length-1,s-(next.car??9))))
  renderer.frame=0
  for(let i=0;i<frames;i++){r.info.reset();renderer.draw(vehicle,2,1/60,0,shot)}
  const {render,memory}=r.info
  return `${render.calls} calls, ${Math.round(render.triangles/1000)}k triangles, ${memory.textures} textures`
}
// Frame time of the driving view, without the browser's own frame limit.
async function speed(s=600,camera=0,frames=90){
  await ready
  sheet.hidden=true
  placed(s)
  renderer.frame=0
  const gl=r.getContext(),px=new Uint8Array(4),times=[]
  for(let i=0;i<frames;i++){
    const t=performance.now()
    vehicle.advance(driverInput(vehicle,16),{transmission:'automatic',sensitivity:1},stepSize)
    renderer.draw(vehicle,camera,1/60,1,null)
    // Reading a pixel back waits for the graphics chip.
    gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px)
    if(i>20)times.push(performance.now()-t)
  }
  times.sort((a,b)=>a-b)
  return {median:+times[times.length>>1].toFixed(2),slow:+times[Math.floor(times.length*.95)].toFixed(2),calls:r.info.render.calls}
}
window.look={
  speed,
  renderer,track,clock:0,beacon:false,get vehicle(){return vehicle},
  async at(...view){await ready;sheet.hidden=true;return draw(view[0]?.place?view[0]:view)},
  // The view of a driver or a chase camera: 0 cockpit, 1 bonnet, 2 behind.
  async drive(s,camera=0){
    await ready
    sheet.hidden=true
    placed(s)
    renderer.frame=0
    for(let i=0;i<3;i++){r.info.reset();renderer.draw(vehicle,camera,1/60,0,null)}
    return r.info.render.calls+' calls'
  },
  // Let the test driver cover some road first, so that there are tracks and
  // spray, then keep driving while each camera in turn has a look.
  async run(s,seconds,cameras=[2],{top=16,tyres='snow',frames=80,columns=2,input,shots}={}){
    await ready
    const settings={transmission:'automatic',sensitivity:1}
    placed(s,{...car.dynamics,tyreSet:tyres})
    const go=()=>vehicle.advance(input?input(vehicle,driverInput(vehicle,top)):driverInput(vehicle,top),settings,stepSize)
    for(let i=0;i<120*seconds;i++)go()
    renderer.frame=0
    return tile((shots||cameras).length,columns,i=>{
      for(let k=0;k<frames;k++){
        go();go()
        r.info.reset();renderer.draw(vehicle,shots?2:cameras[i],1/60,1,shots?follow(shots[i]):null)
      }
      return `${vehicle.s.toFixed(0)} m, ${vehicle.speed.toFixed(0)} km/h, ${r.info.render.calls} calls, snow ${vehicle.film.deposits.snow.map(v=>v.toFixed(2)).join(' ')}`
    })
  },
  // Moments of the film before the start, in seconds.
  async intro(times=[.3,1,1.8,2.6,3.2,4.2,5,5.8,6.4,7,7.6,8.1],columns=4){
    await ready
    placed(0)
    const film=new RaceFilm('start',vehicle)
    return tile(times.length,columns,i=>{
      const {v,shot}=film.sample(times[i])
      renderer.frame=0
      for(let k=0;k<3;k++){r.info.reset();renderer.draw(v,2,1/60,.55,shot)}
      return `${times[i]} s: ${v.s.toFixed(1)} m along, ${v.offset.toFixed(2)} m across`
    })
  },
  // The film after the finish, from a car that crosses the line at this speed.
  async outro(top=23,times=[.4,1.2,2,2.8,3.6,4.4,5.2,6,6.6],columns=3){
    await ready
    placed(track.length-3*top)
    vehicle.u=top;vehicle.gear=3;vehicle.rpm=vehicle.wheelRpm(top,3)
    for(const t of vehicle.tyres)t.speed=top
    const tape=new RallyTape()
    while(!vehicle.finished&&tape.tick<3000)tape.advance(vehicle,driverInput(vehicle,top))
    const film=new RaceFilm('finish',vehicle,tape)
    return tile(times.length,columns,i=>{
      const {v,shot}=film.sample(times[i])
      renderer.frame=0
      for(let k=0;k<3;k++){r.info.reset();renderer.draw(v,2,1/60,.55,shot)}
      return `${times[i]} s: ${(v.s-track.length).toFixed(1)} m past the line`
    })
  },
  // The same views on one sheet: [[station,camera],...].
  async drives(list,columns=2){
    await ready
    return tile(list.length,columns,i=>{
      placed(list[i][0]);renderer.frame=0;renderer.chaseHeading=null
      for(let k=0;k<4;k++){r.info.reset();renderer.draw(vehicle,list[i][1]??0,1/60,0,null)}
      return r.info.render.calls+' calls'
    })
  },
  // What the replay shows of a whole run: the trackside cameras in turn, or
  // only those between two stations.
  async replay(from=0,to=1e9,columns=5,rows=5,top=26){
    await ready
    placed(0)
    const tape=new RallyTape(),settings={transmission:'automatic',sensitivity:1}
    while(!vehicle.finished&&vehicle.elapsed<520)tape.advance(vehicle,driverInput(vehicle,top),settings)
    const director=renderer.director(tape),reader=replayReader(tape),shots=[]
    for(const clip of director.clips){
      const tick=Math.round((clip.start+clip.end)/2),pose=tape.sample(tick)
      if(pose.s<from||pose.s>to)continue
      const found=director.at(tick)
      if(found.shot)shots.push([tick,pose.s,found])
    }
    const list=shots.slice(0,columns*rows)
    return [`${shots.length} of ${director.clips.length} clips from the roadside`,...tile(list.length,columns,i=>{
      const [tick,s,{mode,shot}]=list[i]
      renderer.preroll(tape,tick,reader)
      const v=reader.atTick(tick)
      reader.present?.(renderer)
      renderer.frame=0
      for(let k=0;k<3;k++){r.info.reset();renderer.draw(v,mode??2,k?1/60:0,1,shot,0)}
      return s.toFixed(0)
    })]
  },
  async map(x,z,up,heading,tilt,fov,s=0){await ready;sheet.hidden=true;return draw({place:[x,z,up,heading,tilt,fov],s})},
  async sheet(views,columns=2){await ready;return tile(views.length,columns,i=>draw(views[i]))}
}
// Paint several pictures side by side on the canvas in front.
function tile(count,columns,paint){
  columns=Math.min(columns,count)
  const rows=Math.ceil(count/columns),w=sheet.width=innerWidth*devicePixelRatio,h=sheet.height=innerHeight*devicePixelRatio
  const ctx=sheet.getContext('2d'),cw=w/columns,ch=h/rows
  ctx.fillStyle='#0a1317';ctx.fillRect(0,0,w,h)
  const report=[]
  for(let i=0;i<count;i++){
    report.push(paint(i))
    const k=Math.max(cw/canvas.width,ch/canvas.height),sw=cw/k,sh=ch/k
    ctx.drawImage(canvas,(canvas.width-sw)/2,(canvas.height-sh)/2,sw,sh,(i%columns)*cw,Math.floor(i/columns)*ch,cw-2,ch-2)
  }
  sheet.hidden=false
  return report
}
// A camera carried along with the car: [right, up, ahead, field of view].
const follow=([x,y,z,fov=42,aim=.6])=>({depth:false,place(c,root){
  c.position.set(x,y,-z).applyQuaternion(root.quaternion).add(root.position)
  c.lookAt(root.position.x,root.position.y+aim,root.position.z)
  c.fov=fov
}})
async function open(){
  const began=performance.now()
  await renderer.setCar(car)
  renderer.resize(params.get('quality')||'high')
  await renderer.race(track,raceWeather(track,params.get('weather')==='changing'))
  document.title='look ready'
  return Math.round(performance.now()-began)
}
const ready=open()
window.look.ready=ready
ready.catch(e=>{console.error(e);document.title='look failed'})
window.onresize=()=>{renderer.resize(params.get('quality')||'high');if(view)draw(view)}

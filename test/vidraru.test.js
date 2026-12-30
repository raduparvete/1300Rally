import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {stages,stagePoint} from '../src/stages.js'
import {cars} from '../src/cars/index.js'
import {Vehicle,neutralInput,stepSize} from '../src/physics.js'
import {collide} from '../src/scenery.js'
import {coverAt,deckAt,roofAt} from '../src/surface.js'
import {liaisonLength} from '../src/liaison.js'
import {bore,crown} from '../src/tunnelBore.js'
import {followFall} from '../src/fieldCamera.js'
import {OrbitShot} from '../src/photography.js'
import {Object3D,PerspectiveCamera} from 'three'
import {build} from './stageWorld.js'
import {crestOver,quay,summit,terrace,terraceEdge,tower} from '../src/world/vidraru/sites.js'
import {crowdPlan} from '../src/spectators.js'

const track=stages.find(t=>t.id==='vidraru'),{dam,tunnels,spans,decks}=track
const w=build(track),{course}=w
const mapped=JSON.parse(readFileSync(new URL('../tools/vidraru/road.json',import.meta.url)))
const toLine=(x,z)=>{
  let best=Infinity
  for(let i=1;i<mapped.length;i++){
    const [ax,az]=mapped[i-1],[bx,bz]=mapped[i],dx=bx-ax,dz=bz-az
    const u=Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz||1)))
    best=Math.min(best,Math.hypot(x-ax-u*dx,z-az-u*dz))
  }
  return best
}
const settings={transmission:'automatic',sensitivity:1}

test('the road follows the real DN7C, at a grade and radius that a Dacia can drive',()=>{
  assert.ok(track.length>3400&&track.length<4200,`${track.length} m`)
  let previous=null
  for(const p of track.points){
    assert.ok(toLine(p.x,p.z)<3,`${toLine(p.x,p.z).toFixed(1)} m from the map at ${p.s}`)
    assert.ok(Math.abs(p.curvature)<1/14,`radius ${(1/p.curvature).toFixed(1)} at ${p.s}`)
    if(previous){
      const climb=p.y-previous.y
      assert.ok(climb>-.1&&climb<.12,`grade ${climb.toFixed(3)} at ${p.s}`)
      assert.ok(Math.abs(Math.hypot(p.x-previous.x,p.z-previous.z)-1)<1e-6)
    }
    previous=p
  }
  for(const [from,to] of [[-liaisonLength-20,20],[track.length-20,track.length+liaisonLength+20]])for(let s=from;s<to;s++){
    const a=track.sample(s),b=track.sample(s+1)
    assert.ok(Math.abs(Math.hypot(b.x-a.x,b.z-a.z)-1)<.004&&Math.abs(b.y-a.y)<.16&&Math.abs(b.heading-a.heading)<.13,`kink at ${s}`)
  }
})

test('the dam has its published size, with deep air on one side and the lake on the other',()=>{
  const [a,b]=dam.crest
  assert.ok(b-a>=295&&b-a<=315,`${b-a} m`)
  const heights=track.points.slice(a,b+1).map(p=>p.y)
  assert.ok(Math.max(...heights)-Math.min(...heights)<.5)
  let drop=0
  for(let s=a;s<=b;s+=2){
    const p=track.sample(s)
    for(const d of [16,22,30]){const q=stagePoint(track,s,d);drop=Math.max(drop,p.y-w.ground(q.x,q.z))}
  }
  assert.ok(drop>135&&drop<170,`${drop.toFixed(0)} m of air`)
  const middle=(dam.from+dam.to)/2
  for(let s=middle-70;s<=middle+70;s+=10)for(const d of [-8,-20,-60]){
    const p=track.sample(s),q=stagePoint(track,s,d)
    assert.ok(p.y-dam.water>3&&p.y-dam.water<7,`water ${(p.y-dam.water).toFixed(1)} m below the road`)
    assert.ok(w.creek.nearest(q.x,q.z)&&w.ground(q.x,q.z)<dam.water-3,`no water at ${s} ${d}`)
  }
  // Nothing grows in the lake.
  for(const list of w.beds.values())for(const t of list)if(w.valley.lakeSide(t.x,t.z))assert.ok(t.y>dam.water-.6,`tree in the lake at ${t.x.toFixed()} ${t.z.toFixed()}`)
})

test('the ground never comes up through the road, and a hill covers both tunnels',()=>{
  for(let s=-200;s<track.length+200;s+=1)for(const d of [-3,-1.5,0,1.5,3]){
    const p=stagePoint(track,s,d)
    assert.ok(w.ground(p.x,p.z)<p.y-.02,`${(w.ground(p.x,p.z)-p.y).toFixed(3)} at ${s} ${d}`)
  }
  assert.equal(tunnels.length,2)
  for(const {from,to} of tunnels)for(let s=from+4;s<to-4;s+=2)for(const d of [-4,0,4]){
    const p=stagePoint(track,s,d)
    assert.ok(w.valley.hill(p.x,p.z)-p.y>bore.spring+bore.rise+.4,`hill ${(w.valley.hill(p.x,p.z)-p.y).toFixed(1)} m at ${s} ${d}`)
    assert.ok(coverAt(track,s+0)>.4&&roofAt(track,(from+to)/2)===1)
  }
  for(const {from,to} of spans)assert.equal(deckAt(track,(from+to)/2),1)
  assert.equal(deckAt(track,1200),0)
})

// The first thing beside the road that would stop a bumper.
function firstSolid(s,side,h,reach){
  const q=track.sample(s),co=Math.cos(q.heading)*side,si=Math.sin(q.heading)*side
  for(let d=.4;d<reach;d+=.05){
    const x=q.x+co*d,z=q.z+si*d,y=q.y+q.bank*side*d+h
    const o=(course.near(x,z)||[]).find(o=>{
      if(o.y>y||o.y+o.h<y)return false
      const a=x-o.x,b=z-o.z
      return o.radius?Math.hypot(a,b)<o.radius:Math.abs(a*o.co+b*o.si)<o.a&&Math.abs(b*o.co-a*o.si)<o.b
    })
    if(o)return d
  }
  return Infinity
}
test('a solid parapet or rock wall stands along every metre of the crest, the bridges and the tunnels',()=>{
  for(const {from,to} of decks)for(let s=from+.25;s<to;s+=.5)for(const side of [-1,1]){
    const d=firstSolid(s,side,.5,6)
    assert.ok(d>4.2&&d<4.5,`parapet at ${d.toFixed(2)} m, ${s} ${side}`)
  }
  for(const {from,to} of tunnels)for(let s=from+.5;s<to;s+=.5)for(const side of [-1,1]){
    const d=firstSolid(s,side,.5,6)
    assert.ok(d>3.8&&d<4.1,`lining at ${d.toFixed(2)} m, ${s} ${side}`)
  }
  // Nothing solid stands on the tarmac.
  for(let s=1;s<track.length;s++)for(const side of [-1,1])assert.ok(firstSolid(s,side,.5,3.2)===Infinity,`something on the road at ${s} ${side}`)
})
test('a car driven hard into the parapet at any angle stays on the dam',()=>{
  for(const [angle,speed] of [[.3,30],[.8,24],[1.5,20]])for(const side of [-1,1])for(const s of [2720,2812,2900]){
    const v=new Vehicle(track,cars[0].dynamics,undefined,course)
    v.recover(s)
    v.yaw=side*angle;v.u=speed
    for(let i=0;i<240;i++){v.advance(neutralInput(),settings,stepSize);assert.ok(Math.abs(v.offset)<4.4,`over the edge at ${v.s.toFixed()}: ${v.offset.toFixed(2)}`)}
    assert.ok(v.impactCount>0)
  }
})
// Where something is, along the road and in the cross-section of a tunnel.
function inTunnel({x,y,z},s){
  let p
  for(let i=0;i<12;i++){p=track.sample(s);s+=Math.max(-12,Math.min(12,(x-p.x)*Math.sin(p.heading)-(z-p.z)*Math.cos(p.heading)))}
  return {s,side:(x-p.x)*Math.cos(p.heading)+(z-p.z)*Math.sin(p.heading),up:y-p.y,t:tunnels.find(t=>s>t.from+2&&s<t.to-2)}
}
test('a car thrown at a tunnel mouth stays out of the rock, and the camera stays with it',()=>{
  const camera=new PerspectiveCamera()
  let falls=0,over=0,under=0
  const launches=[]
  for(const {from} of tunnels)for(const back of [7,19,32])for(const yaw of [-1.2,-.2,.18,.7])launches.push([from,back,yaw,back>9?29:21])
  // These end up on their side or roof inside the second tunnel.
  for(const [back,yaw,speed] of [[24,.6,29],[29,.4,29],[39,-.6,25],[44,-.6,29],[44,-.5,25]])launches.push([tunnels[1].from,back,yaw,speed])
  for(const [from,back,yaw,speed] of launches){
    const v=new Vehicle(track,cars[0].dynamics,undefined,course),name=`${from-back} ${yaw} ${speed}`
    v.recover(from-back)
    v.yaw=yaw;v.u=speed
    let rock=0,fell=false
    for(let i=0;i<120*8;i++){
      v.advance(neutralInput(),settings,stepSize)
      const f=v.excursion
      if(!f&&fell)break
      if(!f)continue
      fell=true
      const q=inTunnel(f.location,f.station)
      if(!q.t||Math.abs(q.side)>6)continue
      if(q.up>crown){
        over++
        if(f.location.y<w.valley.above(f.location.x,f.location.z)-.05)rock+=stepSize
        assert.ok(rock<.1,`in the rock: ${name}`)
      }else if(i%6===0){
        under++
        followFall(camera,v,w)
        const e=inTunnel(camera.position,q.s)
        if(e.t)assert.ok(Math.abs(e.side)<bore.half&&e.up>.2&&e.up<crown,`camera at ${e.side.toFixed(1)} ${e.up.toFixed(1)}: ${name}`)
      }
    }
    falls+=fell
  }
  assert.ok(falls>15&&over>100&&under>100,`${falls} ${over} ${under}`)
})
test('turning the photo camera in a tunnel never leaves the bore or jumps',()=>{
  const shot=new OrbitShot(),camera=new PerspectiveCamera(),car=new Object3D()
  for(const s of [1859,1960,2063,2567,2620,2674]){
    const v=new Vehicle(track,cars[0].dynamics,undefined,course),p=track.sample(s)
    v.recover(s)
    car.position.set(p.x,p.y,p.z);car.rotation.set(0,-p.heading,0)
    let last
    for(const elevation of [-5,4,30,80])for(let angle=0;angle<=360;angle+=2){
      Object.assign(shot,{angle,elevation})
      shot.place(camera,car,v,w)
      const e=inTunnel(camera.position,s)
      if(e.t)assert.ok(Math.abs(e.side)<bore.half&&e.up>.1&&e.up<crown,`${s} ${angle} ${elevation}: ${e.side.toFixed(1)} ${e.up.toFixed(1)}`)
      if(angle)assert.ok(last.distanceTo(camera.position)<.9,`jump of ${last.distanceTo(camera.position).toFixed(1)} m at ${s} ${angle} ${elevation}`)
      last=camera.position.clone()
    }
  }
})
test('a car that is put back on the road touches nothing and stands on the road',()=>{
  for(let s=0;s<track.length;s+=5){
    const v=new Vehicle(track,cars[0].dynamics,undefined,course)
    v.recover(s)
    collide(v)
    assert.equal(v.impactCount,0,`hit at ${s}`)
    for(let i=0;i<30;i++)v.advance({...neutralInput(),brake:1},settings,stepSize)
    assert.ok(v.impactCount===0&&Math.abs(v.offset)<1.5&&!v.excursion,`moved at ${s}`)
  }
})

const crest=dam.water+crestOver
const trees=[...w.beds.values()].flat()
// How far over a straight line of sight something reaches, or -Infinity.
function overSight(a,b){
  let most=-Infinity
  const dx=b.x-a.x,dz=b.z-a.z,length=Math.hypot(dx,dz)
  for(let d=12;d<length-9;d+=1.5){
    const u=d/length
    most=Math.max(most,w.ground(a.x+dx*u,a.z+dz*u)-(a.y+(b.y-a.y)*u))
  }
  for(const t of trees){
    const u=((t.x-a.x)*dx+(t.z-a.z)*dz)/length**2
    if(u<=0||u>=1||Math.abs((t.x-a.x)*dz-(t.z-a.z)*dx)/length>.3*t.width)continue
    most=Math.max(most,t.y+.92*t.h-(a.y+(b.y-a.y)*u))
  }
  return most
}
test('the monument stands on its rock and shows against the sky from the road over the dam',()=>{
  const foot=w.ground(summit.x,summit.z)
  assert.ok(Math.abs(foot-crest-summit.top)<1.5,`summit ${(foot-crest).toFixed(1)} m above the crest`)
  let seen=0,all=0
  for(let s=dam.from+20;s<dam.to-40;s+=6){
    const p=track.sample(s),eye={x:p.x,y:p.y+1.2,z:p.z}
    all++
    if(overSight(eye,{x:summit.x,y:crest+summit.top+9,z:summit.z})<0)seen++
  }
  assert.ok(seen/all>.95,`${seen} of ${all} points see it`)
})
test('the terrace, the tower and the platform are clear of rock, trees and spectators',()=>{
  for(let x=95;x<180;x+=1.5)for(let z=-418;z<-366;z+=1.5)if(terraceEdge(x,z)<-1)
    assert.ok(w.ground(x,z)<crest+terrace.top-.02,`rock through the terrace at ${x} ${z}`)
  for(let x=quay.rock+3.5;x<quay.edge;x+=1)for(let z=-490;z>quay.to+1;z-=1)
    assert.ok(w.ground(x,z)<crest-.1,`rock through the platform at ${x} ${z}`)
  const built=(x,z)=>terraceEdge(x,z)<0||Math.hypot(x-tower.x,z-tower.z)<3||x>quay.rock+1&&x<quay.edge&&z<-492&&z>quay.to
  for(const t of trees)assert.ok(!built(t.x,t.z),`tree at ${t.x.toFixed()} ${t.z.toFixed()}`)
  for(const g of crowdPlan(track,course).groups)for(const {x,z} of g.homes)assert.ok(!built(x,z),`spectator at ${x} ${z}`)
})

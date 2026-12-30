import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Vector3} from 'three'
import {stages,stagePoint} from '../src/stages.js'
import {cars} from '../src/cars/index.js'
import {Vehicle,neutralInput,stepSize} from '../src/physics.js'
import {collide} from '../src/scenery.js'
import {crowdPlan} from '../src/spectators.js'
import {Details} from '../src/world/core.js'
import {makeRoadside} from '../src/world/roadside.js'
import {sightLines} from '../src/world/linesOfSight.js'
import {chimneySmoke} from '../src/world/winter/chimneySmoke.js'
import {zones,within,signedArea} from '../src/world/sighisoara/town.js'
import {stag} from '../src/world/sighisoara/trimmings.js'
import {build} from './stageWorld.js'

const track=stages.find(t=>t.winter),w=build(track,false)
w.lampUniforms={rainClock:{value:0}};w.details=new Details(w)
makeRoadside(w)
w.details.finish()
const {town,houses,course}=w,dacia=cars[0].dynamics
const seen=sightLines(w)
const passage=(s,more=0)=>track.passages.some(p=>s>p.from-more&&s<p.to+more)

test('the mapped town names its source and holds every house as a sound outline',()=>{
  const raw=JSON.parse(readFileSync(new URL('../public/topography/sighisoara-town.json',import.meta.url)))
  assert.match(raw.license,/© OpenStreetMap contributors, Open Database License 1\.0/)
  assert.ok(town.buildings.length>2500,town.buildings.length)
  for(const b of town.buildings){
    assert.ok(b.ring.length>=3&&signedArea(b.ring)>0,`outline ${b.id}`)
    assert.ok(b.ring.flat().every(Number.isFinite),`outline ${b.id}`)
  }
  assert.ok(houses.filter(h=>h.d<60).length>450)
})
test('no house stands in the road except where the road passes under it',()=>{
  for(let s=-200;s<track.length+300;s+=1){
    if(passage(s,2.5))continue
    for(const d of [-1.25,0,1.25]){
      const p=stagePoint(track,s,d)
      for(const h of houses)if(Math.hypot(h.b.x-p.x,h.b.z-p.z)<h.b.r&&within(h.ring,p.x,p.z))assert.fail(`house ${h.b.id} covers ${s} ${d}`)
    }
  }
})
test('the snow beside the road starts at the road and has no steps in town',()=>{
  const half=track.width/2
  for(let s=-180;s<track.length+180;s+=3)for(const side of [-1,1]){
    if(passage(s,5))continue
    const road=stagePoint(track,s,side*half),edge=stagePoint(track,s,side*(half+.02))
    assert.ok(Math.abs(w.ground(edge.x,edge.z)-road.y)<.15,`${s} ${side}: ${(w.ground(edge.x,edge.z)-road.y).toFixed(3)}`)
    if(s<1900||s>3560)continue
    let last=null
    for(let d=half+.02;d<6;d+=.25){
      const q=stagePoint(track,s,side*d),y=w.ground(q.x,q.z)
      if(last!==null&&!houses.some(h=>Math.hypot(h.b.x-q.x,h.b.z-q.z)<h.b.r+1&&within(h.ring,q.x,q.z)))
        assert.ok(Math.abs(y-last)<.4,`${s} ${(side*d).toFixed(2)}: ${(y-last).toFixed(2)}`)
      last=y
    }
  }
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
    if(o)return {d,o}
  }
  return {d:Infinity}
}
test('along the street a car is stopped by what it can see, and by nothing else',()=>{
  const reach=7,h=.55,ghosts=[],holes=[]
  const runs=(list,s,side,what)=>{
    const last=list.at(-1)
    if(last?.side===side&&s-last.to<=1)last.to=s
    else list.push({side,from:s,to:s,what})
  }
  // The cloth banners at the start and the finish give way, as on every stage.
  for(const side of [-1,1])for(let s=24;s<track.length-16;s++){
    const ray=s=>{
      const q=track.sample(s)
      return d=>new Vector3(q.x+Math.cos(q.heading)*side*d,q.y+q.bank*side*d+h,q.z+Math.sin(q.heading)*side*d)
    }
    const at=ray(s)
    // Look no farther than the ground stays below the line of sight.
    let far=1
    while(far<reach&&w.ground(at(far+.5).x,at(far+.5).z)<at(far+.5).y-.15)far+=.5
    const {d,o}=firstSolid(s,side,h,far)
    // A door or a shop window stands a little way back in its wall.
    if(o?.material==='stone'&&d+.5<far&&![s,s-.2,s+.2].some(s=>seen(ray(s)(0),ray(s)(d+.5))))runs(ghosts,s,side,d.toFixed(2))
    // Loose snow may lie on top of what stops the car.
    if(seen(at(0),at(Math.min(far,d-.5,firstSolid(s,side,.3,far).d))))runs(holes,s,side,d.toFixed(2))
  }
  const list=r=>r.map(q=>`${q.from}-${q.to} ${q.side<0?'left':'right'} (${q.what})`).join(', ')
  assert.equal(list(ghosts),'','solid but not drawn')
  // A single metre is the end of a fence, a gate post or a road sign.
  assert.equal(list(holes.filter(q=>q.to>q.from)),'','drawn but not solid')
})
test('every solid wall near the road has its front where one is drawn',()=>{
  const ghosts=[]
  let fronts=0
  for(const o of course.objects){
    if(o.railFace!==3||o.material!=='stone'||w.nearest(o.x,o.z).d>12)continue
    const nx=o.si,nz=-o.co
    for(let u=.15-o.a;u<o.a-.1;u+=.5){
      const x=o.x+o.co*u+nx*o.b,z=o.z+o.si*u+nz*o.b
      const h=Math.max(w.ground(x+nx*.4,z+nz*.4),w.ground(x-nx*.1,z-nz*.1))+.55
      if(h>o.y+o.h)continue
      fronts++
      if(!seen(new Vector3(x+nx*.3,h,z+nz*.3),new Vector3(x-nx*.62,h,z-nz*.62)))ghosts.push(`${w.nearest(x,z).s.toFixed(0)} at ${w.nearest(x,z).lateral.toFixed(1)}`)
    }
  }
  assert.ok(fronts>7000,fronts)
  assert.deepEqual(ghosts,[])
})
test('every house wall that a car could reach is solid',()=>{
  // Ask the houses that stand there, not the map: some gave way to a landmark.
  const built=[...houses.map(h=>h.b),...w.landmarks]
  const covered=(h,x,z)=>built.some(b=>b!==h.b&&Math.hypot(b.x-x,b.z-z)<b.r+1&&within(b.ring,x,z))
  let walls=0
  for(const h of houses){
    if(h.d>140)continue
    for(const {wall} of h.walls){
      for(let u=.4;u<wall.length;u+=1.1){
        const p=wall.at(u,0,0),out=wall.at(u,0,.55)
        if(w.nearest(p[0],p[2]).d>140||wall.openings?.some(q=>q.open&&u>q.u0-.4&&u<q.u1+.4)||covered(h,out[0],out[2]))continue
        walls++
        const solid=(course.near(p[0],p[2])||[]).some(o=>{
          const x=p[0]-o.x,z=p[2]-o.z
          return Math.abs(x*o.co+z*o.si)<o.a+.12&&Math.abs(z*o.co-x*o.si)<o.b+.12
        })
        assert.ok(solid,`wall of ${h.b.id} at ${w.nearest(p[0],p[2]).s.toFixed(0)}, ${w.nearest(p[0],p[2]).lateral.toFixed(1)}`)
      }
    }
  }
  assert.ok(walls>12000,walls)
})
test('a wall with a neighbour against part of it is solid and has windows along the rest',()=>{
  const covered=(h,x,z)=>town.buildings.some(b=>b!==h.b&&Math.hypot(b.x-x,b.z-z)<b.r+1&&within(b.ring,x,z))
  let checked=0
  for(const h of houses){
    if(h.zone===zones.shed||h.d>12||!h.walls||h.tunnel)continue
    for(const {e,wall} of h.walls){
      if(!e.party||e.away>11||wall.length<1)continue
      let free=0
      for(let u=.4;u<wall.length-.3;u+=.5){
        const p=wall.at(u,0,.55),n=w.nearest(p[0],p[2])
        if(n.d>12||covered(h,p[0],p[2])){free=0;continue}
        checked++
        assert.ok(++free<4,`open stretch in the shared wall of ${h.b.id} at ${n.s.toFixed(0)}, ${n.lateral.toFixed(1)}`)
      }
    }
  }
  const corner=houses.find(h=>h.b.id===264050584),front=corner.walls.filter(q=>!q.e.party&&q.e.front>.6&&q.wall.length>8)
  assert.equal(front.length,1)
  assert.ok(front[0].wall.openings.filter(q=>q.sill).length>=4)
  assert.equal(corner.main,front[0].e)
  // Such a stretch only becomes the street front, which sets the roof, when
  // it is long enough to be one.
  for(const h of houses)if(h.main?.of)assert.ok(h.main.length>=6,`${h.b.id} faces the street with ${h.main.length.toFixed(1)} m`)
})
test('a house on a slope steps its base down the hill and has openings below its ground floor',()=>{
  let bases=0,tall=0,doors=0
  for(const h of houses)for(const {e,wall} of h.walls||[]){
    if(!wall.openings||e.party)continue
    for(const [a,b,top] of wall.skirt||[])for(const t of [.02,.25,.5,.75,.98]){
      bases++
      const u=a+(b-a)*t
      assert.ok(top-wall.ground(u)<1.35,`painted base of ${h.b.id} is ${(top-wall.ground(u)).toFixed(2)} m tall`)
    }
    let drop=0
    for(let u=0;u<=wall.length;u+=.5)drop=Math.max(drop,h.floor-wall.ground(u))
    if(drop<2.7||wall.length<3||h.style.garage)continue
    tall++
    const under=wall.openings.filter(q=>q.y0<h.floor-.9)
    assert.ok(under.length,`blank wall of ${drop.toFixed(1)} m under ${h.b.id}`)
    if(under.some(q=>q.gate))doors++
    // Nothing overlaps, and nothing opens into the hill.
    for(const q of under){
      assert.ok(q.y1<h.floor||q.gate||q.door,`${h.b.id}`)
      if(!q.gate&&!q.door)assert.ok(q.y0>Math.max(wall.ground(q.u0),wall.ground(q.u1))+.2,`${h.b.id}`)
      for(const o of wall.openings)if(o!==q)assert.ok(o.u1<=q.u0||o.u0>=q.u1||o.y1<=q.y0||o.y0>=q.y1,`openings of ${h.b.id} overlap`)
    }
  }
  assert.ok(bases>500&&tall>25&&doors>8,`${bases} ${tall} ${doors}`)
})
test('a car set back on the road touches nothing, in gateways too',()=>{
  const v=new Vehicle(track,dacia,undefined,course)
  for(let s=0;s<track.length;s+=.5){
    for(const d of [-.5,0,.5]){
      v.recover(s,d)
      collide(v)
      assert.ok(v.impactCount===0&&v.scrape===0&&Math.abs(v.offset-d)<1e-9,`${s} ${d}: ${v.contactSurface}`)
    }
  }
})
test('a car that slides into a wall stays on the street side of it',()=>{
  let hits=0
  for(const s of [2010,2240,2460,2900,3100,3190,3225,3330,3390,3450,3520,3640,3800])for(const side of [-1,1]){
    const v=new Vehicle(track,dacia,undefined,course)
    v.recover(s)
    v.u=13;v.yaw=side*.9
    for(let i=0;i<240;i++)v.advance(neutralInput(),{transmission:'automatic',sensitivity:1},stepSize)
    const p=v.field??stagePoint(track,v.s,v.offset)
    hits+=v.impactCount>0
    for(const h of houses)if(Math.hypot(h.b.x-p.x,h.b.z-p.z)<h.b.r&&within(h.ring,p.x,p.z)&&!passage(v.s,2))assert.fail(`${s} ${side}: inside ${h.b.id}`)
  }
  assert.ok(hits>=8,`${hits} impacts`)
})
test('a driver who does not turn ends up outside the houses, however wide the street',()=>{
  const inside=[],built=[...houses.filter(h=>!h.tunnel).map(h=>({id:h.b.id,x:h.b.x,z:h.b.z,r:h.b.r,ring:h.ring})),...w.landmarks]
  for(let s=1790;s<3745;s+=23){
    const v=new Vehicle(track,dacia,undefined,course)
    v.recover(s);v.u=15
    for(let i=0;i<120*6;i++){
      v.advance({...neutralInput(),gas:.6},{transmission:'automatic',sensitivity:1},stepSize)
      if(i%12||!v.field||passage(v.s,2))continue
      const p=v.field,h=built.find(h=>Math.hypot(h.x-p.x,h.z-p.z)<h.r&&within(h.ring,p.x,p.z))
      if(h){inside.push(`${s}: ${h.id}`);break}
    }
  }
  assert.equal(inside.join(', '),'')
})
test('front steps keep off the road',()=>{
  let flights=0
  for(const h of houses)for(const {wall} of h.walls||[])for(const q of wall.openings||[]){
    if(!q.door||!(q.step>.05))continue
    flights++
    const reach=.3*Math.max(1,Math.round(q.step/.17))+.1
    for(const u of [q.u0-.2,(q.u0+q.u1)/2,q.u1+.2]){
      const p=wall.at(u,0,reach),n=w.nearest(p[0],p[2])
      assert.ok(n.d>track.width/2+.2,`steps of ${h.b.id} at ${n.s.toFixed(0)} come to ${n.d.toFixed(2)} m from the middle`)
    }
  }
  assert.ok(flights>120,flights)
})
test('spectators stand out of doors where a driver can see them',()=>{
  const {groups,people}=crowdPlan(track,course)
  assert.ok(groups.length>=25&&people.length>=95,`${groups.length} groups, ${people.length} people`)
  for(const g of groups)for(const p of g.homes){
    assert.ok(!houses.some(h=>Math.hypot(h.b.x-p.x,h.b.z-p.z)<h.b.r&&within(h.ring,p.x,p.z)),`someone at ${g.s.toFixed(0)} is in a house`)
    const chest=new Vector3(p.x,p.y+1.2,p.z)
    let shown=false
    for(let s=Math.max(0,g.s-80);s<=Math.min(track.length,g.s+10)&&!shown;s+=5){
      const q=track.sample(s)
      shown=!seen(new Vector3(q.x,q.y+1.25,q.z),chest)
    }
    assert.ok(shown,`someone at ${g.s.toFixed(0)} ${g.side<0?'left':'right'} cannot be seen`)
  }
})
test('the painted corner stones of the Stag House run from the ground to the eaves, round the stag',()=>{
  const deer=houses.find(h=>h.b.id===240337344),y=deer.floor+deer.style.storeys[0]+.55,lines=[]
  const corner=end=>deer.walls.find(({wall})=>Math.hypot(wall[end][0]-190.5,wall[end][1]+1231.2)<1.2).wall
  const watch=wall=>Object.assign(Object.create(wall),{shape(){},flat:(u0,y0,u1,y1)=>lines.push({wall,y0,y1})})
  const left=corner('b'),right=corner('a'),pen={beam(){}}
  stag({o:pen,fine:pen},watch(left),watch(right),y,deer.eave)
  for(const wall of [left,right]){
    const mine=lines.filter(l=>l.wall===wall),foot=Math.min(...mine.map(l=>l.y0))-wall.ground(wall===left?wall.length-.3:.3)
    const gap=deer.eave-Math.max(...mine.map(l=>l.y1))
    assert.ok(mine.length>20,mine.length+' joints')
    assert.ok(foot>0&&foot<.6,foot.toFixed(2)+' m above the ground')
    assert.ok(gap>0&&gap<.4,gap.toFixed(2)+' m below the eaves')
    assert.ok(mine.every(l=>l.y1<y-.12||l.y0>y+2.35),'joints across the picture')
  }
})
test('nothing breaks loose whose picture cannot move with it',()=>{
  assert.deepEqual(course.objects.filter(o=>o.mass&&!o.parts?.length).map(o=>`${o.material} at ${w.nearest(o.x,o.z).s.toFixed(0)}`),[])
})
test('work on one house leaves the smoke over the others alone',()=>{
  const lit=chimneys=>{
    const vent=chimneySmoke({...w,chimneys,group:{add(){}}}).geometry.attributes.vent,found=new Set()
    for(let i=0;i<vent.count;i++)found.add([vent.getX(i),vent.getZ(i)].join())
    return found
  }
  const all=lit(w.chimneys),fewer=lit(w.chimneys.slice(1)),first=w.chimneys[0]
  all.delete([Math.fround(first.x),Math.fround(first.z)].join())
  assert.deepEqual([...fewer].sort(),[...all].sort())
  assert.ok(all.size>w.chimneys.length*.15&&all.size<w.chimneys.length*.4,`${all.size} of ${w.chimneys.length} chimneys smoke`)
})

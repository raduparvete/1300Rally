import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {stages} from '../src/stages.js'
import {gripSurface,isGravel,streetAt,surfaceKind} from '../src/surfaces.js'
import {rallyKey,recordKey} from '../src/timing.js'
import {itinerary,placeName} from '../src/itinerary.js'
import {liaisonLength} from '../src/liaison.js'
import {toLocal} from '../tools/sighisoara/frame.mjs'

const track=stages.find(t=>t.id==='sighisoara')
const mapped=JSON.parse(readFileSync(new URL('../tools/sighisoara/streets.json',import.meta.url))).map(([lon,lat])=>toLocal({lon,lat}))
const toLine=(x,z)=>{
  let best=Infinity
  for(let i=1;i<mapped.length;i++){
    const [ax,az]=mapped[i-1],[bx,bz]=mapped[i],dx=bx-ax,dz=bz-az
    const u=Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz||1)))
    best=Math.min(best,Math.hypot(x-ax-u*dx,z-az-u*dz))
  }
  return best
}

test('the winter stage joins the rally as its seventh road and leaves the other records alone',()=>{
  assert.equal(stages[6],track)
  assert.deepEqual([track.name,track.number,track.width,track.winter],['Sighișoara',7,5.2,true])
  assert.deepEqual(stages.slice(0,6).map(recordKey),['balea-r5','santa-r5','apuseni-r5','bicaz-r1','dobrogea-r1','transalpina-r1'])
  assert.equal(recordKey(track),'sighisoara-r1')
  assert.equal(rallyKey,'rally-r10')
})

test('the road follows the real streets from Breite, through the citadel and out along the main street',()=>{
  assert.ok(track.length>3700&&track.length<4050,`${track.length} m`)
  let previous=null,off=0
  for(const p of track.points){
    if(previous){
      assert.ok(Math.abs(Math.hypot(p.x-previous.x,p.z-previous.z)-1)<1e-6)
      const climb=p.y-previous.y
      assert.ok(climb>-.15&&climb<.12,`grade ${climb.toFixed(3)} at ${p.s}`)
    }
    assert.ok(Math.abs(p.curvature)<1/8,`radius ${(1/p.curvature).toFixed(1)} at ${p.s}`)
    if(toLine(p.x,p.z)>3)off++
    previous=p
  }
  // Hairpins are rounded to what a Dacia can steer. Nothing else moves.
  assert.ok(off<25,`${off} m away from the mapped streets`)
  // The road never crosses itself, though the hill road doubles back.
  for(let i=0;i<track.length;i+=3)for(let j=i+42;j<track.length;j+=3){
    const a=track.points[i],b=track.points[j]
    assert.ok(Math.hypot(a.x-b.x,a.z-b.z)>12,`${i} meets ${j}`)
  }
  assert.ok(Math.abs(track.startAltitude+track.points.at(-1).y-354)<2)
})

test('gravel ends at the edge of town, then asphalt, setts and river cobbles alternate',()=>{
  const kinds=[]
  for(let s=0;s<=track.length;s+=5){const k=surfaceKind(track,s);if(k!==kinds.at(-1))kinds.push(k)}
  assert.deepEqual(kinds,['gravel','asphalt','setts','cobbles','setts','asphalt'])
  assert.ok(isGravel(track,400)&&!isGravel(track,2000))
  assert.equal(gripSurface(track,3000),'asphalt')
  assert.equal(streetAt(track,3300),'Strada Turnului')
  assert.equal(streetAt(track,3190),'Piața Cetății')
})

test('the route passes the Tailors’ Tower before the Clock Tower, with room for a car in every gate',()=>{
  const names=track.passages.map(p=>p.name)
  assert.ok(names.indexOf('Tailors’ Tower')<names.indexOf('Clock Tower'))
  // Clock Tower and Tailors' Tower as mapped, in track metres.
  for(const [name,x,z] of [['Clock Tower',266,-1169],['Tailors’ Tower',98,-1275]]){
    const gate=track.passages.find(p=>p.name===name),p=track.sample((gate.from+gate.to)/2)
    assert.ok(Math.hypot(p.x-x,p.z-z)<14,`${name}: ${p.x.toFixed(0)}, ${p.z.toFixed(0)}`)
  }
  for(const gate of track.passages){
    assert.ok(gate.left>=1.7&&gate.right>=1.7&&gate.height>=3)
    for(let s=gate.from;s<=gate.to;s++)assert.ok(Math.abs(track.points[s].curvature)<1/12)
  }
})

test('pace notes are read from the finished road and cover every tight corner',()=>{
  let end=0
  for(const n of track.notes){
    assert.ok(n.s>=end,`${n.s} overlaps the note before it`)
    assert.ok(n.severity>=1&&n.severity<=6&&['left','right'].includes(n.dir))
    assert.equal(n.dir,n.delta>0?'right':'left')
    end=n.s+n.len
  }
  assert.ok(end<=track.length)
  const covered=s=>track.notes.some(n=>s>=n.s-4&&s<=n.s+n.len+4)
  for(let s=4;s<track.length-4;s++){
    // Tighter than 60 m for more than a car length.
    if([-3,-2,-1,0,1,2,3].every(k=>Math.abs(track.points[s+k]?.curvature)>1/60))assert.ok(covered(s),`no note at ${s}`)
  }
  assert.deepEqual(track.notes.filter(n=>n.hairpin).length,4)
})

test('the untimed roads continue the same streets, with no step or kink at the lines',()=>{
  for(const [from,to] of [[-liaisonLength-44,20],[track.length-20,track.length+liaisonLength+44]])for(let s=from;s<to;s++){
    const a=track.sample(s),b=track.sample(s+1)
    assert.ok(Math.abs(Math.hypot(b.x-a.x,b.z-a.z)-1)<.004,`spacing at ${s}`)
    assert.ok(Math.abs(b.y-a.y)<.16,`step at ${s}`)
    assert.ok(Math.abs(b.heading-a.heading)<.13,`kink at ${s}`)
  }
})

test('the stage card draws the whole route inside its frame',()=>{
  const card=itinerary(track)
  for(let s=0;s<=track.length;s+=20){
    const p=card.map(s)
    assert.ok(p.x>=0&&p.x<=420&&p.y>=0&&p.y<=70,`${s}: ${p.x}, ${p.y}`)
  }
  assert.match(placeName(card.location(0)),/^Start/)
  assert.equal(card.location(0).altitude,505)
})

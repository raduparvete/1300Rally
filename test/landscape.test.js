import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {driverInput} from '../tools/pilot.js'
import {stages} from '../src/stages.js'
import {Vehicle,neutralInput} from '../src/physics.js'
import {cars} from '../src/cars/index.js'
import {localWeather} from '../src/climate.js'
import {coverAt,roadWetness,damageSites} from '../src/surface.js'
import {makeCascade} from '../src/world/cascade.js'
import {makeLampRig} from '../src/world/lamps.js'
import {cascadeSound} from '../src/world/torrent.js'
import {railSections,vergeMaterial} from '../src/edges.js'
import {makeGround} from '../src/world/terrain.js'
import {reflectionLayer} from '../src/world/probe.js'
import {rangeSampler,mountainSampler} from '../src/world/relief.js'
import {makeGallery} from '../src/world/gallery.js'
import {tramway} from '../src/world/cableway.js'
import {readStones,makeStone} from '../src/world/stone.js'
import {Details,point} from '../src/world/core.js'
import {DropField} from '../src/cars/dacia1300/beads.js'
import {Matrix4,Vector3} from 'three'

const track=stages[0],spec=cars[0].dynamics
const file=name=>readFileSync(new URL('../public/topography/'+name+'.bin',import.meta.url))
const survey=rangeSampler(file('balea').buffer,track.startAltitude)
survey.land=file('balea-land')
survey.incise=mountainSampler(file('balea-relief').buffer)
const stones=readStones(file('stone').buffer)
test('local terrain measurements cover the Bâlea course and use the expected vertical datum',()=>{
  assert.throws(()=>mountainSampler(new ArrayBuffer(16)),/relief/)
  assert.equal(survey.incise(0,-4010),0)
  assert.equal(survey.incise(3072,-833),0)
  const cuts=[]
  for(let i=-16;i<=16;i++)for(let j=-16;j<=16;j++)cuts.push(survey.incise(100*i,100*j-840))
  assert.ok(cuts.every(x=>Number.isFinite(x)&&Math.abs(x)<=32))
  assert.ok(Math.max(...cuts)>12&&Math.min(...cuts)<-12)
  assert.equal(survey.land.byteLength,640*640*2)
  assert.equal(survey(0,-864)+track.startAltitude,1889.5)
  assert.equal(survey(0,0)+track.startAltitude,1731.875)
  assert.throws(()=>rangeSampler(new ArrayBuffer(16),0),/heights/)
  for(const p of track.points){
    assert.ok(Math.abs(survey(p.x,p.z)-p.y)<115)
    assert.ok(Math.abs(p.x)<3200&&Math.abs(p.z+864)<3200)
  }
  assert.equal(track.notes.filter(n=>n.hairpin).length,5)
  assert.equal(track.length,3296)
  assert.ok(track.recordsId!==track.id)
})

test('no slope, scanned bank or gallery pier breaks through the playable mountain road',()=>{
  const meshes=[]
  const w={track,alpine:true,forest:false,survey,put:m=>meshes.push(m),stones,climate:localWeather(track)}
  makeGround(w)
  const reflection=meshes.filter(m=>m.layers.isEnabled(reflectionLayer))
  assert.ok(reflection.length>0)
  for(const m of reflection){
    assert.ok(!m.layers.isEnabled(0)&&!m.castShadow)
    assert.ok(m.geometry.attributes.position.array.every(Number.isFinite))
    assert.ok(m.geometry.attributes.color.array.every(Number.isFinite))
  }
  const count=group=>group.reduce((n,m)=>n+m.geometry.index.count,0)
  assert.ok(count(reflection)<count(meshes)*.16)
  const {at,height,nodes}=tramway(w.ground)
  for(const [d,top] of nodes)assert.ok(Math.abs(height(d)-top)<1e-6)
  for(let d=-265;d<=545;d+=.25)for(const lateral of [-4.94,-2.14,2.14,4.94]){
    const q=at(d,height(d),lateral)
    assert.ok(q.y-5.73-w.ground(q.x,q.z)>8,'cable car clearance at '+d)
  }
  const [a,b]=track.gallery
  for(let s=0;s<track.length;s+=.5){
    const p=track.sample(s)
    for(const d of [-4.25,-3.8,-2,0,2,3.8,4.25]){
      const q=point(p,d)
      assert.ok(w.ground(q.x,q.z)<q.y-.025,'verge at '+s)
    }
    if(s>=a&&s<=b){
      const q=point(p,5.1)
      assert.ok(w.ground(q.x,q.z)<q.y-.05,'drain at '+s)
    }
  }
  w.details=new Details(w)
  meshes.length=0
  makeGallery(w)
  w.details.finish()
  const aperture=meshes.find(m=>m.name.includes('gallery'))
  assert.ok(aperture?.castShadow&&aperture?.receiveShadow)
  for(const m of meshes){
    const pos=m.geometry.attributes.position
    for(let i=0;i<pos.count;i++){
      const n=w.nearest(pos.getX(i),pos.getZ(i)),height=pos.getY(i)-n.y
      assert.ok(n.d>4.5||height>4.15)
    }
  }
  meshes.length=0
  assert.equal(stones.length,10)
  // Neither side of a switchback should produce the vertical edge of a
  // raised road tile. Check the fill and the cut beside each hairpin.
  for(const s of [569,613,846,1748,1802,1910,2050,2254]){
    const p=track.sample(s)
    for(const d of [-15,15]){
      const q=point(p,d)
      assert.ok(Math.abs(w.ground(q.x,q.z)-p.y)<14, 'Abrupt wall at '+s)
    }
  }
  for(const g of stones){
    assert.ok(g.norm.every(Number.isFinite)&&g.pos.every(x=>Number.isFinite(x)&&Math.abs(x)<=1))
    assert.ok(g.idx.every(x=>x<g.pos.length/3))
  }
  makeStone(w)
  const v=new Vector3(),matrix=new Matrix4()
  for(const m of meshes){
    const pos=m.geometry.attributes.position
    if(!m.isInstancedMesh){
      if(m.name==='Rock face'){
        const {normal}=m.geometry.attributes
        for(const i of m.geometry.index.array){
          if(!(v.fromBufferAttribute(normal,i).lengthSq()>.99))assert.fail('Unlit rock in wet-road reflections')
        }
      }
      for(let i=0;i<pos.count;i++){
        const n=w.nearest(pos.getX(i),pos.getZ(i))
        assert.ok(n.d>4.35||pos.getY(i)<n.y-.15)
      }
    }else{
      for(let i=0;i<m.count;i++){
        m.getMatrixAt(i,matrix)
        let buried=false
        for(let j=0;j<pos.count&&!buried;j++){
          v.fromBufferAttribute(pos,j).applyMatrix4(matrix)
          if(w.ground(v.x,v.z)>v.y)buried=true
        }
        assert.ok(buried,'floating rock')
      }
    }
  }
})

test('the gallery shelters each axle independently while the exposed edge stays damp',()=>{
  const wet=localWeather(track).wetness
  const [start,end]=track.gallery
  assert.equal(coverAt(track,start-4),0)
  assert.equal(coverAt(track,end+4),0)
  assert.equal(coverAt(stages[1],start+40),0)
  assert.ok(roadWetness(track,start+20,-4,wet)>roadWetness(track,start+20,0,wet))
  const v=new Vehicle(track,spec)
  v.recover(start)
  v.u=12
  v.advance(neutralInput())
  assert.ok(v.tyres[0].wet<v.tyres[1].wet)
  v.recover(start+40)
  v.u=12
  v.advance(neutralInput())
  assert.equal(v.view.cover,1)
  assert.ok(v.tyres.every(t=>t.wet<.2))
  assert.ok(damageSites(track,true).filter(h=>coverAt(track,h.s)===1).every(h=>h.level===-Infinity))
  const glass=new DropField()
  glass.advance(.84,0,0,0,0)
  const count=glass.drops.filter(d=>d.radius).length
  glass.advance(.84,.24,0,0,0,1)
  assert.ok(glass.drops.some(d=>d.radius))
  assert.ok(glass.drops.filter(d=>d.radius).length<=count)
  for(let i=1;i<=16;i++)glass.advance(.84,i,0,0,0,1)
  assert.ok(!glass.drops.some(d=>d.radius))
  glass.advance(.84,16.3,0,50,0,0)
  assert.ok(glass.drops.some(d=>d.radius))
  const w=v.wiper
  w.step(.8,17)
  assert.ok(w.running)
  w.step(6,17,1)
  assert.ok(!w.running&&Number.isInteger(w.turns))
})

test('the full course is traversable using tyre forces alone',()=>{
  for(const road of stages){
    const car=new Vehicle(road,spec)
    while(!car.finished&&car.time<(road.winter||road.hillclimb?500:300)){
      car.advance(driverInput(car))
    }
    assert.ok(car.finished,road.name)
    assert.equal(car.impactCount,0)
    assert.equal(car.splits.length,2)
  }
})

test('Bâlea cascades descend into the flume and stay clear of both guardrails',()=>{
  const models=[]
  const w={track,alpine:true,forest:false,survey,put:m=>models.push(m),stones,climate:localWeather(track)}
  w.details=new Details(w)
  makeLampRig(w)
  makeGround(w)
  const {rows,relative,clear}=w.cascade
  assert.ok(rows.length>1300)
  for(let i=1;i<rows.length;i++){
    const a=rows[i-1],b=rows[i]
    assert.ok(a.y>b.y&&b.time>a.time&&b.length>a.length)
    const {x,y,z}=b.center
    assert.ok(Math.abs(relative(x,z).cross)<.001)
    assert.ok(clear(x,z))
    if(b.u>6.5&&b.u<65)assert.ok(y>w.ground(x,z)+.38)
  }
  models.length=0
  makeCascade(w)
  w.details.finish()
  for(const name of ['Alpine torrent','White water','Spindrift'])assert.ok(models.some(m=>m.name===name))
  const matrix=new Matrix4(),pt=new Vector3()
  for(const m of models){
    const g=m.geometry
    assert.ok(g.index.array.every(v=>v<g.attributes.position.count))
    for(const att of Object.values(g.attributes))assert.ok(att.array.every(Number.isFinite))
    if(m.isInstancedMesh){
      for(let i=0;i<m.count;i++){
        m.getMatrixAt(i,matrix)
        pt.setFromMatrixPosition(matrix)
        assert.ok(w.nearest(pt.x,pt.z).d>track.width*.5+1.4)
        const channel=relative(pt.x,pt.z)
        if(channel?.grade>.85){
          const radius=Math.hypot(...matrix.elements.slice(0,3))
          assert.ok(Math.abs(channel.cross)>channel.width+.44+radius)
        }
        let seated=false
        const vertices=g.attributes.position
        for(let j=0;j<vertices.count&&!seated;j++){
          pt.fromBufferAttribute(vertices,j).applyMatrix4(matrix)
          seated=pt.y<=w.ground(pt.x,pt.z)
        }
        assert.ok(seated,'a cascade stone is ungrounded')
      }
    }else{
      const positions=g.attributes.position
      for(let i=0;i<positions.count;i+=3){
        pt.fromBufferAttribute(positions,i)
        assert.ok(w.nearest(pt.x,pt.z).d>track.width*.5+.45)
      }
    }
  }
  for(const side of [-1,1])for(let s=track.falls-11;s<track.falls+12;s++){
    assert.equal(vergeMaterial({s,track,rails:railSections(track)},side),'steel')
  }
})

test('the sound from the plunge pools crosses the listener on the bend and fades into the valley',()=>{
  const listen=(delta,yaw=0)=>cascadeSound({track,s:track.falls+delta,yaw})
  const enter=listen(-47),near=listen(-15),at=listen(0),back=listen(0,Math.PI)
  assert.ok(enter.left>enter.right&&near.right>near.left)
  assert.ok(at.right>2*at.left&&at.right>near.right&&at.right<1)
  assert.ok(Math.abs(back.right-at.left)<1e-6&&Math.abs(back.left-at.right)<1e-6)
  assert.deepEqual(listen(141),{left:0,right:0})
  assert.deepEqual(cascadeSound({s:track.falls,track:stages[1]}),{left:0,right:0})
})

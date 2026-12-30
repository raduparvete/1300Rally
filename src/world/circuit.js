import * as T from 'three'
import {barrierSteps} from './barriers.js'
import {Textiles,paintedCloth} from './textiles.js'
import {hayBarrier,strawMaterial} from './straw.js'
import {tagged,bindParts} from './propMotion.js'
import {receiveLamps} from './lamps.js'
import {waterLayer} from './wetMirror.js'
import {compactPasses} from '../compactPasses.js'
import {makeWorks} from './works.js'
import {oilfield} from './oilfield.js'
import {compactHardware,dressYard} from './yard.js'
import {industrialRanges} from './industrialRanges.js'
import {color,point,random,geometry,TAU} from './core.js'

const V=T.Vector3,up=new V(0,1,0)
const shoulder=(w,s,d)=>{
  const q=point(w.track.sample(s),d)
  q.y=w.ground(q.x,q.z)
  return q
}

// One illuminated start bridge serves all the laps. The reds follow the
// actual countdown, so a standing start and its replay use the same time.
function timing(w,cloth){
  const {details:m,track}=w,beam=track.width/2+1.66
  const black=0x202426,silver=0x899093
  const at=(d,h,r=0)=>new V(d,h,-r)
  for(const side of [-1,1]){
    const d=side*beam
    const base=shoulder(w,0,d)
    w.course.post(base,.274,5.63,'steel')
    m.box(at(d,base.y+.143),.73,.46,.86,0,0x646665)
    for(const a of [-1,1])for(const b of [-1,1])
      m.beam(at(d+a*.202,base.y,b*.226),at(d+a*.202,5.49,b*.226),.063,.063,silver)
    for(let i=0;i<9;i++){
      const y=.6*i,r=i%2?.226:-.226
      m.beam(at(d+.204,y,r),at(d+.204,y+.6,-r),.039,.039,silver)
      m.beam(at(d-.204,y,-r),at(d-.204,y+.6,r),.039,.039,silver)
      m.beam(at(d-.202,y,.226),at(d+.202,y+.6,.226),.043,.043,silver)
      m.box(at(d,y+.6),.452,.044,.48,0,black)
    }
    // Striped compression pads around the legs.
    for(let i=0;i<5;i++)m.box(at(d,.32+i*.237),.563,.236,.591,0,i%2?0xd4cbb3:0x9e2619)
    m.beam(at(d,4.96),at(d,6.8),.044,.044,silver)
    cloth.put('flag',at(d,5.76),at(d-1.6,5.76,.69),1,
      {cols:27,rows:8,luff:.11,motion:.34,fly:true,sag:.16})
    for(const z of [-.22,.22])m.beam(at(-beam,side*.3+4.91,z),at(beam,side*.3+4.91,z),.075,.075,black)
  }
  for(let i=0;i<19;i++){
    const x=-beam+i*beam*2/19,y=4.91+(i%2?.3:-.3)
    m.beam(at(x,y,.205),at(x+beam*2/19,9.82-y,.205),.04,.04,silver)
  }
  cloth.put('start',at(.22-beam,4.32,-.29),at(beam-.22,4.32,-.29),1.27,
    {cols:93,rows:8,luff:.02,motion:.021,sag:.06})
  const lights=new T.InstancedMesh(new T.SphereGeometry(1,16,10),new T.MeshBasicMaterial({toneMapped:false}),5)
  lights.name='Starting lights'
  m.box(at(0,3.98,-.145),2.72,.594,.295,0,black)
  m.box(at(0,4.26,-.32),2.79,.059,.19,0,0x4c5353)
  for(let i=0;i<5;i++){
    const d=(i-2)*.505
    m.box(at(d,3.98,-.304),.451,.448,.057,0,0x080c0e)
    lights.setMatrixAt(i,new T.Matrix4().makeScale(.178,.178,.073).setPosition(at(d,3.98,-.344)))
  }
  lights.layers.enable(waterLayer)
  lights.computeBoundingSphere()
  w.put(lights,182)
  const dark=color(0x30191a),red=color(0xff2e11,2.4),green=color(0x35fe67,1.81)
  let state
  const update=({countdown,time})=>{
    const n=countdown>0?Math.min(5,Math.ceil(5-countdown*5/3+.001)):time>0&&time<3?6:0
    if(n===state)return
    state=n
    for(let i=0;i<5;i++)lights.setColorAt(i,n===6?green:i<n?red:dark)
    lights.instanceColor.needsUpdate=true
  }
  update({})
  return update
}

// Each section is a separate breakaway advertising board. Keep the
// printing and both timber supports attached when the car knocks it over.
function fences(w,ink){
  const {track,details:m}=w,signs=new Textiles(w,ink,471),parts={}
  const rows=w.gravel?
    [[-29,-1,7],[-25,1,6],[4,-1,5],[5,1,6],[203,1,3],[451,-1,5],[611,-1,4],[862,1,4]]:
    [[-29,-1,7],[-29,1,7],[4,-1,7],[4,1,7],[235,-1,4],[462,1,3],[626,-1,4],[852,-1,5]]
  for(const [s,k,count] of rows){
    const offset=k*(track.width*.5+1.935)
    for(let i=0;i<count;i++){
      const station=s+3.68*i
      const a=shoulder(w,station,offset),b=shoulder(w,station+3.62,offset)
      const part=m.active=w.course.panel(a,b,1.04,21,487)
      const back=point({...track.sample(station+1.83),x:0,y:0,z:0,bank:0},k*.12)
      for(const pin of [a,b]){
        const q=pin.clone().lerp(pin===a?b:a,.084).add(back)
        m.beam(q.clone().addScaledVector(up,-.18),q.clone().addScaledVector(up,1.11),.067,.083,0x916945)
      }
      for(const h of [.31,.929])m.beam(a.clone().add(back).addScaledVector(up,h),
        b.clone().add(back).addScaledVector(up,h),.077,.091,0x6a5137)
      const first=signs.pos.length
      a.y+=.187;b.y+=.187
      signs.put((i+(k>0?0:1))%3?'dacia':'route',k>0?a:b,k>0?b:a,.862,{cols:4,rows:2,plain:true})
      tagged(parts,part,first,signs.pos.length)
      m.active=null
    }
  }
  const mesh=signs.bake()
  mesh.name='Breakaway timber boards'
  bindParts(mesh,parts)
}

function chevrons(w){
  const {track,details:m}=w
  // Station, intended turn and number of progressive boards.
  const groups=w.gravel?[[81,-1,4],[223,1,3],[328,-1,5],[548,1,5],[687,-1,4],[916,-1,4]]:
    [[97,1,4],[258,1,3],[346,-1,4],[539,1,6],[761,1,4],[986,1,4]]
  for(const [s,turn,count] of groups)for(let i=0;i<count;i++){
    const station=s+10.5*i,frame=track.sample(station)
    const q=shoulder(w,station,-turn*(track.width/2+2.18))
    const heading=frame.heading-.49*turn
    const at=(d,h,z=0)=>point({...q,heading},d*turn,h,z)
    m.active=w.course.post(q,.064,1.83,'sign',10.7,332)
    m.active.faceWidth=.872
    m.active.heading=heading
    m.box(at(0,.841),.067,1.884,.067,heading,0x616d70)
    m.box(at(0,1.37),.872,.886,.063,heading,0x393e3d)
    m.box(at(0,1.37,-.039),.816,.83,.021,heading,w.gravel?0xf9cd3a:0xebdfcc)
    for(const dy of [-1,1]){
      m.face(at(.022,1.37,-.052),at(.309,1.37,-.052),at(-.032,1.37+.41*dy,-.052),
        at(-.313,1.37+.41*dy,-.052),w.gravel?0x181615:0xb4241c)
      m.box(at(-.29,1.37+dy*.3,-.056),.023,.022,.018,heading,0x3e3a34)
    }
    m.active=null
    w.sightLines.push({x:q.x,z:q.z,heading,width:.92})
  }
}

// One independently culled line of truck tyres per apex. A tied stack
// moves as a single projectile, so only its top and bottom have exposed
// beads. Link the intermediate shoulders and run one bore through the lot.
function tyres(w){
  const rows=[],rand=random(903135),{track}=w
  const mat=new T.MeshStandardMaterial({roughness:.714,side:T.DoubleSide,vertexColors:true})
  mat.onBeforeCompile=shader=>receiveLamps(shader,w)
  const rings=[[.187,.006,.37],[.271,.002,.61],[.319,.024,.84],[.333,.047,.75],
    [.333,.151,.91],[.315,.178,1],[.262,.198,1.18],[.187,.187,.72],[.18,.136,.33],[.187,.006,.22]]
  const circle=Array.from({length:16},(_,i)=>[Math.cos(TAU*i/15),Math.sin(TAU*i/15)])
  function skin(indices,profile,step){
    for(let a=0;a<15;a+=step){
      const b=Math.min(a+step,15)
      for(let j=1;j<profile.length;j++){
        const x=profile[j-1],y=profile[j]
        indices.push(a+x,b+x,b+y,b+y,a+y,a+x)
      }
    }
  }
  for(const [s,side,n] of [[121,1,6],[183,1,5],[266,1,6],[361,-1,7],[550,1,7],[583,1,5],[809,1,6],[1012,1,8]]){
    const p=[],col=[],idx=[],low=[],batch={}
    for(let i=0;i<n;i++){
      const at=s+i*.91,d=side*(track.width*.5+.67+rand()*.122)
      const q=shoulder(w,at,d),layers=i===0||i===n-1?3:4
      const part=w.course.post(q,.333,.195*layers,'bale',layers*9.1,247)
      const first=p.length,near=[],far=[]
      let bore
      for(let j=0;j<layers;j++){
        const shade=color(j===1||j===3?(i%4<2?0xb5311b:0xecdfc6):0x2d3030,.55+rand()*.48)
        const ox=rand()*.043,oz=rand()*.043
        // Sample a fixed wear pattern per tyre so skipping a buried ring
        // cannot change the random offsets of the next stack or collider.
        const wear=Array.from({length:circle.length*rings.length},()=>.72+rand()*.35)
        function ring(k){
          const start=p.length/3,[r,y,tone]=rings[k]
          const ao=tone*(j===0?.65+y*1.6:1)*(k>4&&j!==layers-1?.46:1)
          for(let l=0;l<circle.length;l++){
            const [co,si]=circle[l],v=ao*wear[l*rings.length+k]
            p.push(q.x+ox+co*r,q.y-.029+j*.195+y,q.z+oz+si*r)
            col.push(shade.r*v,shade.g*v,shade.b*v)
          }
          return start
        }
        if(!j){near.push(ring(0),ring(1));far.push(near[0]);bore=ring(9)}
        for(let k=2;k<=6;k++){
          const rim=ring(k)
          near.push(rim)
          if(k===3||k===4||k===6)far.push(rim)
        }
        if(j===layers-1){const bead=ring(7);near.push(bead,ring(8));far.push(bead)}
      }
      near.push(bore)
      far.push(bore)
      skin(idx,near,1)
      skin(low,far,2)
      tagged(batch,part,first,p.length)
    }
    const g=geometry(p,idx,col)
    g.setIndex(idx.concat(low))
    Object.assign(g.userData,{near:idx.length,distant:low.length})
    g.setDrawRange(0,idx.length)
    const tyreWall=new T.Mesh(g,mat)
    bindParts(tyreWall,batch)
    tyreWall.name='Tyre stacks'
    tyreWall.castShadow=tyreWall.receiveShadow=true
    tyreWall.layers.enable(waterLayer)
    compactPasses(tyreWall)
    rows.push(g)
    w.put(tyreWall,338,true,95)
  }
  return camera=>{
    if(!camera)return
    // At this projected size the largest change in the tyre profile
    // occupies less than a pixel at 1080p. Keep zoom shots detailed.
    const zoom=camera.projectionMatrix.elements[5]
    for(const g of rows){
      const reach=(g.drawRange.start?20:22)*zoom
      const far=g.boundingSphere.center.distanceToSquared(camera.position)>reach*reach
      if(far===!!g.drawRange.start)continue
      const {near,distant}=g.userData
      g.setDrawRange(far?near:0,far?distant:near)
    }
  }
}

function bales(w){
  const {track}=w,straw=strawMaterial(w)
  const groups=w.gravel?[[83,-1,4],[212,1,4],[326,-1,5],[452,1,3],[478,1,2],
    [569,1,5],[701,-1,4],[815,-1,3],[931,-1,4]]:[]
  for(const [start,side,count] of [[-2.75,1,2],[-2.75,-1,2],...groups]){
    const pieces=hayBarrier(w,straw,start)
    for(let i=0;i<count;i++){
      const s=start+i*(start<0?1.12:1.47)
      pieces.stack(track.sample(s),side*(track.width*.5+(start<0?1.51:.62)),i||start<0?2:1,side*.064)
    }
    pieces.finish()
  }
}

export function* makeCircuit(w){
  makeWorks(w)
  const print=paintedCloth(w),cloth=new Textiles(w,print,371)
  yield
  const lights=timing(w,cloth)
  yield
  const pumps=w.gravel?oilfield(w,w.plots.sites):null
  yield
  cloth.bake()
  w.waveFlags=(s,time)=>cloth.update(time)
  yield
  fences(w,print)
  yield
  chevrons(w)
  yield
  bales(w)
  yield
  const rubber=w.gravel?null:tyres(w)
  yield
  yield* barrierSteps(w)
  yield
  dressYard(w)
  // The chimneys and roof trusses share a batch with small furniture.
  // Keep their skyline attached to the buildings in the wet mirror,
  // trimming the tiny ends of braces in the lower-resolution passes.
  yield
  const wet=w.climate.wetness>0||w.climate.dynamic
  w.details.finish((mesh,b)=>{
    mesh.name='Circuit • steelwork'
    if(wet)compactHardware(mesh,.005)
    industrialRanges(mesh,b.parts)
  },wet?Infinity:undefined)
  w.updateCircuit=(view,camera)=>{
    lights(view)
    pumps?.(view.rainClock||0)
    rubber?.(camera)
  }
}

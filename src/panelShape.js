import {Box3,Euler,Object3D,Quaternion,Vector3 as V} from 'three'
import {parts} from './parts.js'
import {samples} from './panelSamples.js'
import {panelFrame} from './roofDamage.js'
import {pressSamples} from './sheetMetal.js'
import {shellFor} from './cars/coachworks/profiles.js'
import {bracket,lidTurn} from './cars/dacia1300/attachments.js'
import {breakHinge} from './cars/dacia1300/breakProfile.js'

const fixture=new Object3D(),pivot=new V(),spring=new Quaternion()

// Adapt to the contact patches of the actual creased panel. A fixed
// direction stencil misses the raised middle of a broad face, especially
// on an inverted bonnet. Build a small inscribed convex hull once at
// release, spending each extra support on the largest unsampled bulge.
function supports(points,centre){
  const u=new V(),v=new V(),w=new V()
  function furthest(distance){
    let best=-Infinity,tip
    for(const p of points){
      const d=distance(p)
      if(d>best){best=d;tip=p}
    }
    return tip
  }
  // Start with a wide tetrahedron. Its centroid stays inside the hull.
  const a=furthest(p=>p.distanceToSquared(centre))
  const b=furthest(p=>p.distanceToSquared(a))
  u.subVectors(b,a)
  const c=furthest(p=>v.subVectors(p,a).cross(u).lengthSq())
  w.subVectors(c,a).cross(u)
  const d=furthest(p=>Math.abs(v.subVectors(p,a).dot(w)))
  const inside=new V().add(a).add(b).add(c).add(d).multiplyScalar(.25)
  const hull=[a,b,c,d],faces=[],horizon=new Set()
  function face(i,j,k){
    const p=hull[i]
    const normal=new V().crossVectors(u.subVectors(hull[j],p),v.subVectors(hull[k],p)).normalize()
    if(normal.dot(inside)>normal.dot(p))normal.negate()
    const offset=normal.dot(p)
    let top=offset,tip
    for(const t of points){
      const h=normal.dot(t)
      if(h>top){top=h;tip=t}
    }
    faces.push({i,j,k,normal,offset,tip,error:top-offset})
  }
  function edge(i,j){
    // Each index fits in 5 bits with our 26-contact budget.
    const id=i<j?i*32+j:j*32+i
    if(!horizon.delete(id))horizon.add(id)
  }
  face(0,1,2);face(0,1,3);face(0,2,3);face(1,2,3)
  while(hull.length<26){
    let worst=.002,next
    for(const f of faces)if(f.error>worst){worst=f.error;next=f.tip}
    if(!next)break
    // Remove the faces visible from this support. Edges shared by two
    // such faces cancel, leaving only the rim of the hole to stitch.
    horizon.clear()
    let n=0
    for(const f of faces){
      if(f.normal.dot(next)>f.offset+1e-9){
        edge(f.i,f.j);edge(f.j,f.k);edge(f.k,f.i)
      }else faces[n++]=f
    }
    faces.length=n
    const k=hull.push(next)-1
    for(const id of horizon)face(id>>5,id&31,k)
  }
  return hull.map(p=>p.sub(centre))
}

function mount(d,p,bit,pose,centre){
  const c=pose.condition
  if(bit===parts.front)bracket(fixture,c,0,c.frontHang)
  else if(bit===parts.back)bracket(fixture,c,1,c.backHang)
  else{
    const fore=bit===parts.bonnet
    if(fore)p?.bonnetHinge?pivot.set(0,p.bonnetHinge[1],p.bonnetHinge[0]):pivot.set(0,p?.bonnet[3]??.776,p?.bonnet[2]??-1.964)
    else if(p?.lidHinge)pivot.set(0,...p.lidHinge)
    else if(p)pivot.set(0,p.boot[2],p.boot[1])
    else if(d.estate)pivot.fromArray(breakHinge)
    else pivot.set(0,.912,1.493)
    const rear=bit===parts.boot||bit===parts.wing
    fixture.rotation.set(fore?lidTurn(p)*c.lid:rear?(d.pickup?1:-1)*Math.max(c.trunk,p?.lidProp||0):0,0,0)
    fixture.position.copy(pivot).sub(pivot.applyQuaternion(fixture.quaternion))
  }
  spring.setFromEuler(new Euler(pose.pitch,0,-pose.roll))
  centre.applyQuaternion(fixture.quaternion).add(fixture.position)
  centre.y-=.442
  centre.applyQuaternion(spring)
  centre.y+=.442+pose.heave
  return fixture.quaternion.clone().premultiply(spring)
}

export function panelShape(d,k,bit){
  const family=d.loads?.key,profile=shellFor({family,raid:d.raid,wild:d.wild})
  const shape=samples[family]||samples.standard
  const side=bit===parts.left?-1:bit===parts.right?1:0
  const frame=panelFrame(profile,d.estate,d.battle)
  const points=[],box=new Box3()
  function add(name,steel=false){
    const battle=d.battle&&(name==='boot'?shape.battleBoot:name==='front'?shape.battleFront:null)
    const src=battle||(d.raid&&samples.raid[name])||samples[d.wild]?.[name]||shape[name]||samples.standard[name]
    // Keep asymmetric fittings such as the tow eyes and offset vents
    // on the side where they're actually bolted to the panel.
    const mirror=name==='wing'||(family!=='m461'&&(name==='bonnet'||name==='boot'))
    const rest=[]
    for(let i=0;i<src.length;i+=3){
      const x=src[i]*.001,y=src[i+1]*.001,z=src[i+2]*.001
      rest.push((side||1)*x,y,z)
      if(mirror&&x!==0)rest.push(-x,y,z)
    }
    const a=pressSamples(rest,k.pose.condition.strikes,steel?.74:1,steel?null:frame)
    for(let i=0;i<a.length;i+=3){
      const point=new V().fromArray(a,i)
      box.expandByPoint(point)
      points.push(point)
    }
  }
  if(bit===parts.front){add('front');if(d.battle)add('push',true)}
  else if(bit===parts.back){add('back');if(d.battle)add('guard',true)}
  else if(bit===parts.bonnet){add('bonnet');if(d.battle)add('vents')}
  else if(bit===parts.boot)add('boot')
  else if(bit===parts.wing)add('wing')
  else add('sill',true)
  const centre=box.getCenter(new V()),half=box.getSize(new V()).multiplyScalar(.5)
  const contacts=supports(points,centre)
  half.max(new V(.025,.025,.025))
  const attitude=mount(d,profile,bit,k.pose,centre)
  return {centre,half,attitude,contacts}
}

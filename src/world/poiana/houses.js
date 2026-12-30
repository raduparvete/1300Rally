import {finish,shade} from '../climb/building.js'
import {buildHouse,levelSite,plotTown} from '../sighisoara/houses.js'
import {gableProfile,layRoof,planRoof} from '../sighisoara/roofs.js'
import {Wall} from '../sighisoara/facade.js'
import {closest,signedArea,zones} from '../sighisoara/town.js'
import {random} from '../core.js'
import {byHand} from './sites.js'

// The road runs closer to some houses here than the real one, because its
// corners were eased. Move those back, and leave out the one that is in the way.
const room=5.9
function clearOfRoad(w,b){
  const ring=b.ring.map(p=>p.slice())
  for(let turn=0;turn<12;turn++){
    let best=Infinity,at
    for(let i=0;i<ring.length;i++){
      const a=ring[i],c=ring[(i+1)%ring.length],n=Math.max(1,Math.ceil(Math.hypot(a[0]-c[0],a[1]-c[1])/1.5))
      for(let j=0;j<n;j++){const x=a[0]+(c[0]-a[0])*j/n,z=a[1]+(c[1]-a[1])*j/n,q=w.nearest(x,z);if(q.d<best){best=q.d;at={x,z,q}}}
    }
    if(best>=room)return turn?{...b,ring,x:b.x+ring[0][0]-b.ring[0][0],z:b.z+ring[0][1]-b.ring[0][1]}:b
    const p=w.track.sample(at.q.s),dx=b.x-p.x,dz=b.z-p.z,side=Math.sign(dx*Math.cos(p.heading)+dz*Math.sin(p.heading))
    const go=room-best+.05
    if(best<.6)return null
    for(const v of ring){v[0]+=side*Math.cos(p.heading)*go;v[1]+=side*Math.sin(p.heading)*go}
    if(Math.hypot(ring[0][0]-b.ring[0][0],ring[0][1]-b.ring[0][1])>4.5)return null
  }
  return null
}
// Sorts the mapped houses once: which are beside the road, which stand in the
// town below, and which were left out. The ground and the trees ask it too.
export function sortTown(w){
  if(w.quarter)return w.quarter
  const near=[],far=[],line=[]
  for(let s=-240;s<=w.track.length+240;s+=12)line.push(w.track.sample(s))
  for(const b of w.survey.town.buildings){
    if(byHand.has(b.id))continue
    let d=Infinity
    for(const p of line)d=Math.min(d,(p.x-b.x)**2+(p.z-b.z)**2)
    d=Math.sqrt(d)-b.r
    if(d<40){const moved=clearOfRoad(w,b);if(moved)near.push(moved)}
    else if(d<135)near.push(b)
    else far.push({b,d})
  }
  return w.quarter={near,far}
}

const pick=(list,r)=>list[Math.floor(r*list.length)%list.length]
// Brașov as it looks from the hill: Saxon houses in lime colours under steep
// roofs, garden villas in white and cream, blocks in grey concrete.
const old=[0xc9ab68,0xc4964a,0xb98062,0xcbb27e,0xcdbd98,0x9fa078,0xb09c7c,0xcda35c,0xb0906c,0xbca889,0xc08d74,0xd2b877]
const villa=[0xd2c8b0,0xcdba8c,0xc7ab6c,0xd8cfba,0xbfa679,0xc3b69e,0xb8a88b,0xcdab68,0xc09a74,0xafb29c]
const block=[0xa39b8c,0xb0a48a,0x96918a,0xb39f78,0x9fa097]
const roofs=[.62,.7,.78,.86,.94,1.02]

export function* makeHouses(k,masses){
  const {w}=k,{near,far}=sortTown(w),{town}=w.survey
  // Beside the road every house has its doors, windows and gutters.
  const streets=town.streets.filter(({points})=>points.some(p=>w.nearest(p[0],p[1]).d<200))
  const view=Object.create(w,{town:{value:{...town,buildings:near,streets}}})
  const sites=w.houses=yield* plotTown(view)
  for(const site of sites){
    yield
    const {style,b,s,r}=site
    style.snow=-1
    if(site.zone===zones.house){
      style.wall=pick(villa,style.seed*7.3%1)
      // Above the town stand villas of two floors with rooms under the roof.
      if(b.area>95&&(s>880||style.seed>.45))Object.assign(style,{storeys:b.area>260&&style.seed>.4?[2.9,2.8,2.75]:[2.9,2.8],pitch:.72+.36*style.seed,plinth:style.seed>.5?0x8f887c:0x7c766d})
      if(s>1100&&style.seed>.58)style.roof=finish.tiles
      // The large houses by the road up here are hotels and pensions.
      if(b.area>430)Object.assign(style,{storeys:[3.1,2.9,2.9,2.8],wall:0xe6e1d4,pitch:.7,ends:'hip',window:[1.35,1.5],axis:2.9})
    }
    if(b.area>900&&s>1900&&s<2100)Object.assign(style,{storeys:[3.1,2.9,2.9,2.9],wall:0xe9e6dd,flat:true,pitch:.02,window:[2.1,1.7],axis:3.3,pane:finish.shop})
    buildHouse(view,k.o,k.fine,levelSite(view,site),k.sun)
  }
  yield
  let n=0
  for(const {b,d} of far){
    if(n++%24===0)yield
    farHouse(k,d<430?masses.middle:masses.far,b,d)
  }
}

// A house that is only seen from afar: walls with drawn windows, and a roof.
function farHouse(k,o,b,d){
  const r=random(Math.abs(b.id)%100003+17),{ring,zone,area}=b
  let low=Infinity,high=-Infinity
  for(const [x,z] of ring){const h=k.ground(x,z);low=Math.min(low,h);high=Math.max(high,h)}
  const seed=r(),flat=zone===zones.flats&&(b.levels>3||area>330||seed>.4)
  const storeys=b.levels||(zone===zones.old?(area>380?3:2):zone===zones.flats?(area>330?4:3):zone===zones.large?2+(area>700?1:0):zone===zones.shed?1:area>105&&seed>.35?2:1)
  const each=zone===zones.old?3.7:zone===zones.large?3.5:2.85
  const wall=zone===zones.old?pick(old,r()):flat||zone===zones.large?pick(block,r()):pick(villa,r()),tint=shade(wall,.86+.2*r())
  const floor=low+.45*(high-low)+.25,eave=floor+storeys*each+.35
  const style={pitch:flat?.03:zone===zones.old?.98+.3*r():zone===zones.large?.6+.2*r():.72+.34*r(),ends:r()<.5?'gable':r()<.45?'half':'hip',eaves:.4,verge:.25,
    roof:r()<.55?finish.scales:finish.tiles,tiles:shade(r()<.09?0x9b938c:0xffffff,pick(roofs,r())),soffit:0x5a4a3c,snow:-1,tallest:9.5}
  if(flat)Object.assign(style,{roof:finish.concrete,tiles:0x4d4b48,eaves:.05,ends:'hip'})
  const axis=2.5+.7*r(),here=[b.x,b.z]
  for(let i=0;i<ring.length;i++){
    const a=ring[i],c=ring[(i+1)%ring.length],l=Math.hypot(c[0]-a[0],c[1]-a[1])
    if(l<.3)continue
    const n=[(c[1]-a[1])/l,0,-(c[0]-a[0])/l],P=(p,y)=>[p[0],y,p[1]]
    if(floor-low>.1)o.face([P(a,low-.4),P(c,low-.4),P(c,floor),P(a,floor)],n,[[0,0],[l,0],[l,1],[0,1]],finish.plaster,shade(tint,.8),{h:1,decay:.3,at:here})
    const step=l/Math.max(1,Math.round(l/axis)),plain=l<2.2||zone===zones.shed
    if(plain)o.face([P(a,floor),P(c,floor),P(c,eave),P(a,eave)],n,[[0,0],[l,0],[l,3],[0,3]],finish.plaster,tint,{h:4,decay:.2,at:here})
    else o.face([P(a,floor),P(c,floor),P(c,eave),P(a,eave)],n,[[0,0],[l,0],[l,eave-floor],[0,eave-floor]],finish.facade,tint,{h:5,decay:seed,snow:(eave-floor)/storeys/8,glow:step/8,at:here})
  }
  if(flat){
    o.face(ring.map(p=>[p[0],eave+.05,p[1]]),[0,1,0],ring,finish.concrete,0x55524d,{h:9,decay:.5,at:here})
    if(area>150){const h=Math.atan2(ring[1][1]-ring[0][1],ring[1][0]-ring[0][0]);o.block([b.x,eave,b.z],4,2.2,3,h,finish.plaster,tint,{h:9,at:here})}
    return
  }
  let parts
  try{parts=planRoof(ring,eave,style,()=>({away:99}))}catch{return}
  layRoof(o,o,parts,style,{detail:0,seed,sun:k.sun})
  for(const part of parts)for(const e of part.edges){
    if(e.tag<0&&!e.closed||e.kind!=='gable'&&e.kind!=='half')continue
    const p=gableProfile(part,e,eave)
    if(p)new Wall(o,e.a,e.b,()=>eave-9,seed,o).shape(p,0,finish.plaster,tint,{decay:.2})
  }
  if(d<900&&zone!==zones.shed){
    const p=parts[0],t=(r()-.5)*.4*p.long,x=b.x+p.along[0]*t,z=b.z+p.along[1]*t
    o.block([x,p.ridge-1,z],.8,1.9,.55,Math.atan2(p.along[1],p.along[0]),finish.brick,0xe0cfc4,{h:9,at:here})
  }
}

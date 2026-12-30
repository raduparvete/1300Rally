import {TAU,clamp,color,mix,noise,point,random,smooth} from '../core.js'
import {bareTree,twigSheet} from '../winter/bareTrees.js'
import {closest,lookup,within} from './town.js'

// Winter trees along the stage: old oaks on the Breite, scrub and orchards
// on the slopes, fruit trees and spruces between the houses, limes in the
// parks, poplars by the river and leafless woods over the hills.
const cell=48,shrub=7
const kinds={spruce:[0,1,2],lime:[3,4],oak:[5,6],shrub:[7,14],ash:[8,9,13],orchard:[10,11],poplar:[12]}
export function winterModels(scans){
  const spruce=[8,9,10].map(i=>scans?.[i]?{...scans[i],atlas:0}:bareTree('ash',i))
  return [...spruce,bareTree('lime'),bareTree('lime',1),bareTree('oak'),bareTree('oak',1),bareTree('shrub'),bareTree('ash'),bareTree('ash',1),
    bareTree('orchard'),bareTree('orchard',1),bareTree('poplar'),bareTree('ash',2),bareTree('shrub',1)]
}

// How far the limbs of each model reach, by height and direction.
const bands=24,sectors=24
function limbs({wood,crown}){
  const out=new Float32Array(bands*sectors)
  for(const {position:p} of [wood.attributes,crown.attributes])for(let i=0;i<p.count;i++){
    const x=p.getX(i),z=p.getZ(i),k=clamp(Math.floor(p.getY(i)*bands),0,bands-1)*sectors+Math.floor((Math.atan2(z,x)/TAU+1)%1*sectors)%sectors
    out[k]=Math.max(out[k],Math.hypot(x,z))
  }
  return out
}

export function* winterStand(w){
  const {track,town}=w,half=track.width/2,r=random(51966),models=winterModels(w.trees),beds=new Map(),outer=[],spots=new Map()
  const land=w.survey.land,cover=(x,z,k=0)=>{
    const i=Math.round(x/10+319.5),j=Math.round((z+864)/10+319.5)
    return i<0||j<0||i>639||j>639?0:land[2*(i+640*j)+k]/255
  }
  const buildings=lookup([...town.buildings,...w.houses.filter(h=>h.b.id<0).map(h=>h.b)]),lanes=[]
  for(const {kind,width,points} of town.streets)for(let i=1;i<points.length;i++){
    const a=points[i-1],b=points[i]
    lanes.push({a,b,width:kind>2?Math.max(1.6,width):width,x:(a[0]+b[0])/2,z:(a[1]+b[1])/2,r:Math.hypot(a[0]-b[0],a[1]-b[1])/2})
  }
  const wet=[]
  for(const ring of town.water){
    const x=ring.reduce((s,p)=>s+p[0],0)/ring.length,z=ring.reduce((s,p)=>s+p[1],0)/ring.length
    wet.push({ring,x,z,r:Math.max(...ring.map(p=>Math.hypot(p[0]-x,p[1]-z)))})
  }
  const street=lookup(lanes),pools=lookup(wet),standing=lookup(w.standing??[])
  const gap=(ring,x,z)=>{
    if(within(ring,x,z))return -1
    let d=Infinity
    for(let i=0;i<ring.length;i++){const c=closest(ring[i],ring[(i+1)%ring.length],x,z);d=Math.min(d,Math.hypot(c.x-x,c.z-z))}
    return d
  }
  const walls=(x,z,reach)=>{let d=reach;for(const b of buildings(x,z,reach))if(Math.hypot(b.x-x,b.z-z)<b.r+d)d=Math.min(d,gap(b.ring,x,z));return d}
  const paved=(x,z)=>street(x,z,9).some(q=>{const c=closest(q.a,q.b,x,z);return Math.hypot(c.x-x,c.z-z)<q.width/2+1})
  const apart=(x,z,space)=>{
    const i=Math.floor(x/8),j=Math.floor(z/8),n=Math.ceil(space/8)
    for(let a=i-n;a<=i+n;a++)for(let b=j-n;b<=j+n;b++)
      if(spots.get(a*65536+b)?.some(q=>(q.x-x)**2+(q.z-z)**2<Math.min(space,q.space)**2))return false
    const k=i*65536+j
    if(!spots.has(k))spots.set(k,[])
    spots.get(k).push({x,z,space})
    return true
  }
  const along=[]
  for(let s=-240;s<=track.length+330;s+=24)along.push(track.sample(s))
  const reach=(x,z)=>{let d=Infinity;for(const p of along)d=Math.min(d,(p.x-x)**2+(p.z-z)**2);return Math.sqrt(d)}
  const pick=list=>list[Math.floor(r()*list.length)]
  // Boughs that a car would meet have to end beside the road.
  const spans=models.map(limbs)
  function overRoad(x,y,z,kind,h,width,depth,a,lean,road){
    // The road may climb or fall a little under the far side of a crown.
    const from=Math.max(0,Math.floor((road.y-.9-y)/h*bands)),to=Math.min(bands-1,Math.floor((road.y+3.3-y)/h*bands)),c=Math.cos(a),s=Math.sin(a)
    const tilt=Math.abs(lean)*h*(to+1)/bands
    for(let i=0;i<sectors;i++){
      let r=0
      for(let b=from;b<=to;b++)r=Math.max(r,spans[kind][b*sectors+i])
      if(!r)continue
      for(const t of [i,i+.5,i+1]){
        const u=r*width*Math.cos(t/sectors*TAU),v=r*depth*Math.sin(t/sectors*TAU)
        if(w.nearest(x+c*u+s*v,z-s*u+c*v).d<half+.15+tilt)return true
      }
    }
    return false
  }
  function plant(x,z,species,h,{wide=1,space=3,tint=1,walled=true}={}){
    const kind=pick(kinds[species]),shape=models[kind],lean=(r()-.5)*(species==='spruce'?.05:.13),a=TAU*r(),deep=.82+.36*r(),shade=.93+.13*r(),bark=.8+.5*r()
    let width=h*wide*(.88+.3*r())
    const near=w.farFromRoad(x,z)?null:w.nearest(x,z)
    if(near&&near.d<half+(h<3?1.25:1.9))return false
    // Fences and yard walls stand along the street here.
    if(near&&walled&&near.s>1420&&near.d<7.4)return false
    if(near&&w.control&&w.control.extent(near)<1.4)return false
    const crown=.5*width*shape.aspect
    if(walled&&walls(x,z,Math.min(9,.62*crown+1.2))<Math.min(8.9,.62*crown+1.1))return false
    if(standing(x,z,2).some(q=>Math.hypot(q.x-x,q.z-z)<q.r+.45))return false
    if(paved(x,z)||pools(x,z).some(p=>within(p.ring,x,z))||!apart(x,z,space))return false
    const y=w.ground(x,z)
    if(near&&near.d<half+.95*width)for(let i=0;overRoad(x,y,z,kind,h,width,width*deep,a,lean,near);i++){
      if(i>4)return false
      width*=.84
    }
    if(near&&near.d<30&&species!=='shrub')w.course?.post({x,y,z},clamp(h*(species==='oak'?.027:.0135),.06,.62),h*.8,'tree')
    if(near&&near.d<16&&shape.foot*h<2.4)w.course?.brush?.(x,z,y+shape.foot*h,y+h,.4*width*shape.aspect,true)
    const pigment=color(0xffffff,shade*tint)
    // Out of reach of the road a tree never needs its own limbs.
    if(!near&&reach(x,z)>230){
      if(species!=='shrub')outer.push({x,y:y-.2,z,h,width,kind,a:a/TAU,pigment})
      return true
    }
    const key=Math.floor(x/cell)*65536+Math.floor(z/cell)
    if(!beds.has(key))beds.set(key,[])
    beds.get(key).push({x,y:y-.03-.012*h,z,kind,h,width,depth:width*deep,lean,a,pigment,trunk:color(species==='spruce'?0xd8c6b4:0xd9d6cf,bark)})
    return true
  }
  const beside=(s,d)=>point(track.sample(s),d)

  // The nature reserve at the start: oaks several hundred years old, alone
  // or in pairs in open pasture.
  for(let i=0;i<240;i++){
    yield
    const q=beside(-236+600*r(),(r()<.5?-1:1)*(13+150*r()**1.2))
    if(cover(q.x,q.z)<.5&&r()<smooth(.3,.62,noise(q.x*.013,q.z*.013)))plant(q.x,q.z,'oak',12.5+8*r(),{wide:1.02+.2*r(),space:23})
  }
  // Young spruces fill the inside of the bend behind the start.
  for(let s=-164;s<-26;s+=1.15,yield)for(const d of [6.4,9.2,12.2,15.6]){
    const q=beside(s+1.1*(r()-.5),d+1.9*(r()-.5))
    plant(q.x,q.z,'spruce',5.4+6*r()*smooth(4,9,d),{wide:.98,space:2.1})
  }
  // Hedges, blackthorn and single trees where the fields meet the road.
  for(let s=-232;s<1790;s+=1.7,yield)for(const side of [-1,1]){
    const hedge=noise(s*.019+side*7.3,side*3.1),bushy=smooth(.47,.66,hedge+.16*noise(s*.11,side*9))
    if(r()<.6*bushy){
      const q=beside(s,side*(half+1.75+5.4*r()**1.5))
      plant(q.x,q.z,'shrub',1.1+2.6*r()*bushy,{wide:1.05+.35*r(),space:1.25})
    }
    if(r()<.045+.05*bushy){
      const q=beside(s,side*(half+3.4+8*r()))
      plant(q.x,q.z,r()<.55?'ash':r()<.7?'orchard':'spruce',6+7*r(),{space:5.5})
    }
  }
  // Scrub and old orchards on every slope too steep for a plough.
  const scan=function*(x0,z0,x1,z1,step,put){
    for(let x=x0;x<x1;x+=step,yield)for(let z=z0;z<z1;z+=step)put(x+step*r(),z+step*r())
  }
  yield* scan(-2300,-1650,960,300,8.6,(x,z)=>{
    const chance=r(),far=reach(x,z)
    if(far>400)return
    const wood=cover(x,z),built=w.builtUp(x,z)
    if(wood>.5){
      if(chance<.95)plant(x,z,r()<.76?'ash':r()<.4?'lime':r()<.6?'spruce':'oak',11+8*r(),{space:3.6})
      return
    }
    const fall=Math.hypot(w.survey(x+7,z)-w.survey(x-7,z),w.survey(x,z+7)-w.survey(x,z-7))/14
    if(built<.3){
      const grove=smooth(.42,.7,noise(x*.021+3,z*.019)+.22*noise(x*.083,z*.079)),steep=smooth(.13,.34,fall)
      if(chance<(mix(.34,.07,smooth(26,70,far))+.85*grove)*steep){
        if(r()<.5)plant(x,z,'shrub',1.6+2.4*r(),{wide:1.2,space:2.4})
        else plant(x,z,r()<.62?'ash':r()<.72?'orchard':'spruce',5+8*r(),{space:4.2})
      }
      return
    }
    // Yards and gardens. Fewer where the houses stand wall to wall.
    const open=1-smooth(.12,.46,density(x,z))
    if(chance<.30*open+.03){
      const t=r()
      if(t<.5)plant(x,z,'orchard',3.8+3.8*r(),{space:4.5})
      else if(t<.66)plant(x,z,'spruce',6+10*r(),{space:5})
      else if(t<.78)plant(x,z,'lime',9+6*r(),{space:7})
      else if(t<.9)plant(x,z,'ash',8+6*r(),{space:6})
      else plant(x,z,'shrub',1.4+1.6*r(),{space:2})
    }
  })
  function density(x,z){
    let area=0
    for(const b of buildings(x,z,24))if(Math.hypot(b.x-x,b.z-z)<27)area+=b.area
    return area/2290
  }
  // The old graveyard and the wooded crown of the hill round the church.
  for(let i=0;i<2600;i++){
    yield
    const t=TAU*r(),d=Math.sqrt(r()),x=8+158*d*Math.cos(t),z=-1040+142*d*Math.sin(t)
    // Paths, the school steps and a few clearings break up the wood.
    if(r()>smooth(.24,.44,noise(x*.031,z*.033)+.16*noise(x*.12,z*.11)-.12*smooth(.8,1,d)))continue
    const p=r()
    plant(x,z,p<.56?'ash':p<.76?'lime':p<.92?'spruce':'oak',9+10*r(),{space:4.7})
    if(r()<.22)plant(x+3*r(),z+3*r(),'shrub',1.5+2*r(),{space:2})
  }
  // Limes and chestnuts in the park on Piața Hermann Oberth, and the giant
  // on the west side of Piața Cetății.
  for(const [x,z] of parkTrees(w))plant(x,z,'lime',9+4*r(),{wide:1.05,space:4,walled:false})
  for(const [x,z,species,h,wide] of single)plant(x,z,species,h,{wide,space:2,walled:false})
  // Poplars and ash along the water.
  for(const {ring} of wet)for(let i=0;i<ring.length;i++){
    const a=ring[i],b=ring[(i+1)%ring.length],l=Math.hypot(b[0]-a[0],b[1]-a[1]),nx=(b[1]-a[1])/l,nz=-(b[0]-a[0])/l
    for(let u=4*r();u<l;u+=6+12*r())for(const side of [-1,1]){
      const out=side*(2.4+4*r()),x=a[0]+(b[0]-a[0])*u/l+nx*out,z=a[1]+(b[1]-a[1])*u/l+nz*out
      if(reach(x,z)<900&&!within(ring,x,z))plant(x,z,r()<.3?'poplar':r()<.6?'ash':'shrub',r()<.5?9+7*r():3+3*r(),{space:4})
    }
  }
  return {beds,models,cell,winter:true,twigs:twigSheet,stands:()=>farWoods(w,cover,reach,outer)}
}

// Single trees that belong to a place: [x, z, species, height, width].
// The giant and the young tree on Piața Cetății, then three slim spruces.
const single=[[201,-1264,'lime',15.5,1.3],[209,-1242,'lime',7.6,1.1],[312,-1360,'spruce',9,.5],[316.5,-1358.5,'spruce',8,.5],[321,-1357,'spruce',8.6,.5]]
// Rows along the edge of the park and on both sides of its paths.
function parkTrees({town:{park,streets}}){
  const list=[],row=(a,b,out,step,from)=>{
    const l=Math.hypot(b[0]-a[0],b[1]-a[1]),ex=(b[0]-a[0])/l,ez=(b[1]-a[1])/l
    for(let u=from;u<l-1;u+=step){
      const x=a[0]+ex*u-ez*out,z=a[1]+ez*u+ex*out
      if(within(park,x,z))list.push([x,z])
    }
  }
  for(let i=0;i<park.length;i++)for(const out of [3.1,-3.1])row(park[i],park[(i+1)%park.length],out,8.2,3)
  for(const {kind,width,points} of streets)if(kind===1&&width<3)for(let i=1;i<points.length;i++)for(const side of [-1,1])row(points[i-1],points[i],side*(width/2+2.5),8.6,2.2+side)
  return list
}

// Woods over the outer hills, fixed in place and drawn as flat cards.
function farWoods(w,cover,reach,outer){
  const r=random(90210),tiles=new Map(),span=368,n=40,step=span/n
  const tile=(i,j)=>{const k=i*65536+j;if(!tiles.has(k))tiles.set(k,[]);return tiles.get(k)}
  for(const t of outer)tile(Math.floor(t.x/span),Math.floor(t.z/span)).push(t)
  for(let i=-9;i<9;i++)for(let j=-11;j<7;j++){
    const x0=i*span,z0=j*span
    if(reach(x0+span/2,z0+span/2)>1390)continue
    for(let a=0;a<n;a++)for(let b=0;b<n;b++){
      const x=x0+(a+r())*step,z=z0+(b+r())*step,chance=r(),wood=smooth(.3,.62,cover(x,z)+.2*(noise(x*.05,z*.05)-.5))
      // Lines of trees stand between the old strip fields as well.
      const line=.05*smooth(.6,.8,noise(x*.017+9,z*.015))
      if(chance>Math.max(.92*wood,line*(1-w.builtUp(x,z))))continue
      const d=reach(x,z)
      if(d<(wood>.5?400:390)||d>1400)continue
      const t=r(),h=(wood>.4?11:7)+8*r(),kind=t<.14?Math.floor(3*r()):t<.24?5+Math.floor(2*r()):[8,9,13,3][Math.floor(4*r())]
      tile(i,j).push({x,y:w.ground(x,z)-.3,z,h,width:h*(.95+.4*r()),kind,a:r(),pigment:color(0xf2efee,.86+.22*r())})
    }
  }
  return [...tiles.values()]
}

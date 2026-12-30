import * as T from 'three'
import {color,geometry,point,random} from '../core.js'
import {paleMasonry,stoneBatch} from '../masonry.js'
import {reflectionLayer} from '../probe.js'
import {crestOver,summit} from './sites.js'

// The monument to the workers who built the dam: a man of welded steel plate
// on a tall plinth, who holds a bolt of lightning above his head. A model of
// its own, built plate by plate after photographs. Measures are in metres,
// seen from the front: to the right, up, and towards the viewer.
const plinth={half:1.8,foot:.6,top:7.1}

// Plates round a limb. Every ring is [share of the way, width, depth].
function limb(put,a,b,rings,tone=1,seed=1){
  const rng=random(seed*977),A=new T.Vector3(...a),axis=new T.Vector3(...b).sub(A)
  const across=new T.Vector3().crossVectors(axis,new T.Vector3(0,0,1)).normalize()
  const out=new T.Vector3().crossVectors(across,axis).normalize()
  const ring=([t,w,d],grow=1)=>[[-.5,.27],[0,.5],[.5,.27],[.5,-.27],[0,-.42],[-.5,-.27]].map(([x,z])=>
    A.clone().addScaledVector(axis,t).addScaledVector(across,x*w*grow).addScaledVector(out,z*d*grow))
  const length=axis.length()
  for(let i=1;i<rings.length;i++){
    const p=rings[i-1],q=rings[i],gap=.014/length
    // A dark joint shows between two shells of plate.
    const lo=ring([p[0]+gap,p[1],p[2]]),hi=ring([q[0]-gap,q[1],q[2]])
    for(let j=0;j<6;j++){
      const k=(j+1)%6,l=tone*(.72+.42*rng())
      put([lo[j],lo[k],hi[k],hi[j]],[l*.78,l*.78,l,l])
    }
    for(const cap of [lo,hi])for(const [a,b,c,d] of [[0,1,2,3],[3,4,5,0]])put([cap[a],cap[b],cap[c],cap[d]],tone*.5)
  }
  const first=ring(rings[0],.94),last=ring(rings.at(-1),.94)
  for(let j=0;j<6;j++)put([first[j],first[(j+1)%6],last[(j+1)%6],last[j]],.34)
}
function box(put,[x,y,z],[w,h,d],tone=1,lean=0){
  const co=Math.cos(lean),si=Math.sin(lean),c=[]
  for(let i=0;i<8;i++){
    const u=(i&1?.5:-.5)*w,v=(i&2?.5:-.5)*h
    c.push(new T.Vector3(x+u*co-v*si,y+u*si+v*co,z+(i&4?.5:-.5)*d))
  }
  for(const [a,b,e,f,l] of [[4,5,7,6,1],[1,0,2,3,.8],[0,4,6,2,.92],[5,1,3,7,.92],[6,7,3,2,1.06],[0,1,5,4,.6]])
    put([c[a],c[b],c[e],c[f]],tone*l)
}

function figure(w,f){
  const pos=[],col=[],uv=[],idx=[],steel=0xa9afb4
  const place=p=>point(f,-p.x,p.y,p.z)
  const plate=(corners,light,tone=steel)=>{
    const [a,b,,d]=corners,k=pos.length/3,wide=a.distanceTo(b),high=a.distanceTo(d),shift=k*.137
    corners.forEach((c,i)=>{
      const q=place(c),l=Array.isArray(light)?light[i]:light,h=color(tone,l)
      pos.push(q.x,q.y,q.z);col.push(h.r,h.g,h.b)
      uv.push(shift+(i===1||i===2?wide*.3:0),shift+(i>1?high*.3:0))
    })
    idx.push(k,k+1,k+2,k,k+2,k+3)
  }
  for(const k of [-1,1]){
    limb(plate,[k*.92,3.02,0],[k*1.27,0,k*.1],[[0,.80,.86],[.12,.86,.92],[.56,.68,.76],[1,.42,.56]],1,3+k)
    limb(plate,[k*.53,5.42,.02],[k*.9,3.12,.02],[[0,.80,.92],[.45,.92,1.02],[.8,.84,.94],[1,.72,.8]],1,8+k)
    // The pin of the knee.
    box(plate,[k*.95,3.08,.42],[.26,.26,.3],.8,.6)
    // Shoulder blades fold out like wings.
    limb(plate,[k*.52,7.12,-.12],[k*1.02,6.12,-.2],[[0,.5,.8],[.55,.86,.86],[1,.42,.5]],.95,13+k)
  }
  limb(plate,[0,4.82,0],[0,5.72,0],[[0,.3,.5],[.55,.96,.78],[1,.84,.72]],.92,21)
  limb(plate,[0,5.75,0],[0,6.78,0],[[0,.78,.68],[.3,.92,.8],[.33,.86,.74],[.64,1.04,.86],[.67,.98,.8],[1,1.16,.92]],.98,23)
  limb(plate,[0,6.8,0],[0,7.42,0],[[0,1.22,1.02],[.6,1.3,1.1],[1,1.08,.82]],1.04,25)
  limb(plate,[0,7.42,0],[0,7.72,.02],[[0,.5,.48],[1,.4,.46]],.8,27)
  limb(plate,[0,7.68,.05],[0,8.28,.05],[[0,.34,.5],[.26,.5,.66],[1,.56,.74]],.95,29)
  // Hair like a cap of dark plate.
  limb(plate,[0,8.24,.02],[0,8.64,-.02],[[0,.62,.8],[.6,.6,.8],[1,.38,.52]],.5,30)
  // Eyes in the shadow of the brow, nose and mouth.
  box(plate,[0,8.13,.33],[.44,.08,.1],.3)
  box(plate,[0,8.03,.41],[.09,.22,.1],.95)
  box(plate,[0,7.87,.35],[.2,.035,.06],.4)
  // Both arms rise in a V. The plates flare at the elbow.
  const arms=[[[-.66,7.12,0],[-1.3,8.24,.02],[-1.44,8.42,.02],[-2.03,9.42,.02]],[[.66,7.12,0],[1.06,8.32,.02],[1.12,8.5,.02],[1.66,9.55,.02]]]
  arms.forEach(([a,b,c,d],i)=>{
    limb(plate,a,b,[[0,.62,.66],[.3,.8,.86],[1,1.12,1.06]],1,33+i)
    limb(plate,b,c,[[0,.46,.5],[1,.46,.5]],.7,35+i)
    limb(plate,c,d,[[0,.86,.9],[.16,1.02,1.02],[1,.62,.66]],1,37+i)
    box(plate,[d[0]+(i?.04:-.03),d[1]+.27,.02],[.7,.5,.64],.96,i?-.12:.12)
    box(plate,[d[0]+(i?.04:-.03),d[1]+.4,.36],[.56,.22,.12],.8,i?-.12:.12)
  })
  // Two zigzag bars, one in each hand, meet over the head.
  const rust=0x4a3a30,y=9.7,bars=[
    [[-3.86,y+.16],[-3.05,y+.16],[-3.34,y-.22],[-.24,y+.02],[-.46,y+.33],[.96,y+.46]],
    [[-1.12,y-.42],[.24,y-.31],[0,y+.05],[3.14,y+.2],[2.9,y+.54],[3.62,y+.6]]]
  for(const [n,bar] of bars.entries())for(let i=1;i<bar.length;i++){
    const [ax,ay]=bar[i-1],[bx,by]=bar[i],l=Math.hypot(bx-ax,by-ay)
    box((c,g)=>plate(c,g,rust),[(ax+bx)/2,(ay+by)/2,n?.09:-.09],[l+.12,.15,.3],1,Math.atan2(by-ay,bx-ax))
  }
  const mat=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,metalness:.94,roughness:.72,
    roughnessMap:w.texture('/ground/concrete_layers_diff.ktx2'),envMapIntensity:1.25})
  const mesh=new T.Mesh(geometry(pos,idx,col,uv),mat)
  mesh.name='Vidraru • monument'
  mesh.castShadow=mesh.receiveShadow=true
  mesh.layers.enable(reflectionLayer)
  w.put(mesh,2600,true)
}

export function* makeMonument(w){
  const crest=w.track.dam.water+crestOver,base=crest+summit.top,m=w.details
  const f={x:summit.x,y:base,z:summit.z,heading:summit.heading,bank:0,slope:0},P=(u,y,v)=>point(f,u,y,v)
  const batch=stoneBatch(w,'Vidraru • plinth',71),rng=random(8817)
  const slab=(a,b,c,d,y,h,light,tone=0xc2c2be,scale=2.8)=>{
    const face=v=>[P(a,y,v),P(b,y,v),P(b,h,v),P(a,h,v)]
    batch.block(face(c),face(d),light,scale,tone)
  }
  // A long, low terrace of dark concrete with a wing on either side.
  const [wide,deep]=summit.half
  for(let u=-wide;u<wide-.1;u+=3.5){
    const l=.52+.2*rng()
    slab(u,u+3.47,deep-.42,deep,-4.5,1.35,l)
    slab(u-.04,u+3.5,deep-.52,deep+.1,1.35,1.52,l*1.35)
    slab(u,u+3.47,-deep,deep-.42,-1.4,.42,.8+.15*rng())
  }
  for(const k of [-1,1])slab(k*wide-.2,k*wide+.2,-deep,deep,-4.5,1.35,.56)
  // The plinth, cast in lifts, and the drips under its edge.
  const {half,foot,top}=plinth
  for(let i=0;i<4;i++){
    const y=foot-.4+(top-foot+.4)*i/4,h=foot-.4+(top-foot+.4)*(i+1)/4,l=.62+.1*i+.1*rng()
    slab(-half,half,-half,half,y,h-.02,l,0xb9bab8,2.3)
  }
  slab(-half-.06,half+.06,-half-.06,half+.06,top,top+.1,1.05,0xd0cabc)
  batch.finish(paleMasonry(w),1700,false)
  yield
  figure(w,{...f,y:base+top+.1})
  // Floodlights on arms, and the lightning conductor.
  for(const u of [-1,0,1]){
    const a=P(u*(half+.2),top-1.05,half*.6),b=P(u*(half+1.35),top-.95,half+.85+(u?0:.5))
    m.beam(a,b,.07,.07,0x6d3b2a)
    m.beam(b,b.clone().setY(b.y+.35),.06,.06,0x6d3b2a)
    m.box(b.clone().setY(b.y+.5),.58,.42,.34,f.heading,0x17191b)
  }
  const wire=[P(2.1,top+9.8,0),P(1.95,top+5,.1),P(1.78,top+.1,.2)]
  for(let i=1;i<wire.length;i++)m.beam(wire[i-1],wire[i],.025,.025,0x4a4c4e)
  m.beam(P(2.06,top+9.9,0),P(2.06,top+11,0),.03,.03,0x2b2c2d)
  yield
  path(w)
}

// Steps and a gravel path run from the terrace up to the monument.
const way=[[166,-404],[176.4,-404],[197.6,-409.9],[234,-402.1],[237.5,-404.3],[247,-389.4],[258.4,-389],[268,-398],[266.6,-409.5]]
function path(w){
  const batch=stoneBatch(w,'Vidraru • path',72),rng=random(441)
  for(let i=1;i<way.length;i++){
    const [ax,az]=way[i-1],[bx,bz]=way[i],l=Math.hypot(bx-ax,bz-az),n=Math.ceil(l/1.15),u=(bx-ax)/l,v=(bz-az)/l
    for(let k=0;k<n;k++){
      const a=k/n*l,b=(k+.94)/n*l,tone=.85+.35*rng()
      const q=(t,side)=>new T.Vector3(ax+u*t-v*side,0,az+v*t+u*side)
      const c=[q(a,-.75),q(b,-.75),q(b,.75),q(a,.75)],high=Math.max(...c.map(p=>w.ground(p.x,p.z)))+.05
      const low=c.map(p=>p.clone().setY(high-.6))
      c.forEach(p=>p.y=high)
      batch.quad(...c,tone,2,0xc4beb0)
      for(let j=0;j<4;j++)batch.quad(low[j],low[(j+1)%4],c[(j+1)%4],c[j],tone*.7,2,0xc4beb0)
    }
  }
  batch.finish(paleMasonry(w),320,false)
}

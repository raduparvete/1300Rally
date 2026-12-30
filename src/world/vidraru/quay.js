import * as T from 'three'
import {mix,random} from '../core.js'
import {paleMasonry,stoneBatch} from '../masonry.js'
import {crestOver,quay} from './sites.js'

// The platform at the west end of the dam. It runs on along the rock from the
// mouth of the tunnel: first behind a tall white wall, then on pillars over
// the lake to a second, closed tunnel.
const V=(x,y,z)=>new T.Vector3(x,y,z)
// The side of the lake, from the crest of the dam onwards.
const shore=[[-84.3,-450.8],[-80.1,-458.2],[-75.1,-465.2],[-69.1,-471.5],[-73.4,-478.4],[-79.6,-484.6],[quay.edge,-491],[quay.edge,quay.to]]
function edgeAt(z){
  for(let i=1;i<shore.length;i++){
    const [ax,az]=shore[i-1],[bx,bz]=shore[i]
    if(z<=az&&z>=bz)return mix(ax,bx,(z-az)/(bz-az||1))
  }
  return quay.edge
}

export function* makeQuay(w){
  const {water}=w.track.dam,y=water+crestOver-.05,m=w.details,rng=random(2207)
  const deck=stoneBatch(w,'Vidraru • west platform',91),wall=stoneBatch(w,'Vidraru • west wall',92)
  const box=(batch,x0,x1,z0,z1,y0,y1,light,tone=0xd8d3c6,scale=2.8)=>{
    const face=z=>[V(x0,y+y0,z),V(x1,y+y0,z),V(x1,y+y1,z),V(x0,y+y1,z)]
    batch.block(face(z0),face(z1),light,scale,tone)
  }
  // The floor, cast in bays, reaches into the rock on the far side.
  const inner=quay.rock-4.5
  for(let z=-453;z>quay.to-1;z-=4){
    const n=z-3.98,a=edgeAt(z),b=edgeAt(n),across=6
    // Nothing shows through the joints but the dark bed of the slab.
    deck.quad(V(inner,y-.04,z),V(a,y-.04,z),V(edgeAt(z-4),y-.04,z-4),V(inner,y-.04,z-4),.2,3.4,0x8f8d86)
    for(let i=0;i<across;i++){
      const u=i/across,v=(i+1)/across-.0015,l=.72+.22*rng()
      deck.quad(V(mix(inner,a,u),y,z),V(mix(inner,a,v),y,z),V(mix(inner,b,v),y,n),V(mix(inner,b,u),y,n),l,3.4,0xaeaca4)
    }
  }
  yield
  // Tall white wall, stained from every joint, down into the water.
  for(let i=4;i<shore.length;i++){
    const [ax,az]=shore[i-1],[bx,bz0]=shore[i],bz=Math.max(bz0,quay.solid),l=Math.hypot(bx-ax,bz-az),n=Math.max(1,Math.round(l/3.1))
    for(let k=0;k<n;k++){
      const p=V(mix(ax,bx,k/n),y,mix(az,bz,k/n)),q=V(mix(ax,bx,(k+1)/n),y,mix(az,bz,(k+1)/n)),tone=1.7+.4*rng()
      const at=(v,h)=>v.clone().setY(y+h)
      wall.quad(at(p,-5.6),at(q,-5.6),at(q,-.5),at(p,-.5),[tone*.6,tone*.68,tone,tone*.95],3.6,0xf2f1ec)
      wall.quad(at(p,-21),at(q,-21),at(q,-5.6),at(p,-5.6),.5,3.6,0xb9b6a8)
      parapet(wall,p,q,rng)
    }
  }
  // Deck on pillars.
  const {edge,solid,to}=quay
  box(wall,edge-13,edge+.05,solid+.4,solid-.5,-21,-.08,.7)
  for(let z=solid;z>to;z-=3.5){
    const e=Math.max(to,z-3.48)
    box(wall,edge-13,edge+.1,z,e,-1.25,-.08,1.02+.2*rng())
    parapet(wall,V(edge,y,z),V(edge,y,e),rng)
  }
  for(const z of [-545,-562]){
    box(wall,edge-1.5,edge-.4,z+.55,z-.55,-24,-1.25,.86)
    box(wall,edge-9,edge-7.9,z+.55,z-.55,-24,-1.25,.6)
    box(wall,edge-10,edge+.05,z+.5,z-.5,-2,-1.25,.8)
  }
  yield
  // The closed tunnel at the far end.
  const cx=-93.6,half=3.3,spring=3.4,rise=2.7,top=8.2,z=to+.9,right=edge+.15,left=cx-half-3.2
  const arch=x=>Math.abs(x)>=half?0:spring+rise*Math.sqrt(1-(x/half)**2)
  const cut=22
  for(let i=0;i<cut;i++){
    const a=left+(right-left)*i/cut,b=left+(right-left)*(i+1)/cut,lo=x=>arch(x-cx)
    wall.quad(V(a,y+lo(a),z),V(b,y+lo(b),z),V(b,y+top,z),V(a,y+top,z),[.8,.8,1.15,1.15],3.2,0xdcd7ca)
  }
  wall.quad(V(cx-half,y,z-.5),V(cx+half,y,z-.5),V(cx+half,y+spring+rise,z-.5),V(cx-half,y+spring+rise,z-.5),[.05,.05,.015,.015],3,0x9a9890)
  for(let i=0;i<20;i++){
    const at=(k,r)=>{const a=(k/20-.5)*Math.PI;return [cx+(half+r)*Math.sin(a),y+spring+(rise+r)*Math.cos(a)]}
    const cutAt=zz=>[at(i,0),at(i+.98,0),at(i+.98,.5),at(i,.5)].map(([x,h])=>V(x,h,zz))
    wall.block(cutAt(z+.22),cutAt(z-.5),1.25,2.2,0xe6e1d4)
  }
  for(const k of [-1,1])box(wall,cx+k*half-(k<0?.5:0),cx+k*half+(k>0?.5:0),z+.22,z-.5,0,spring,1.2,0xe6e1d4)
  box(wall,left-.2,right+.1,z+.25,z-1.2,top,top+.35,1.2)
  box(wall,right-.5,right,z,z-9,-14,top,.8)
  // Old concrete lining on the rock, cast between boards, with rusty drips.
  const px=quay.rock+2.7
  for(let i=0;i<10;i++){
    const zz=-489-2.8*i,tone=1.12+.16*rng()
    for(const [a,b,k] of [[0,5.5,.84],[5.5,11,.96],[11,16.6,1.06]])
      wall.quad(V(px,y+a+.03,zz),V(px,y+a+.03,zz-2.77),V(px,y+b,zz-2.77),V(px,y+b,zz),tone*k*(.95+.1*rng()),3.4,0xe3e3de)
    // Water has run down from the ledge above for sixty years.
    for(let k=0;k<4;k++){
      const c=zz-2.7*rng(),half=.05+.2*rng(),end=16.4*(1-rng()**1.6),pale=rng()<.35
      wall.quad(V(px+.015,y+end,c+half*.4),V(px+.015,y+end,c-half*.4),V(px+.015,y+16.6,c-half),V(px+.015,y+16.6,c+half),pale?[1.3,1.3,1.75,1.75]:[.95,.95,.5,.5],3.4,pale?0xf2f1ec:0x9b8f80)
    }
  }
  box(wall,quay.rock-6,px+.12,-488.8,-517.2,16.6,16.95,1.1)
  box(wall,quay.rock-6,px,-488.9,-489.3,0,16.6,.8);box(wall,quay.rock-6,px,-516.8,-517.1,0,16.6,.8)
  // A row of awnings over the stalls below it.
  for(let i=0;i<5;i++){
    const a=-493.5-i*4.1,b=a-4,mid=(a+b)/2,x0=px+.3,x1=px+5.2,teal=i%2?0x2f8a80:0x37998c
    m.face(V(x0,y+2.5,a),V(x1,y+2.4,a),V(x1,y+3.7,mid),V(x0,y+3.8,mid),teal)
    m.face(V(x0,y+3.8,mid),V(x1,y+3.7,mid),V(x1,y+2.4,b),V(x0,y+2.5,b),teal)
    m.face(V(x1,y+2.4,a),V(x1,y+2.4,b),V(x1,y+3.7,mid),undefined,0xd9e4de)
    for(const zz of [a-.1,b+.1])m.beam(V(x1-.1,y,zz),V(x1-.1,y+2.45,zz),.07,.07,0xd5d7d2)
    m.box([px+2,y+.55,mid],1.1,1,2.6,Math.PI,[0x8a5a37,0xb9b4a4,0x5d6f78][i%3])
  }
  const concrete=paleMasonry(w)
  deck.finish(concrete,1300);wall.finish(concrete,1500)
}
function parapet(batch,a,b,rng){
  const along=b.clone().sub(a).normalize(),out=new T.Vector3(-along.z,0,along.x).multiplyScalar(.17),lift=(p,k,h)=>p.clone().addScaledVector(out,k).setY(p.y+h)
  const tone=1.05+.3*rng(),ring=(p,h0,h1,k)=>[lift(p,-k,h0),lift(p,k,h0),lift(p,k,h1),lift(p,-k,h1)]
  batch.block(ring(a,-.7,.78,1),ring(b,-.7,.78,1),tone,2.6,0xdcd7ca)
  batch.block(ring(a,.78,.92,1.35),ring(b,.78,.92,1.35),tone*1.15,2.2,0xe2ddd0)
}

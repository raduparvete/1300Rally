import {mix} from '../core.js'
import {Wall,finish,lattice,tube} from '../climb/building.js'
import {tampa} from './sites.js'
import {letter} from './letters.js'

// Tâmpa, the wooded hill behind the old town: the name of the city in white
// letters under the summit, the relay masts, and the cable car.
const white=0xe9eae6,red=0xa8301f,grey=0x8d8f8c

function sign(k){
  const {far}=k,{from:[x0,z0],to:[x1,z1],foot:[y0,y1],high}=tampa.sign,word='BRAȘOV'
  const l=Math.hypot(x1-x0,z1-z0),e=[(x1-x0)/l,(z1-z0)/l],n=[-e[1],e[0]],each=l/word.length
  // Read from the town, the word runs from east to west.
  for(const [i,q] of [...word].entries()){
    const u=(a)=>each*(i+.1+.78*a),at=(a,b,d=0)=>{const t=u(a);return [x0+e[0]*t+n[0]*d,mix(y0,y1,t/l)+b*high,z0+e[1]*t+n[1]*d]}
    letter(far,q,(a,b)=>at(a,.1+.86*b),1.75,.35,finish.smooth,white)
    // The scaffold that holds each letter up on the slope.
    for(const a of [.12,.88]){
      const p=at(a,0,-.5),g=k.ground(p[0],p[2]),t=at(a,.9,-.5)
      far.beam([p[0],Math.min(g,p[1])-1,p[2]],t,.22,.22,finish.steel,grey,{h:9})
      const b=at(a,0,-6),h=k.ground(b[0],b[2])
      far.beam([b[0],h-.6,b[2]],at(a,.62,-.5),.18,.18,finish.steel,grey,{h:9})
    }
    for(const b of [.12,.5,.88])far.beam(at(-.1,b,-.4),at(1.12,b,-.4),.16,.16,finish.steel,grey,{h:9})
  }
}

// The relay on the saddle: a round building with a deck, and a lattice mast
// in red and white with rings of aerials, 54 m over its roof.
function masts(k){
  const {o,far}=k,c=tampa.mast,y=k.ground(...c)
  tube(far,c,y,[[6.2,-2],[6.2,8.5],[7.4,9.2],[7.4,10.6],[6.9,10.6],[6.9,10],[0,10.1]],20,finish.concrete,0xb9b6ac,{h:9,decay:.35})
  for(let i=0;i<20;i++){const a=(i+.5)/20*Math.PI*2;o.block([c[0]+6.12*Math.cos(a),y+4.6,c[1]+6.12*Math.sin(a)],1.1,1.4,.25,a+Math.PI/2,finish.smooth,0x20262a,{h:9})}
  const base=y+10,bands=6,h=44
  for(let i=0;i<bands;i++){
    const w=t=>mix(4.6,1.5,t)
    lattice(far,c,base+h*i/bands,h/bands,{foot:w(i/bands),top:w((i+1)/bands),bays:2,leg:.34,brace:.2,turn:20,tint:i%2?white:red})
  }
  for(const [q,r] of [[11,4.6],[17,4.2],[25,3.4]]){
    tube(far,c,base+q,[[r,0],[r,.45],[r-.4,.45],[0,.5]],14,finish.steel,grey,{h:9})
    for(let i=0;i<7;i++){const a=i/7*Math.PI*2+q;tube(far,[c[0]+r*.92*Math.cos(a),c[1]+r*.92*Math.sin(a)],base+q+.5,[[.62,0],[.62,2.1],[0,2.1]],8,finish.steel,i%3?white:0xb9bbb6,{h:9})}
  }
  tube(far,c,base+h,[[.42,0],[.42,5],[.2,5],[.2,9.6],[0,9.7]],8,finish.steel,[red,red,white,white],{h:9})
  // The slim mast further along the ridge.
  const d=tampa.second,z=k.ground(...d)
  for(let i=0;i<7;i++)lattice(far,d,z+6.4*i,6.4,{foot:1.5,top:1.5,bays:3,leg:.16,brace:.1,turn:10,tint:i%2?white:red})
}

function cableway(k){
  const {o,far,fine}=k,{station,lower,upper}=tampa
  // The upper station: a white box of two floors with a window band.
  const x=station.reduce((s,p)=>s+p[0],0)/6,z=station.reduce((s,p)=>s+p[1],0)/6,y=k.ground(x,z)
  const quad=[[1922.8,-381.2],[1930.3,-371.8],[1921.7,-364.9],[1914.2,-374.3]]
  quad.forEach((a,i)=>{
    const w=new Wall(o,a,quad[(i+1)%4],k.ground,i*.3,fine),l=w.length
    w.build(y-5,y+8.6,finish.plaster,0xdcdcd4,[{u0:.7,u1:l-.7,y0:y+4.8,y1:y+7.2,kind:finish.shop,tint:0x8c9698,deep:.2,seed:.4},{u0:.9,u1:l-.9,y0:y+1,y1:y+3.2,kind:finish.shop,tint:0x7d878a,deep:.2,seed:.7}],{decay:.25})
    w.bar(-.4,l+.4,y+8.2,y+8.7,-.2,.5,finish.concrete,0xb5b4ad,{fine:false})
  })
  o.face(quad.map(([u,v])=>[u,y+8.65,v]),[0,1,0],quad,finish.concrete,0x55554f,{h:9})
  // Two carrying cables, and the cabins that hang where they pass.
  const a=[lower[0],k.ground(...lower)+9,lower[1]],b=[upper[0],y+6.5,upper[1]]
  const L=Math.hypot(b[0]-a[0],b[2]-a[2]),s=[-(b[2]-a[2])/L,(b[0]-a[0])/L],on=(t,g)=>[mix(a[0],b[0],t)+s[0]*g,mix(a[1],b[1],t)-34*4*t*(1-t)*.55,mix(a[2],b[2],t)+s[1]*g]
  for(const g of [-2.6,2.6])for(let i=0;i<14;i++)far.beam(on(i/14,g),on((i+1)/14,g),.07,.07,finish.steel,0x2b2d2e,{h:9})
  const turn=Math.atan2(b[2]-a[2],b[0]-a[0])
  for(const [t,g] of [[.36,-2.6],[.64,2.6]]){
    const p=on(t,g)
    far.beam([p[0],p[1],p[2]],[p[0],p[1]-2.4,p[2]],.14,.14,finish.steel,grey,{h:9})
    far.block([p[0],p[1]-4.9,p[2]],3.4,2.4,1.9,turn,finish.steel,0xb9392b,{h:9,decay:.1});far.block([p[0],p[1]-3.9,p[2]],3.44,1,1.94,turn,finish.smooth,0x1e2629,{h:9})
  }
}
export function* makeTampa(k){
  sign(k);yield
  masts(k);yield
  cableway(k)
}

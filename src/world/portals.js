import * as T from 'three'
import {color,point,mix,smooth,noise,random} from './core.js'
import {stoneBatch,masonry} from './masonry.js'
import {limestone} from './karst.js'
import {receiveLamps} from './lamps.js'

// An original, widened bore based on the 68 m historic cut above Lacu Roșu.
// Rooms for kerbs and services are outside the 6.62 m running surface.
const width=4.05,spring=1.81,rise=3.59
const arch=(angle,thickness=0)=>[
  (width+thickness)*Math.sin(angle),spring+(rise+thickness)*Math.cos(angle)
]
function lining(w){
  const [a,b]=w.track.gallery
  const p=w.track.sample(a),q=w.track.sample(b)
  const frame=new T.Matrix4().makeRotationY(-p.heading)
  frame.setPosition(p.x,p.y,p.z).invert()
  const mat=masonry(w,'marble_cliff_06')
  mat.normalMap=w.texture('/ground/marble_cliff_06_nor_gl.ktx2',true)
  mat.normalScale.set(.9,.9)
  // Portal skylight falls off along the tunnel. Keep the lamp projection
  // separate so the headlights still work at the centre of the passage.
  mat.onBeforeCompile=shader=>{
    receiveLamps(shader,w,1.43)
    shader.uniforms.bore={value:frame}
    shader.uniforms.boreGrade={value:new T.Vector2(b-a,(q.y-p.y)/(b-a))}
    shader.fragmentShader='uniform mat4 bore; uniform vec2 boreGrade;\n'+shader.fragmentShader
      .replace('vec3 vLamp=',`
        vec3 pBore=(bore*vec4(worldUnderLamp,1.)).xyz;
        float metres=-pBore.z;
        float e=max(0.,min(metres,boreGrade.x-metres));
        float spacing=boreGrade.x/6.;
        float row=metres/spacing;
        float signRow=1.-2.*mod(floor(row),2.);
        vec3 toBulb=vec3(pBore.x-3.75*signRow,pBore.y-metres*boreGrade.y-3.,spacing*(fract(row)-.5));
        float pool=1./(1.+dot(toBulb,toBulb)*.57);
        float sky=.029+.77/(1.+.096*e*e);
        outgoingLight=outgoingLight*sky+diffuseColor.rgb*vec3(1.,.51,.19)*pool*1.24;
        vec3 vLamp=`)
  }
  return mat
}

function vault(w){
  const [a,b]=w.track.gallery
  const inner=stoneBatch(w,'Bicaz • rock vault')
  const rows=Math.ceil((b-a)*1.62)
  const archProfile=[[-width,-.46],[-width,.67],[-width,1.21]]
  for(let i=0;i<=32;i++)archProfile.push(arch((i/32-.5)*Math.PI))
  archProfile.push([width,1.21],[width,.67],[width,-.46])
  const n=archProfile.length
  for(let i=0;i<=rows;i++){
    const s=mix(a,b,i/rows),p=w.track.sample(s)
    const rough=smooth(.98,3.8,Math.min(s-a,b-s))
    let perimeter=0
    for(let j=0;j<n;j++){
      const [x,y]=archProfile[j]
      if(j)perimeter+=Math.hypot(x-archProfile[j-1][0],y-archProfile[j-1][1])
      const chisel=noise(s*.69,perimeter*1.37),wet=noise(s*.4+j*.023,3)
      const r=rough*(.034*noise(s*.37,j*.41)+.012*chisel-.022)
      const pt=point(p,x*(1+r),y+Math.max(0,y-spring)*r)
      const v=inner.vertex(pt,s*.169,.169*perimeter,color(0xc8c6bf,(.88+.34*chisel-.34*wet)*(.48+.52*smooth(0,1.6,y))))
      if(i&&j)inner.ix.push(v-n-1,v-n,v,v-n-1,v,v-1)
    }
  }
  // The walls are solid through their entire height, also for glancing
  // contact by the wheels. Reference the kerb face for impact position.
  const curb=stoneBatch(w,'Bicaz • drainage')
  const m=w.details
  for(const side of [-1,1]){
    for(let i=0;i<34;i++){
      const s=a+i*2,p=w.track.sample(s+1)
      const gain=.065+.82*(1-smooth(.2,8,Math.min(s-a+1,b-s-1)))
      curb.slab(s,s+1.984,side*3.86,side*4.29,-.16,.122,gain)
      curb.quad([s,side*3.855,0],[s+1.98,side*3.855,0],[s+1.98,side*3.855,.109],[s,side*3.855,.109],
        gain*(i%2?.24:1.75))
      w.course?.box(point(p,side*4.31,-.34),.9,2.025,4.14,p.heading,'rock')
      m.beam(point(p,side*3.82,2.64,-1.02),point(p,side*3.82,2.64,1.01),.045,.043,0x282728)
      if(i%3===0){
        m.box(point(p,side*3.98,.51),.21,.195,.055,p.heading,0x141318)
        m.box(point(p,side*3.955,.51,-.034),.103,.14,.015,p.heading,side>0?0xe34f17:0xe1e0cf)
      }
    }
  }
  const bulbs=stoneBatch(w,'Bicaz • amber glass')
  for(let i=0;i<6;i++){
    const x=(i%2?-1:1)*3.68,s=mix(a,b,(i+.5)/6)
    const p=w.track.sample(s)
    m.box(point(p,x,3.14),.44,.17,.97,p.heading,0x262527)
    m.box(point(p,x*1.04,2.89),.061,.47,.064,p.heading,0x3e3a32)
    bulbs.slab(s-.365,s+.365,x-.164,x+.164,2.986,3.07,1,1,0xffac54)
    for(let k=-2;k<=2;k++)
      m.box(point(p,x,2.982,k*.156),.35,.016,.018,p.heading,0x3f392d)
  }
  bulbs.finish(new T.MeshBasicMaterial({vertexColors:true,color:new T.Color(4,4,4)}),165,false)
  inner.finish(lining(w),195)
  curb.finish(masonry(w),158)
}

function face(w,s,side,stone,trim){
  const rng=random(847+Math.round(s))
  const p=(angle,t,z)=>[s+side*z,...arch(angle,t)]
  // The arch is a continuous reveal behind independently laid voussoirs.
  for(let i=0;i<31;i++){
    const a=(i/31-.5)*Math.PI,b=((i+1)/31-.5)*Math.PI
    stone.quad(p(a,0,0),p(b,0,0),[s,arch(b,1.22)[0],7.04],[s,arch(a,1.22)[0],7.04],
      [.67,.67,.91,.91],2.92)
    const key=i===15
    const front=key?-.216:-.15-.032*rng()
    const cut=z=>[p(a+.002,0,z),p(b-.002,0,z),p(b-.002,key?.669:.53,z),p(a+.002,key?.669:.53,z)]
    trim.block(cut(front),cut(.22),1.12+.51*rng(),2.85,0xf6efdc)
  }
  trim.slab(s-side*.237,s+side*.21,-5.7,5.7,6.83,7.17,1.34)
  trim.slab(s-side*.294,s+side*.23,-5.8,5.8,7.17,7.292,.94)
  for(const k of [-1,1]){
    const x=k*width
    stone.quad([s,x,-.49],[s,k*5.27,-.49],[s,k*5.27,spring],[s,x,spring],
      [.39,.53,.97,.79],3.1)
    stone.quad([s,x,spring],[s,k*5.27,spring],[s,k*5.27,7.04],[s,k*5.26,7.04],.74,3.1)
    const corner=s-side*3.37
    stone.quad([s,k*5.25,-.6],[corner,k*8,-.6],[corner,k*8,2.7],[s,k*5.25,7.04],
      [.34,.37,.77,.94],3.5)
    for(let j=0;j<5;j++){
      const h=j*.403-.17
      trim.slab(s-side*.163,s+side*.22,x,k*(width+.538),h,h+.391,1.11+.53*rng())
    }
    trim.slab(s-side*.201,s+side*.16,x,k*(width+.621),1.698,spring,1.72)
    // Hazard panels slant down towards the opening on each side.
    const z=s-side*.194
    for(let j=0;j<6;j++){
      const h=.14+.218*j
      w.details.face(...[[z,k*4.13,h],[z,k*4.48,h+.19],[z,k*4.48,h+.408],[z,k*4.13,h+.218]].map(v=>trim.P(...v)),
        j%2===0?0x20201d:0xf2eed9)
    }
  }
}

// The tunnel passes through a spur. Front and back curtains connect
// through the same rough crest, so the sky cannot leak through the vault.
function spur(w){
  const [a,b]=w.track.gallery
  const dome=stoneBatch(w,'Bicaz • tunnel spur')
  const rng=random(2558)
  const n=42
  for(let i=0;i<=76;i++){
    const s=mix(a,b,i/76)
    const k=smooth(0,12,Math.min(s-a,b-s))
    for(let j=0;j<=n;j++){
      const x=mix(-21,21,j/n)
      const face=i<20?1:-1
      const t=i===0||i===76?0:Math.min(1,Math.min(i,76-i)*.32)
      const fault=noise(.099*s,.093*x)
      const h=6.72+t*(8+9*fault)+k*(5.17+12.6*fault+4.18*noise(.327*s,x*.298))
      const q=dome.P(s+face*(.11-.97*t+1.77*t*noise(x*.33,s*.241)),x,h)
      if(k>.39&&rng()<.131)w.ledges.push({x:q.x,z:q.z,y:q.y-2.17,h:5.25+rng()*9})
      const v=dome.vertex(q,(x+.24*h)*.128,(h*.8+s*.742)*.128,color(0xedebe1,.63+.55*noise(x*.37,s*.089)))
      if(i&&j)dome.ix.push(v-n-2,v-n-1,v,v-n-2,v,v-1)
    }
  }
  dome.finish(limestone(w),518).userData.rockShadow=true
}

function stonePosts(w,material){
  const edges=stoneBatch(w,'Bicaz • distance markers')
  const rng=random(7677)
  const x=-w.track.width/2-.952
  for(let j=0;j<14;j++){
    const s=238+j*6.28,p=w.track.sample(s)
    const o=w.course?.box(point(p,x),.38,.36,.78,p.heading,'stone',132,4650)
    const row=(y,d)=>[[s-d,x-d,y],[s+d,x-d,y],[s+d,x+d,y],[s-d,x+d,y]]
    const level=1.19+rng()*.52
    edges.block(row(-.24,.232),row(.715,.168),level,1.7,0xf7eed9,o)
    edges.block(row(.715,.169),row(.779,.128),level*.93,1.7,0xfff7dc,o)
  }
  edges.finish(material,236)
}

export function makePassage(w){
  const [a,b]=w.track.gallery
  const stone=stoneBatch(w,'Bicaz • portal walls')
  const trim=stoneBatch(w,'Bicaz • arch stones')
  const concrete=masonry(w)
  vault(w)
  face(w,a,1,stone,trim)
  face(w,b,-1,stone,trim)
  spur(w)
  stone.finish(masonry(w,'old_stone_wall'),351)
  trim.finish(concrete,328)
  stonePosts(w,concrete)
}

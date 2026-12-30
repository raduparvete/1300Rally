import * as T from 'three'
import {clamp,color,geometry,mix,noise,point,smooth} from '../core.js'
import {masonry,stoneBatch} from '../masonry.js'
import {receiveLamps} from '../lamps.js'
import {trench} from './ground.js'
import {bore,crown} from '../../tunnelBore.js'

// Two short tunnels in the rock below the dam. The hill lies on top as its
// own piece of ground, because the terrain only knows one height per spot.
const {half,spring,rise}=bore
const arch=a=>[half*Math.sin(a),spring+rise*Math.cos(a)]
const lampSpacing=26
const lampCount=t=>Math.round((t.to-t.from)/lampSpacing)

function lining(w,t){
  const mat=masonry(w)
  mat.normalScale.set(.8,.8)
  mat.onBeforeCompile=shader=>{
    receiveLamps(shader,w,1.43)
    Object.assign(shader.uniforms,{run:{value:new T.Vector2(t.to-t.from,(t.to-t.from)/lampCount(t))}})
    shader.vertexShader='attribute vec3 place;varying vec3 vPlace;\n'+shader.vertexShader
      .replace('#include <begin_vertex>','#include <begin_vertex>\n vPlace=place;')
    shader.fragmentShader='uniform vec2 run;varying vec3 vPlace;\n'+shader.fragmentShader
      .replace('vec3 vLamp=',`
        float e=max(0.,min(vPlace.x,run.x-vPlace.x));
        float row=vPlace.x/run.y,signRow=1.-2.*mod(floor(row),2.);
        vec3 toBulb=vec3(vPlace.y-3.3*signRow,vPlace.z-3.1,run.y*(fract(row)-.5));
        float pool=1./(1.+dot(toBulb,toBulb)*.12);
        float sky=.11+.80/(1.+.075*e*e);
        outgoingLight=outgoingLight*sky+diffuseColor.rgb*vec3(1.,.70,.40)*pool*3.3*smoothstep(0.,6.,e);
        vec3 vLamp=`)
  }
  return mat
}

function vault(w,t){
  const from=t.from-.16,to=t.to+.16,rows=Math.ceil((to-from)/.8)
  const shape=[[-half,-.5],[-half,.5],[-half,1.1]]
  for(let i=0;i<=26;i++)shape.push(arch((i/26-.5)*Math.PI))
  shape.push([half,1.1],[half,.5],[half,-.5])
  const inner=stoneBatch(w,'Vidraru • tunnel lining'),place=[],n=shape.length
  for(let i=0;i<=rows;i++){
    const s=mix(from,to,i/rows),p=w.track.sample(s)
    const rough=smooth(.6,3.4,Math.min(s-from,to-s))
    let perimeter=0
    for(let j=0;j<n;j++){
      const [x,y]=shape[j]
      if(j)perimeter+=Math.hypot(x-shape[j-1][0],y-shape[j-1][1])
      const spray=noise(s*.71,perimeter*1.1+4),lump=noise(s*.24,perimeter*.4+9)
      const r=rough*(.05*lump+.016*spray)
      // Old seepage marks run down from the joints of the lining.
      const joint=Math.abs((s/9.2)%1-.5)*9.2,seep=(1-smooth(.1,1.1,joint))*noise(s*.13,j*.17)
      const v=inner.vertex(point(p,x*(1+r),y+Math.max(0,y-spring)*r),s*.19,perimeter*.19,
        color(0xc9c6bd,(.72+.34*spray-.4*seep)*(.5+.5*smooth(0,1.4,y))))
      place.push(s-t.from,x,y)
      if(i&&j)inner.ix.push(v-n-1,v-n,v,v-n-1,v,v-1)
    }
  }
  const mesh=inner.finish(lining(w,t),260)
  mesh.geometry.setAttribute('place',new T.Float32BufferAttribute(place,3))
  // Low kerbs, cable and lamps.
  const curb=stoneBatch(w,'Vidraru • tunnel kerb',5),bulbs=stoneBatch(w,'Vidraru • tunnel lamps',6),m=w.details
  const count=lampCount(t),spacing=(t.to-t.from)/count
  for(const side of [-1,1]){
    for(let s=t.from;s<t.to-.5;s+=2){
      const e=Math.min(s+1.985,t.to),deep=Math.min(s-t.from+1,t.to-s-1),light=.07+.8/(1+.075*deep*deep)
      curb.slab(s,e,side*3.24,side*(half+.1),-.3,.012,light*1.4,2.2,0xd8d3c6)
      if(Math.round((s-t.from)/2)%5===0){
        const p=w.track.sample(s+1)
        m.box(point(p,side*3.9,.6),.05,.16,.1,p.heading,side>0?0xd2491c:0xe4e2d2)
      }
    }
    const cable=[]
    for(let s=t.from;s<=t.to;s+=4)cable.push(point(w.track.sample(s),side*3.78,2.35))
    for(let i=1;i<cable.length;i++)m.beam(cable[i-1],cable[i],.05,.05,0x25272a)
  }
  for(let i=0;i<count;i++){
    const s=t.from+(i+.5)*spacing,x=(i%2?-1:1)*3.36,p=w.track.sample(s)
    m.box(point(p,x*1.03,3.24),.34,.16,1.05,p.heading,0x34373a)
    bulbs.slab(s-.44,s+.44,x-.13,x+.13,3.08,3.17,1,1,0xffbe72)
  }
  curb.finish(masonry(w),220)
  bulbs.finish(new T.MeshBasicMaterial({vertexColors:true,color:new T.Color(3.6,3.6,3.6)}),240,false)
  if(!w.course)return
  for(const side of [-1,1]){
    const n=Math.ceil((t.to-t.from)/2.2),l=(t.to-t.from)/n
    for(let i=0;i<n;i++){
      const p=w.track.sample(t.from+(i+.5)*l)
      w.course.box(point(p,side*(half+.42),-.4),.9,l+.05,4.6,p.heading,'rock').railFace=2
    }
  }
  // The rock over the lining stops a car that flies at the mouth too high,
  // and one that is thrown up inside.
  const blocks=Math.ceil((t.to-t.from+.32)/2.2),span=(t.to-t.from+.32)/blocks
  for(let i=0;i<blocks;i++){
    const p=w.track.sample(t.from-.16+(i+.5)*span)
    w.course.box(point(p,0,crown),2*trench,span+.05,1.3,p.heading,'rock')
  }
}

// The terrain has the floor of the tunnel here. A car on top of the hill
// stands on the hill.
function solidHill(w){
  const areas=w.track.tunnels.map(({from,to})=>{
    const a=[Infinity,Infinity,-Infinity,-Infinity]
    for(let s=from;s<=to;s+=4){
      const {x,z}=w.track.sample(s)
      a[0]=Math.min(a[0],x-14);a[1]=Math.min(a[1],z-14);a[2]=Math.max(a[2],x+14);a[3]=Math.max(a[3],z+14)
    }
    return a
  })
  w.course.roof=(x,z,y)=>areas.some(a=>x>a[0]&&z>a[1]&&x<a[2]&&z<a[3])?w.valley.above(x,z,y):undefined
}

// Concrete headwall round the mouth. Its top follows the hill behind it.
const reach=9.2
function headwall(w,s,out,wall,trim){
  const {track}=w,p=track.sample(s),front=s+out*.16,rear=s-out*.7,deep=track.sample(s-out*1.75)
  const steps=46,top=[],foot=[],xs=[]
  for(let i=0;i<=steps;i++){
    const x=mix(-reach,reach,i/steps),q=point(deep,x),g=point(track.sample(front),x)
    const near=clamp(1-Math.max(0,Math.abs(x)-half-.9)/2.4)
    const h=w.valley.hill(q.x,q.z)-deep.y+.42,ground=w.ground(g.x,g.z)-p.y
    xs.push(x)
    top.push(Math.max(h,near>0?mix(ground+.3,spring+rise+1.15,smooth(0,1,near)):ground+.12))
    foot.push(ground-.7)
  }
  // One pass of a short filter keeps the coping from stepping.
  for(let k=0;k<3;k++)for(let i=1;i<steps;i++)top[i]=Math.max(top[i],(top[i-1]+top[i+1])/2)
  const mouth=x=>Math.abs(x)>=half?-Infinity:spring+rise*Math.sqrt(Math.max(0,1-(x/half)**2))
  for(let i=0;i<steps;i++){
    const a=xs[i],b=xs[i+1],lo=[a,b].map((x,k)=>Math.max(foot[i+k],mouth(x)))
    if(Math.max(Math.abs(a),Math.abs(b))<=half+.41&&Math.min(Math.abs(a),Math.abs(b))>half-.41){
      // The column that contains the side of the opening.
      const c=Math.sign(a+b)*half
      const outer=Math.abs(a)>Math.abs(b)?a:b,k=outer===a?i:i+1
      wall.quad([front,c,foot[k]],[front,outer,foot[k]],[front,outer,top[k]],[front,c,top[k]],[.42,.42,.86,.86],3.4,0xd8d3c6)
      const e=Math.abs(a)>Math.abs(b)?b:a
      if(Math.abs(e)<half)wall.quad([front,e,mouth(e)],[front,c,spring],[front,c,top[k]],[front,e,top[k]],.8,3.4,0xd8d3c6)
    }else wall.quad([front,a,lo[0]],[front,b,lo[1]],[front,b,top[i+1]],[front,a,top[i]],[.5,.5,.88,.88],3.4,0xd8d3c6)
    trim.block([[front+out*.1,a,top[i]],[front+out*.1,b,top[i+1]],[front+out*.1,b,top[i+1]+.2],[front+out*.1,a,top[i]+.2]],
      [[rear,a,top[i]],[rear,b,top[i+1]],[rear,b,top[i+1]+.2],[rear,a,top[i]+.2]],1.02,2.4,0xe2ddd0)
  }
  // A plain ring round the opening.
  const ring=.46,edge=(a,r)=>[(half+r)*Math.sin(a),spring+(rise+r)*Math.cos(a)]
  for(let i=0;i<24;i++){
    const a=(i/24-.5)*Math.PI,b=((i+1)/24-.5)*Math.PI-.004
    const cut=z=>[[front+out*z,...edge(a,0)],[front+out*z,...edge(b,0)],[front+out*z,...edge(b,ring)],[front+out*z,...edge(a,ring)]]
    trim.block(cut(.09),cut(-.2),.94+.2*noise(i*2.7,s),2.2,0xe2ddd0)
  }
  for(const k of [-1,1])trim.slab(front-.2*out,front+.09*out,k*half,k*(half+ring),-.6,spring,.9,2.2,0xe2ddd0)
  if(w.course)for(const k of [-1,1])
    w.course.box(point(p,k*(half+reach)/2,-.8),reach-half,.9,5.8,p.heading,'concrete')
}

// The hill over the tunnel, in the same material as the ground around it.
function lid(w,t){
  const from=t.from+.45,to=t.to-.45,rows=Math.ceil((to-from)/1.6),columns=22,side=8.6
  const pos=[],col=[],uv=[],idx=[],hill=w.valley.hill
  const height=(s,x)=>{
    const inside=clamp(s,t.from+1.75,t.to-1.75),q=point(w.track.sample(inside),x)
    return hill(q.x,q.z)+.1-.75*smooth(6.9,side,Math.abs(x))
  }
  for(let i=0;i<=rows;i++){
    const s=mix(from,to,i/rows),p=w.track.sample(s)
    for(let j=0;j<=columns;j++){
      const x=mix(-side,side,j/columns),q=point(p,x),y=height(s,x)
      const dx=(height(s,x+.7)-height(s,x-.7))/1.4,dz=(height(s+.7,x)-height(s-.7,x))/1.4
      pos.push(q.x,y,q.z)
      col.push(Math.hypot(dx,dz),noise(q.x*.033,q.z*.033),(.79+.41*noise(q.x*.11,q.z*.11))*(.82+.37*noise(q.x*.011,q.z*.011)))
      uv.push((q.x+y*.43)/5.7,(-q.z+y*.24)/5.7)
      if(i&&j){const v=pos.length/3-1,b=v-columns-1;idx.push(b-1,b,v,b-1,v,v-1)}
    }
  }
  const mesh=new T.Mesh(geometry(pos,idx,col,uv),w.groundMaterial)
  mesh.name='Vidraru • hill over the tunnel'
  mesh.receiveShadow=true
  w.put(mesh,2400,true)
}

export function* makeTunnels(w){
  if(w.course)solidHill(w)
  for(const t of w.track.tunnels){
    yield
    vault(w,t)
    yield
    const wall=stoneBatch(w,'Vidraru • tunnel mouth',Math.round(t.from)),trim=stoneBatch(w,'Vidraru • mouth trim',Math.round(t.from)+1)
    headwall(w,t.from,-1,wall,trim)
    headwall(w,t.to,1,wall,trim)
    const concrete=masonry(w)
    wall.finish(concrete,900);trim.finish(concrete,900)
    lid(w,t)
  }
}

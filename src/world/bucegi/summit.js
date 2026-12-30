import {finish,house,lattice,shade,windows} from '../climb/building.js'
import {Instances,color,random} from '../core.js'
import {looseMesh,paleStone} from '../stone.js'
import {babele,cross,guidepost,relayAt,rescue,sphinx} from './sites.js'

const iron=0x35373a,timber=0x6d4b33

// The hut of the mountain rescuers and its store. I found no photograph of
// them: plain timber under sheet metal, on a stone foot.
export function makeRescue(k){
  const turn=({x,z},a,b)=>{
    const p=k.track.sample(k.w.nearest(x,z).s),c=Math.cos(p.heading),s=Math.sin(p.heading)
    return [[-a,-b],[a,-b],[a,b],[-a,b]].map(([u,v])=>[x+c*u-s*v,z+s*u+c*v])
  }
  const ring=turn(rescue.hut,2.9,4.2),g=90.3
  const hut=house(k,ring,{eave:g+2.75,kind:finish.planks,tint:timber,tiles:0x8c2f24,pitch:.85,eaves:.55,verge:.6,decay:.25,worn:.5,seed:.41,
    gable:{kind:finish.planks,tint:shade(timber,1.08)},
    openings:(wall,i)=>{
      const h={y:g+.95,width:.95,height:1,kind:finish.casement,tint:0xc3beb0,trim:0x9d9480,wide:.09,sill:true}
      return wall.length>7?windows(wall,{...h,n:3,margin:.9}):i%4===0||wall.nx>.5?[{u0:.7,u1:1.6,y0:g+.03,y1:g+2.05,kind:finish.door,tint:0x7a261d,seed:.4,deep:.12},...windows(wall,{...h,n:1,margin:2.3})]:windows(wall,{...h,n:1})
    }})
  for(const wall of hut.walls)wall.bar(-.05,wall.length+.05,wall.low-.5,wall.high+.3,0,.11,finish.rubble,0x968c7c,{fine:false,under:false})
  const [cx,cz]=[rescue.hut.x,rescue.hut.z]
  k.o.block([cx+.8,hut.ridge-.9,cz+.6],.55,1.7,.55,.2,finish.brick,0x9c7460,{h:6,decay:.3})
  k.fine.beam([cx-1,hut.ridge-.3,cz-1],[cx-1,hut.ridge+4.6,cz-1],.05,.05,finish.steel,iron,{h:9})
  for(const h of [2.6,3.3,4])k.fine.beam([cx-1.7,hut.ridge+h,cz-1],[cx-.3,hut.ridge+h,cz-1],.03,.03,finish.steel,iron,{h:9})
  const store=house(k,turn(rescue.store,1.7,2.3),{eave:88.2+2.2,kind:finish.planks,tint:shade(timber,.86),tiles:0x7a7f80,pitch:.5,eaves:.35,verge:.35,decay:.35,worn:.6,seed:.13,
    openings:wall=>wall.length<4&&wall.nx>.4?[{u0:.9,u1:2.5,y0:88.24,y1:90.1,kind:finish.gate,gate:true,tint:0x4f3a2b,deep:.1}]:[]})
  for(const wall of store.walls)wall.bar(-.05,wall.length+.05,wall.low-.5,wall.high+.2,0,.1,finish.rubble,0x968c7c,{fine:false,under:false})
}

// The Heroes' Cross on Caraiman, 39.3 m with its base, as a lattice of steel
// on a clad plinth with arches. It stands 1.6 km away.
export function makeCross(k){
  const {far}=k,{x,z}=cross,g=k.ground(x,z)-1.5,turn=20*Math.PI/180,base=8.4,top=cross.height
  const steel=0x43474b,stone=0x8b867b
  far.block([x,g-3,z],8.6,base+3.2,8.6,turn,finish.ashlar,stone,{h:9,decay:.4});far.block([x,g+base,z],9.2,.5,9.2,turn,finish.concrete,shade(stone,1.06),{h:9})
  for(let i=0;i<4;i++){
    const a=turn+i*Math.PI/2,c=Math.cos(a),s=Math.sin(a)
    for(const u of [-1.9,1.9])far.block([x+c*4.26-s*u,g+1,z+s*4.26+c*u],.12,4.6,1.9,a,finish.plain,0x22252a,{h:9})
  }
  lattice(far,[x,z],g+base+.5,top-base-.5,{foot:2.1,top:2,bays:14,leg:.3,brace:.17,turn:20,tint:steel})
  // The arms, 14 m across.
  const c=Math.cos(turn),s=Math.sin(turn),y=g+top-9.6,at=(u,h,v)=>[x+c*u-s*v,y+h,z+s*u+c*v]
  for(const v of [-.95,.95])for(const h of [0,2.1])far.beam(at(-7,h,v),at(7,h,v),.28,.28,finish.steel,steel,{h:16})
  for(let i=-7;i<7;i++)for(const v of [-.95,.95])far.beam(at(i,i%2?0:2.1,v),at(i+1,i%2?2.1:0,v),.16,.16,finish.steel,steel,{h:16})
  for(const u of [-7,7]){for(const v of [-.95,.95])far.beam(at(u,0,v),at(u,2.1,v),.28,.28,finish.steel,steel,{h:16});for(const h of [0,2.1])far.beam(at(u,h,-.95),at(u,h,.95),.28,.28,finish.steel,steel,{h:16})}
}

// A low iron fence keeps people off the mushroom rocks: posts with balls,
// spiked bars between them.
export function makeFences(k){
  const {fine,w}=k,half=w.track.width/2
  for(const [rock,r,from,to] of [[babele,9.1,0,360],[sphinx,10.6,-75,150]]){
    const line=[]
    for(let a=from;a<=to;a+=14){
      // Round the ledge, but never closer than this to the road.
      let d=r
      const at=q=>[rock.x+q*Math.sin((a+rock.turn+90)*Math.PI/180),rock.z-q*Math.cos((a+rock.turn+90)*Math.PI/180)]
      while(d>r-2&&w.nearest(...at(d)).d<half+2.6)d-=.2
      line.push(w.nearest(...at(d)).d<half+2.4?null:at(d))
    }
    line.forEach((p,i)=>{
      if(!p)return
      const g=w.ground(...p)
      fine.beam([p[0],g-.3,p[1]],[p[0],g+1.02,p[1]],.07,.07,finish.steel,iron,{h:1,decay:.5})
      fine.block([p[0],g+1.02,p[1]],.13,.13,.13,.6,finish.steel,iron,{h:1,decay:.4})
      w.course.post({x:p[0],y:g,z:p[1]},.05,1.1,'post',14,320)
      const q=line[i+1]
      if(!q)return
      const l=Math.hypot(q[0]-p[0],q[1]-p[1]),n=Math.round(l/.17),e=w.ground(...q),mid=w.ground((p[0]+q[0])/2,(p[1]+q[1])/2)
      const lift=Math.max(0,mid-(g+e)/2),y=t=>g+(e-g)*t+lift
      for(const h of [.16,.72])fine.beam([p[0],y(0)+h,p[1]],[q[0],y(1)+h,q[1]],.035,.035,finish.steel,iron,{h:1,decay:.5})
      for(let j=1;j<n;j++){const t=j/n,x=p[0]+(q[0]-p[0])*t,z=p[1]+(q[1]-p[1])*t;fine.beam([x,y(t)+.08,z],[x,y(t)+.9+.05*(j%2),z],.016,.016,finish.steel,iron,{h:1,decay:.5})}
      w.course.panel({x:p[0],y:g,z:p[1]},{x:q[0],y:e,z:q[1]},.9,38,900,'post')
    })
  }
}

// A low stone wall guards the edge along the crest, broken where it has
// slipped. Its top follows the road, its foot the bank.
export function makeParapet(k){
  const {w,o}=k,half=w.track.width/2,rand=random(907)
  for(const [from,to,side,gaps] of [[4744,4822,-1,[4775,4796]],[4886,4907,1,[]],[3268,3306,-1,[3290]]]){
    let last
    for(let s=from;s<=to;s+=1.9){
      const p=w.track.sample(s),d=side*(half+1.25),x=p.x+Math.cos(p.heading)*d,z=p.z+Math.sin(p.heading)*d
      if(gaps.some(g=>Math.abs(g-s)<1.6)){last=null;continue}
      const now=[x,z,p.y,.40+.16*rand()]
      if(last){
        const l=Math.hypot(x-last[0],z-last[1]),turn=Math.atan2(z-last[1],x-last[0]),mx=(x+last[0])/2,mz=(z+last[1])/2
        const top=(now[2]+last[2])/2+now[3],low=Math.min(w.ground(mx,mz),w.ground(x,z),w.ground(...last.slice(0,2)))-.45
        o.block([mx,low,mz],l+.04,top-low,.46,turn,finish.rubble,shade(0xa39a8a,.9+.2*rand()),{h:top-low,decay:.4})
        if(rand()<.7)o.block([mx,top-.02,mz],l*(.7+.28*rand()),.07+.06*rand(),.5+.08*rand(),turn+.05*(rand()-.5),finish.ashlar,shade(0xaba294,.9+.2*rand()),{h:1,decay:.35})
        w.course.panel({x:last[0],y:last[2]-.1,z:last[1]},{x,y:p.y-.1,z},.75,4200,60000,'stone')
      }
      last=now
    }
  }
}

// Stones piled up by hikers, and blocks that have rolled from the outcrops.
export function makeCairns(k){
  const {w}=k
  if(!w.stones)return
  const rand=random(4471),types=[3,4,5,6,8],set=paleStone(w,3),half=w.track.width/2
  const small=types.map(n=>new Instances(w,looseMesh(w.stones[n]),set,190,96,true)),big=[2,7].map((n,i)=>new Instances(w,looseMesh(w.stones[n]),paleStone(w,i?3:2),620,190,true))
  const grey=k=>color(0xf6f2ea,k*1.12)
  const pile=(x,z,r,h)=>{
    const g=w.ground(x,z),rows=Math.round(h/.13)
    for(let i=0;i<rows;i++){
      const t=i/rows,R=r*(1-t)**.8,n=Math.max(1,Math.round(5.5*R/r*(1-t*.3)))
      for(let j=0;j<n;j++){
        const a=2*Math.PI*(j/n+i*.37)+rand()*.4,d=n>1?R*.72:0,s=.13+.12*rand()+.05*(1-t),X=x+d*Math.cos(a),Z=z+d*Math.sin(a)
        small[Math.floor(rand()*types.length)].add(X,(i<2?w.ground(X,Z):g)+i*.13-.05,Z,rand()*.3-.15,rand()*6.3,rand()*.3-.15,s,s*.55,s*.9,grey(.74+.34*rand()))
      }
    }
    w.course?.post({x,y:g,z},r*.7,h,'rock')
  }
  for(const [s,side,out,r,h] of [[655,1,3.2,.62,1.15],[1066,-1,3.6,.5,.85],[1490,1,3,.7,1.35],[2005,-1,3.4,.5,.8],[2595,1,4.1,.62,1.1],[3345,-1,3.5,.72,1.4],[3995,1,3.1,.5,.9],[4315,-1,3.8,.6,1.1],[4705,1,4,.7,1.3]]){
    const p=w.track.sample(s),d=side*(half+out);pile(p.x+Math.cos(p.heading)*d,p.z+Math.sin(p.heading)*d,r,h)
  }
  pile(guidepost.x+1.1,guidepost.z+.4,.6,.8)
  // Single blocks lie thick below the outcrops and thin out on the grass.
  const block=(x,z,size)=>{
    if(w.nearest(x,z).d<half+1.9+size||w.valley?.kept(x,z,2))return
    const g=w.ground(x,z),h=size*(.5+.35*rand()),b=big[rand()<.42?0:1],turn=rand()*6.3
    b.add(x,g-h*.34,z,rand()*.3-.15,turn,rand()*.3-.15,size,h,size*(.7+.4*rand()),grey(.72+.36*rand()))
    if(h*.66>.3)w.course?.post({x,y:g-.1,z},size*.68,.1+h*.62,'rock')
  }
  for(const [x,z,r,n] of [[babele.x-4,babele.z,24,17],[sphinx.x,sphinx.z,26,24],[-440,-30,48,14],[-425,150,40,9],[relayAt.x-40,relayAt.z-40,60,16]])
    for(let i=0;i<n;i++){const a=rand()*6.3,d=r*(.35+.65*rand());block(x+d*Math.cos(a),z+d*Math.sin(a),.35+rand()**2*1.25)}
  for(let s=-150;s<w.track.length+120;s+=7+rand()*26){
    const side=rand()<.5?-1:1,p=w.track.sample(s),n=rand()<.3?3:1
    for(let i=0;i<n;i++){const d=side*(half+2.6+rand()**1.7*34)+i*1.7,e=i*1.3*(rand()-.5);block(p.x+Math.cos(p.heading)*d+Math.sin(p.heading)*e,p.z+Math.sin(p.heading)*d-Math.cos(p.heading)*e,.28+rand()**3*1.5)}
  }
  for(const b of [...small,...big])b.finish()
}

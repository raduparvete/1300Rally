import {Masonry,finish,shade,townMaterial} from '../sighisoara/masonry.js'
import {Wall} from '../sighisoara/facade.js'
import {revolve} from '../sighisoara/shapes.js'
import {gableProfile,layRoof,planRoof} from '../sighisoara/roofs.js'
import {hardWall} from '../sighisoara/solid.js'
import {sunVector} from '../../climate.js'

export {finish,shade,Wall,revolve,hardWall}

// The workshop for the landmarks beside a hillclimb. "far" holds what shows
// on the skyline, "o" the walls and roofs, "fine" rails and mouldings.
export function workshop(w,{range=2400,near=230,seen=9000}={}){
  const l=Math.hypot(...sunVector(w.track)),sun=sunVector(w.track).map(v=>v/l)
  return {w,track:w.track,sun,ground:(x,z)=>w.ground(x,z),solids:[],
    far:new Masonry(w,{cell:8192,range:seen,always:true,mirror:seen,dry:true}),
    o:new Masonry(w,{cell:128,range,always:true,mirror:320,dry:true}),
    fine:new Masonry(w,{cell:96,range:near,mirror:60,dry:true})}
}
export function* finishWorkshop(k,name,more={}){
  const material=townMaterial(k.w,{dry:true})
  for(const [part,masonry] of Object.entries(more))yield* masonry.finish(material,name+' • '+part)
  yield* k.far.finish(material,name+' • skyline')
  yield* k.o.finish(material,name+' • buildings')
  yield* k.fine.finish(material,name+' • fittings')
}

// A place at a bearing (degrees clockwise from north) and distance.
export const bearing=(a,r=1)=>[r*Math.sin(a*Math.PI/180),-r*Math.cos(a*Math.PI/180)]
export const away=([x,z],a,r)=>{const [u,v]=bearing(a,r);return [x+u,z+v]}

// Outlines run clockwise as seen from above, so that every wall looks out.
export function clockwise(ring){
  const area=ring.reduce((s,[x,z],i)=>{const [u,v]=ring[(i+1)%ring.length];return s+x*v-u*z},0)
  return area>0?ring:ring.slice().reverse()
}
export const rounded=(c,r,n,turn=0)=>Array.from({length:n},(_,i)=>away(c,turn+360*i/n,r))

export function wallsOf(k,ring,{o=k.o,seed=.3}={}){
  return clockwise(ring).map((a,i,all)=>new Wall(o,a,all[(i+1)%all.length],k.ground,seed+i*.37,k.fine))
}
// Windows spread evenly over a wall. "at" picks their middles.
export const windows=(wall,{width=.9,height=1.2,y,n,pitch=2.6,margin=1,...more})=>{
  const count=n??Math.max(1,Math.floor((wall.length-2*margin+pitch-width)/pitch)),run=(wall.length-2*margin)/count
  return Array.from({length:count},(_,i)=>{
    const u=margin+run*(i+.5)
    return {u0:u-width/2,u1:u+width/2,y0:y,y1:y+height,seed:(i*.37+wall.length*.13+y*.21)%1,glow:0,...more}
  })
}

// Walls with their openings under a pitched roof.
//   openings(wall,i) lists the holes in each wall.
export function house(k,ring,{base,eave,kind=finish.plaster,tint=0xc8c0b0,openings=()=>[],decay=.25,seed=.3,solid=true,
  roof=finish.sheet,tiles=0x8b8e8c,pitch=.6,ends='gable',eaves=.45,verge=.35,soffit=0x6b5f52,worn=.25,gable,cross=false,hip,half}={}){
  const walls=wallsOf(k,ring,{seed}),low=base??Math.min(...walls.map(q=>q.low))-.5
  walls.forEach((wall,i)=>{
    wall.eave=eave
    wall.build(low,eave,kind,tint,openings(wall,i),{decay})
    if(solid)hardWall(k.w,wall,[],{height:3.4,thick:.4})
  })
  const style={pitch,ends,eaves,verge,roof,tiles,soffit,snow:-1,hip,half,cross}
  const parts=planRoof(walls.map(q=>q.a),eave,style,()=>({away:99}))
  layRoof(k.o,k.fine,parts,style,{detail:1,seed,sun:k.sun})
  for(const part of parts)for(const e of part.edges){
    if(e.tag<0&&!e.closed||e.kind!=='gable'&&e.kind!=='half')continue
    const p=gableProfile(part,e,eave)
    if(p)new Wall(k.o,e.a,e.b,k.ground,seed,k.fine).shape(p,0,gable?.kind??kind,gable?.tint??tint,{decay})
  }
  k.solids.push({ring:walls.map(q=>q.a),eave,ridge:Math.max(...parts.map(p=>p.ridge))})
  return {walls,parts,eave,ridge:Math.max(...parts.map(p=>p.ridge))}
}
// The same under a flat roof with a coping round it.
export function flatHouse(k,ring,{base,top,kind=finish.concrete,tint=0x9a978f,openings=()=>[],decay=.35,seed=.3,solid=true,
  over=.25,coping=.32,cope,felt=0x4a4a48,o=k.o}={}){
  const walls=wallsOf(k,ring,{seed,o}),low=base??Math.min(...walls.map(q=>q.low))-.5
  walls.forEach((wall,i)=>{
    wall.eave=top-coping
    wall.build(low,top-coping,kind,tint,openings(wall,i),{decay})
    wall.bar(-over,wall.length+over,top-coping,top,-.3,over,finish.concrete,cope??shade(tint,1.08),{fine:false,decay:.4})
    if(solid)hardWall(k.w,wall,[],{height:3.4,thick:.4})
  })
  const r=walls.map(q=>q.a)
  o.face(r.map(([x,z])=>[x,top-.12,z]),[0,1,0],r.map(p=>p.slice()),finish.concrete,felt,{h:9,decay:.5})
  k.solids.push({ring:r,eave:top,ridge:top})
  return {walls,top}
}

// A body of revolution. Its profile runs [radius, height] with the outside to
// the right of the way, so an underside may face down.
export function tube(o,[x,z],y,profile,n,kind,tint,{h,decay=.3}={}){
  for(let i=1;i<profile.length;i++){
    const [r0,h0]=profile[i-1],[r1,h1]=profile[i],l=Math.hypot(r1-r0,h1-h0)||1,wide=Math.max(r0,r1)*2*Math.PI
    const row=(r,q)=>Array.from({length:n+1},(_,j)=>{const a=2*Math.PI*j/n;return [x+r*Math.cos(a),y+q,z+r*Math.sin(a)]})
    const out=p=>{const u=p[0]-x,v=p[2]-z,d=Math.hypot(u,v)||1;return [u/d*(h1-h0)/l,(r0-r1)/l,v/d*(h1-h0)/l]}
    o.sheet([row(r0,h0),row(r1,h1)],out,kind,Array.isArray(tint)?tint[i-1]:tint,{h:h??Math.min(16,h1),decay,closed:true,skin:(a,j)=>[j/n*wide,a*l+h0]})
  }
}

// A rail on posts through a line of [x,y,z].
export function railing(o,line,{height=1.05,rails=[1.05,.55],post=1.8,size=.05,tint=0x4d5052,kind=finish.steel,closed=false}={}){
  const pts=closed?[...line,line[0]]:line
  for(let i=1;i<pts.length;i++){
    const a=pts[i-1],b=pts[i],l=Math.hypot(b[0]-a[0],b[2]-a[2]),n=Math.max(1,Math.round(l/post))
    for(const h of rails)o.beam([a[0],a[1]+h,a[2]],[b[0],b[1]+h,b[2]],size,size,kind,tint,{h:5,decay:.4})
    for(let j=i>1?1:0;j<=(closed&&i===pts.length-1?n-1:n);j++){
      const t=j/n,x=a[0]+(b[0]-a[0])*t,y=a[1]+(b[1]-a[1])*t,z=a[2]+(b[2]-a[2])*t
      o.beam([x,y,z],[x,y+height,z],size,size,kind,tint,{h:5,decay:.4})
    }
  }
}
// A square lattice tower. Its side runs from "foot" to "top" metres.
export function lattice(o,[x,z],y0,height,{foot=2,top=foot,bays=6,leg=.12,brace=.07,turn=0,tint=0x6b2a22,kind=finish.steel,horizontals=true}={}){
  const at=(i,y)=>{
    const s=(foot+(top-foot)*(y-y0)/height)/Math.SQRT2,[u,v]=bearing(turn+45+90*i,s)
    return [x+u,y,z+v]
  }
  for(let i=0;i<4;i++){
    o.beam(at(i,y0-.4),at(i,y0+height),leg,leg,kind,tint,{h:6,decay:.35})
    for(let b=0;b<bays;b++){
      const a=y0+height*b/bays,c=y0+height*(b+1)/bays
      if(horizontals)o.beam(at(i,c),at(i+1,c),brace,brace,kind,tint,{h:6,decay:.35})
      o.beam(at(i,a),at(i+1,c),brace,brace,kind,tint,{h:6,decay:.35})
      o.beam(at(i+1,a),at(i,c),brace,brace,kind,tint,{h:6,decay:.35})
    }
  }
  return at
}
// A dish antenna. It looks along a bearing, raised by "up" degrees.
export function dish(o,p,a,size,{up=2,tint=0xb9b8b2,shroud=0,deep=.17,n=16}={}){
  const e=up*Math.PI/180,[bx,bz]=bearing(a),d=[bx*Math.cos(e),Math.sin(e),bz*Math.cos(e)]
  const u=[-bz,0,bx],v=[-bx*Math.sin(e),Math.cos(e),-bz*Math.sin(e)]
  const at=(r,t,s)=>p.map((c,i)=>c+d[i]*s+r*(Math.cos(t)*u[i]+Math.sin(t)*v[i]))
  const row=(r,s)=>Array.from({length:n+1},(_,i)=>at(r,2*Math.PI*i/n,s)),R=size/2
  const bowl=s=>[.02,.45,.8,1].map(k=>row(R*k,s+size*deep*k*k)),skin=(i,j)=>[j*size*.2,i*size*.2],o1={h:9,decay:.3,closed:true,skin}
  o.sheet(bowl(0),d,finish.steel,tint,o1)
  o.sheet(bowl(-.05),d.map(q=>-q),finish.steel,shade(tint,.72),o1)
  if(shroud){
    const mid=q=>{const t=d.reduce((s,k,i)=>s+k*(q[i]-p[i]),0);return q.map((c,i)=>c-p[i]-d[i]*t)}
    const s=size*deep
    o.sheet([row(R,s),row(R,s+shroud)],mid,finish.steel,shade(tint,.9),o1)
    o.sheet([row(R-.02,s),row(R-.02,s+shroud)],q=>mid(q).map(c=>-c),finish.steel,shade(tint,.45),o1)
  }else{
    // The feed stands on a stalk in front.
    o.beam(at(0,0,0),at(0,0,size*.42),.05,.05,finish.steel,shade(tint,.5),{h:9})
    o.beam(at(0,0,size*.4),at(0,0,size*.47),.16,.16,finish.steel,shade(tint,.6),{h:9})
  }
}

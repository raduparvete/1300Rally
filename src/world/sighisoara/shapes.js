import {point} from '../core.js'
import {finish,shade} from './masonry.js'
import {hardSide} from './solid.js'

const TAU=Math.PI*2

// A round or many-sided body turned about an upright axis. The profile runs
// from the foot to the top as [radius, height].
export function revolve(o,[x,z],y0,profile,sides,kind,tint,{turn=0,h=9,snow=0,decay=.1,repeat=1}={}){
  const rows=profile.map(([r,y])=>Array.from({length:sides+1},(_,i)=>{
    const a=turn+TAU*i/sides
    return [x+r*Math.cos(a),y0+y,z+r*Math.sin(a)]
  }))
  let run=0
  const up=profile.map((p,i)=>i?(run+=Math.hypot(p[0]-profile[i-1][0],p[1]-profile[i-1][1])):0)
  o.sheet(rows,p=>[p[0]-x+1e-6,.02,p[2]-z],kind,tint,{h,snow,decay,closed:true,at:[x,z],
    skin:(i,j)=>[j/sides*TAU*Math.max(profile[0][0],.4)*repeat,up[i]]})
}
// Flat sides and sharp corners, for lanterns and turrets.
export function prism(o,[x,z],y0,r0,y1,r1,sides,kind,tint,{turn=0,h=9,snow=0,decay=.1,glow=1,cap=false}={}){
  const P=(r,y,i)=>{const a=turn+TAU*i/sides;return [x+r*Math.cos(a),y,z+r*Math.sin(a)]}
  for(let i=0;i<sides;i++){
    const m=turn+TAU*(i+.5)/sides,l=Math.hypot(y1-y0,r0-r1)||1,c=(y1-y0)/l,w0=r0*TAU/sides,w1=r1*TAU/sides,s=i*w0
    o.face([P(r0,y0,i),P(r0,y0,i+1),P(r1,y1,i+1),P(r1,y1,i)],[Math.cos(m)*c,(r0-r1)/l,Math.sin(m)*c],
      [[s,0],[s+w0,0],[s+w0/2+w1/2,l],[s+w0/2-w1/2,l]],kind,tint,{h,snow,decay,glow,at:[x,z]})
  }
  if(cap)o.face(Array.from({length:sides},(_,i)=>P(r1,y1,i)),[0,1,0],Array.from({length:sides},(_,i)=>P(r1,y1,i)).map(p=>[p[0],p[2]]),kind,tint,{h,snow:1,at:[x,z]})
}

// Where the road at a fixed offset from its middle meets an upright plane.
export function crossing(track,d,s,a,n){
  for(let i=0;i<7;i++){
    const p=point(track.sample(s),d),q=point(track.sample(s+.2),d)
    const gap=(p.x-a[0])*n[0]+(p.z-a[1])*n[1],rate=((q.x-a[0])*n[0]+(q.z-a[1])*n[1]-gap)/.2
    s-=gap/(Math.abs(rate)>.2?rate:.2*Math.sign(rate||1))
  }
  return s
}

// A vaulted way through a building, along the road. from and to are the
// walls at its two ends, which may stand askew. Its sides are solid from the
// one to the other. Returns the opening to cut out of each wall.
export function passage(k,from,to,s0,s1,{half,spring,rise,kind=finish.rubble,tint=0xb7ab95,decay=.55,flat=false,step=2}){
  const {w,o}=k,{track}=w,m=12
  const ribs=Array.from({length:m+1},(_,i)=>{
    const t=Math.PI*(1-i/m)
    return [half*Math.cos(t),spring+rise*(flat?Math.min(1,2.2*Math.sin(t)):Math.sin(t))]
  })
  const ends=ribs.map(([d])=>[crossing(track,d,s0,from.a,[from.nx,from.nz]),crossing(track,d,s1,to.a,[to.nx,to.nz])])
  const n=Math.max(2,Math.ceil((s1-s0)/step)),at=(i,t,h)=>{
    const s=ends[i][0]+(ends[i][1]-ends[i][0])*t,p=point(track.sample(s),ribs[i][0],h)
    return [p.x,p.y,p.z]
  }
  const middle=point(track.sample((s0+s1)/2)),mid=[middle.x,middle.z]
  const inward=p=>{const q=w.nearest(p[0],p[2]),c=track.sample(q.s);return [c.x-p[0],.0,c.z-p[2]]}
  for(const i of [0,m]){
    const rows=[-.5,.02,1.1,spring].map(h=>Array.from({length:n+1},(_,j)=>at(i,j/n,h)))
    o.sheet(rows,inward,kind,tint,{h:p=>p[1]-w.nearest(p[0],p[2]).y,decay,at:mid,skin:(a,j,p)=>[j/n*(s1-s0),p[1]]})
    hardSide(w,ribs[i][0],...ends[i],{height:spring})
  }
  const vault=ribs.map(([,h],i)=>Array.from({length:n+1},(_,j)=>at(i,j/n,h)))
  o.sheet(vault,()=>[0,-1,0],kind,shade(tint,.9),{h:p=>p[1]-w.nearest(p[0],p[2]).y,decay:decay*.6,at:mid,skin:(a,j)=>[j/n*(s1-s0),a*.42]})
  return [from,to].map((wall,e)=>{
    const curve=ribs.map(([d,h],i)=>{
      const p=at(i,e,h)
      return [(p[0]-wall.a[0])*wall.ex+(p[2]-wall.a[1])*wall.ez,p[1]]
    }).sort((a,b)=>a[0]-b[0])
    const road=Math.min(track.sample(ends[0][e]).y,track.sample(ends[m][e]).y)
    return {u0:curve[0][0],u1:curve.at(-1)[0],y0:road-.7,y1:Math.max(...curve.map(p=>p[1])),curve,open:true}
  })
}

// Flat panels bent only upwards, as an onion dome of sheet metal or an
// eight-sided tiled spire. The profile gives [radius to the corner, height].
export function facets(o,[x,z],y0,profile,sides,kind,tint,{turn=0,h=9,snow=0,decay=.1}={}){
  const run=[0]
  for(let i=1;i<profile.length;i++)run.push(run[i-1]+Math.hypot(profile[i][0]-profile[i-1][0],profile[i][1]-profile[i-1][1]))
  for(let i=0;i<sides;i++){
    const a=turn+TAU*i/sides,b=a+TAU/sides,m=(a+b)/2,half=Math.sin(Math.PI/sides)
    const rows=profile.map(([r,y])=>[a,b].map(t=>[x+r*Math.cos(t),y0+y,z+r*Math.sin(t)]))
    o.sheet(rows,[Math.cos(m),.001,Math.sin(m)],kind,tint,{h,snow,decay,at:[x,z],skin:(k,j)=>[(j?1:-1)*profile[k][0]*half+i*3.7,run[k]]})
  }
}

// A lofted roof between rings of points. Each side is flat across and
// follows its own curve from the eaves to the top.
export function loft(o,rings,kind,tint,{h=9,snow=0,decay=.1,at}={}){
  const n=rings[0].length,mid=rings.at(-1).reduce((s,p)=>[s[0]+p[0]/n,0,s[2]+p[2]/n],[0,0,0])
  for(let i=0;i<n;i++){
    const j=(i+1)%n,rows=rings.map(r=>[r[i],r[j]])
    let run=0
    const up=rows.map((r,k)=>{
      if(!k)return 0
      const q=rows[k-1],a=r.map((p,s)=>(p[0]+r[1-s][0])/2),b=q.map((p,s)=>(p[0]+q[1-s][0])/2)
      return run+=Math.hypot(a[0]-b[0],r[0][1]-q[0][1],(r[0][2]+r[1][2]-q[0][2]-q[1][2])/2)
    })
    const c=[(rows[0][0][0]+rows[0][1][0])/2-mid[0],.4,(rows[0][0][2]+rows[0][1][2])/2-mid[2]]
    o.sheet(rows,c,kind,tint,{h,snow,decay,at,skin:(k,s)=>{
      const r=rows[k],w=Math.hypot(r[0][0]-r[1][0],r[0][2]-r[1][2])/2
      return [(s?1:-1)*w+i*5.3,up[k]]
    }})
  }
}

// Points at a sideways distance from the middle of the road.
export const beside=(track,s,d,h=0)=>{const p=point(track.sample(s),d,h);return [p.x,p.y,p.z]}

// A wrought-iron street lantern with warm glass, hung from its top.
export function lantern(k,[x,y,z],{size=1,power=1,reach=9,heading=0}={}){
  const {o,fine}=k,r=.17*size,iron=0x14120f
  prism(fine,[x,z],y-.62*size,r*.62,y-.2*size,r,6,finish.flame,0xffffff,{turn:heading,decay:.45+.3*power})
  prism(fine,[x,z],y-.2*size,r*1.22,y-.02*size,r*.2,6,finish.smooth,iron,{turn:heading,snow:.9,decay:0})
  prism(fine,[x,z],y-.68*size,r*.5,y-.61*size,r*.72,6,finish.smooth,iron,{turn:heading,decay:0})
  for(let i=0;i<6;i++){
    const a=heading+TAU*i/6,c=Math.cos(a),s=Math.sin(a)
    fine.beam([x+c*r*.63,y-.62*size,z+s*r*.63],[x+c*r*1.02,y-.2*size,z+s*r*1.02],.016,.016,finish.smooth,iron,{h:6})
  }
  k.lamps.push({x,y:y-.4*size,z,power,reach})
}

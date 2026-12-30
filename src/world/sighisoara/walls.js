import {mix,noise} from '../core.js'
import {finish,shade} from './masonry.js'
import {hard} from './solid.js'

// A free-standing wall along a line of points: rubble, brick or plaster
// under a little roof of tiles or a flat coping, with the snow on top.
// The outside, seen first, lies to the left of the way from a to b.
export function wallRun(k,line,{height=1.5,top,thick=.46,kind=finish.rubble,tint=0xd6cbb8,decay=.2,cope='tiles',tiles=0xe6c9b6,snow=.17,step=2.2,solid=true,seed=0,level=.35}={}){
  const {w,o}=k,pts=[]
  for(let i=1;i<line.length;i++){
    const a=line[i-1],b=line[i],l=Math.hypot(b[0]-a[0],b[1]-a[1]),n=Math.max(1,Math.round(l/step))
    for(let j=i>1?1:0;j<=n;j++)pts.push([mix(a[0],b[0],j/n),mix(a[1],b[1],j/n)])
  }
  const n=pts.length
  if(n<2)return
  let run=0
  const row=pts.map((p,i)=>{
    const a=pts[Math.max(0,i-1)],b=pts[Math.min(n-1,i+1)]
    const u=i?[p[0]-a[0],p[1]-a[1]]:[b[0]-p[0],b[1]-p[1]],v=i<n-1?[b[0]-p[0],b[1]-p[1]]:u
    const lu=Math.hypot(...u)||1,lv=Math.hypot(...v)||1
    let nx=u[1]/lu+v[1]/lv,nz=-u[0]/lu-v[0]/lv
    const l=Math.hypot(nx,nz)||1
    nx/=l;nz/=l
    const m=Math.min(1.5,1/Math.max(.5,nx*u[1]/lu-nz*u[0]/lu))
    if(i)run+=lu
    return {x:p[0],z:p[1],nx:nx*m,nz:nz*m,run,g:Math.min(k.ground(p[0]+nx*.5,p[1]+nz*.5),k.ground(p[0]-nx*.5,p[1]-nz*.5)),e:k.ground(p[0],p[1])}
  })
  // The crest runs smoother than the ground below it.
  row.forEach((p,i)=>{
    let sum=0,m=0
    for(let j=-3;j<=3;j++){const q=row[Math.max(0,Math.min(n-1,i+j))];sum+=q.e;m++}
    p.t=top?top(p,i):mix(p.e,sum/m,level*2)+(typeof height==='function'?height(p,i):height)
  })
  const at=(p,out,y)=>[p.x+p.nx*out,y,p.z+p.nz*out]
  for(const s of [1,-1])for(let i=1;i<n;i++){
    const a=row[i-1],b=row[i],l=Math.hypot(b.x-a.x,b.z-a.z)||1,d=thick/2*s
    o.face([at(a,d,a.g-.5),at(b,d,b.g-.5),at(b,d,b.t),at(a,d,a.t)],[(b.z-a.z)/l*s,0,-(b.x-a.x)/l*s],
      [[a.run+seed,a.g-.5],[b.run+seed,b.g-.5],[b.run+seed,b.t],[a.run+seed,a.t]],kind,tint,{h:p=>p[1]-(Math.abs(p[0]-a.x)+Math.abs(p[2]-a.z)<Math.abs(p[0]-b.x)+Math.abs(p[2]-b.z)?a.g:b.g),decay})
  }
  for(const [p,q] of [[row[0],row[1]],[row[n-1],row[n-2]]]){
    const l=Math.hypot(q.x-p.x,q.z-p.z)||1,d=thick/2
    o.face([at(p,d,p.g-.5),at(p,-d,p.g-.5),at(p,-d,p.t),at(p,d,p.t)],[(p.x-q.x)/l,0,(p.z-q.z)/l],[[0,p.g-.5],[thick,p.g-.5],[thick,p.t],[0,p.t]],kind,tint,{h:v=>v[1]-p.g,decay})
  }
  const roofed=cope==='tiles',over=roofed?.15:.05,rise=roofed?thick*.5+.13:.07,half=thick/2+over
  if(cope!=='none')for(const s of [1,-1]){
    const skin=(i,j)=>[row[j].run+seed,i*Math.hypot(half,rise)]
    if(roofed){
      o.sheet([row.map(p=>at(p,half*s,p.t-.03)),row.map(p=>at(p,0,p.t+rise))],p=>[row[0].nx*s*.6,.8,row[0].nz*s*.6],finish.scales,tiles,{h:4,snow:.5,skin})
      o.sheet([row.map(p=>at(p,half*s,p.t-.03)),row.map(p=>at(p,half*s,p.t-.09))],p=>{
        const q=row.reduce((m,r)=>Math.hypot(r.x-p[0],r.z-p[2])<Math.hypot(m.x-p[0],m.z-p[2])?r:m);return [q.nx*s,0,q.nz*s]},finish.smooth,shade(0x9a5a42,1),{h:4,skin})
    }else{
      o.sheet([row.map(p=>at(p,half*s,p.t-.01)),row.map(p=>at(p,half*s,p.t+rise))],p=>{
        const q=row.reduce((m,r)=>Math.hypot(r.x-p[0],r.z-p[2])<Math.hypot(m.x-p[0],m.z-p[2])?r:m);return [q.nx*s,0,q.nz*s]},finish.rubble,shade(tint,.9),{h:4,skin})
      o.sheet([row.map(p=>at(p,half*s,p.t+rise)),row.map(p=>at(p,0,p.t+rise))],[0,1,0],finish.rubble,tint,{h:4,snow:1,skin})
    }
  }
  if(snow>0){
    // Snow bridges the crest and hangs a little over both sides.
    const shape=roofed?[[-1.06,-.02,0],[-1.08,.05,.35],[-.66,.36,.8],[0,1,1],[.66,.36,.8],[1.08,.05,.35],[1.06,-.02,0]]:[[-1.05,.9,0],[-1.07,1,.5],[-.6,1,.95],[0,1,1],[.6,1,.95],[1.07,1,.5],[1.05,.9,0]]
    const fine=[]
    for(let i=0;i<n;i++){
      fine.push(row[i])
      if(i<n-1){const a=row[i],b=row[i+1];fine.push({x:(a.x+b.x)/2,z:(a.z+b.z)/2,nx:(a.nx+b.nx)/2,nz:(a.nz+b.nz)/2,t:(a.t+b.t)/2,run:(a.run+b.run)/2})}
    }
    o.sheet(shape.map(([d,h,q])=>fine.map(p=>{
      const lies=.62+.8*noise(p.x*.9+seed,p.z*.9)+.3*noise(p.x*2.7,p.z*2.7)
      return at(p,d*half*(1+.04*lies),p.t+(roofed?rise*h:rise)+snow*q*lies*.8)
    })),p=>[0,1,0],finish.snow,0xffffff,{h:4})
  }
  if(solid)for(let i=1;i<n;i++){
    const a=row[i-1],b=row[i],s=thick/2
    const c=w.nearest((a.x+b.x)/2,(a.z+b.z)/2)
    // The face towards the road is the one a car can touch.
    const l=Math.hypot(b.x-a.x,b.z-a.z)||1,nx=(b.z-a.z)/l,nz=-(b.x-a.x)/l,facing=c.dx*nx+c.dz*nz<0?1:-1
    const p=q=>[q.x+nx*s*facing,q.z+nz*s*facing]
    hard(w,...(facing>0?[p(a),p(b)]:[p(b),p(a)]),{thick,height:Math.max(.5,Math.min(a.t-a.e,b.t-b.e))})
  }
  return row
}

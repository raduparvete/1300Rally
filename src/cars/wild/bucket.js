import {mix,seq,smooth} from '../dacia1300/extSurface.js'

// A competition seat moulded in one piece. Each row is a station along the
// middle of the padding, from the front edge of the cushion to the top of the
// head: height, distance aft, half width and how far the sides stand up.
const spine=[
  [.531,-.292,.205,.002],[.560,-.277,.224,.012],[.574,-.245,.236,.03],[.577,-.17,.243,.06],[.571,-.06,.246,.087],
  [.565,.04,.244,.104],[.571,.105,.24,.118],[.6,.142,.236,.127],[.66,.157,.234,.124],[.76,.174,.24,.113],
  [.87,.198,.252,.103],[.97,.222,.257,.096],[1.04,.24,.243,.082],[1.09,.252,.195,.064],[1.135,.262,.16,.06],
  [1.187,.274,.15,.066],[1.237,.286,.142,.053],[1.274,.295,.118,.022],[1.288,.305,.082,.001]
]
const last=spine.length-1
// Catmull-Rom through the stations. `t` runs from 0 to 1 over the whole seat.
function station(t){
  const q=Math.max(0,Math.min(1,t))*last,i=Math.min(last-1,Math.floor(q)),f=q-i
  const at=k=>spine[Math.max(0,Math.min(last,k))]
  const curve=k=>{
    const [a,b,c,d]=[i-1,i,i+1,i+2].map(n=>at(n)[k])
    return b+.5*f*(c-a+f*(2*a-5*b+4*c-d+f*(3*(b-c)+d-a)))
  }
  return [0,1,2,3].map(curve)
}
const flat=.6
// u crosses the seat from -1 to 1, d lifts a point off the padding.
export function padding(u,t,d=0){
  const [y,z,w,wing]=station(t),e=.004,[y0,z0]=station(t-e),[y1,z1]=station(t+e)
  const l=Math.hypot(y1-y0,z1-z0)||1,ny=(z1-z0)/l,nz=-(y1-y0)/l
  const a=Math.min(1,Math.abs(u)),k=Math.max(0,(a-flat)/(1-flat))*Math.PI/2
  const x=Math.sign(u)*w*(a<flat?.79*a/flat:.79+.21*Math.sin(k))
  const lift=wing*(1-Math.cos(k))+.009*Math.min(1,a/flat)**2+d
  return [x,y+ny*lift,z+nz*lift]
}
// The outside of the shell, joined to the padding along the rim.
export function shell(u,t){
  const thick=.034*(1-Math.abs(u)**7)*smooth(Math.min(t,1-t)/.045)+.003
  const [x,y,z]=padding(u,t,-thick)
  return [x+Math.sign(u)*.009*Math.abs(u)**4,y,z]
}
// Stitched channels across the middle of the padding.
const channels=(u,t)=>{
  const v=t<.36?(t-.05)/.31*6:(t-.38)/.32*8
  const pad=t>.05&&t<.36||t>.38&&t<.7
  return pad?.0055*(Math.abs(Math.sin(Math.PI*v))**.45-1)*smooth((flat-.03-Math.abs(u))/.05):0
}
const across=[-1,-.96,-.9,-.82,-.74,-.67,-flat]
export const rim=[...seq(40,0,1).map(t=>[-1,t]),...seq(8,-1,1).slice(1,-1).map(u=>[u,1]),...seq(40,1,0).map(t=>[1,t]),...seq(8,1,-1).slice(1,-1).map(u=>[u,0])]

// put: (point,part) adds the seat's own place in the car. grid and line follow
// the helper of the caller, the outer body's batch or the driver's view.
export function moulded({grid,line},mats,put,{from=0,to=1,back=true,fine=1}={}){
  const span=n=>seq(n,from,to)
  grid(mats.centre,seq(Math.round(10*fine),flat,-flat),span(Math.round(96*fine)),(u,t)=>put(padding(u,t,channels(u,t))))
  for(const s of [-1,1])grid(mats.side,s>0?across.map(u=>-u):[...across].reverse(),span(Math.round(40*fine)),(u,t)=>put(padding(u,t)))
  for(const s of [-1,1])line(mats.piping,seq(36,Math.max(from,.03),Math.min(to,.7)).map(t=>put(padding(s*flat,t,.0015))),.0022)
  if(back)grid(mats.shell,seq(22,-1,1),span(40),(u,t)=>put(shell(u,t)))
  const edge=rim.filter(([,t])=>t>=from&&t<=to)
  if(to===1)line(mats.edge,[...edge,edge[0]].map(([u,t])=>put(padding(u,t,.001))),.0065)
  else for(const s of [-1,1])line(mats.edge,seq(24,from,to).map(t=>put(padding(s,t,.001))),.0065)
}

// The seat with its harness and mounts, as seen from outside the car.
export function wildBucket(b,m,x,[y,z],floor){
  const put=([a,h,d])=>[x+a,h+y,d+z],at=(u,t,d)=>put(padding(u,t,d))
  moulded({grid:(...a)=>b.grid(...a),line:(mat,pts,r)=>b.line(mat,pts,r,6,Math.min(90,pts.length*2))},m,put)
  // Shoulder belts leave through two lined slots and run back to the cage.
  for(const s of [-1,1]){
    const u=s*.36,slot=.672
    b.grid(m.edge,seq(8,-.12,.12),seq(4,-.019,.019),(du,dt)=>at(u+du,slot+dt,.0025))
    const strap=(route,w,mat=m.belt)=>b.grid(mat,1,route,(k,q)=>[q[0]+(k-.5)*w,q[1],q[2]])
    strap([at(u,slot,.004),at(u*.98,.61,.007),at(u*.93,.54,.007),at(u*.8,.47,.008),at(u*.5,.4,.012),at(u*.24,.345,.016)],.045)
    const [ax,ay,az]=at(u,slot,-.03)
    strap([at(u,slot,-.004),[ax,ay,az+.008],[ax*.4+x*.6+s*.055,.985+y,.42+z],[ax*.4+x*.6+s*.055,.955+y,.435+z]],.045)
    const [bx,by,bz]=at(u*.85,.5,.01)
    b.box(m.steel,[bx,by,bz],[.056,.044,.008],.003,[.23,0,0])
    // Lap belt, over the side of the seat to the floor.
    const lap=[[s*.255,.5,.12],[s*.262,.62,.09],[s*.235,.674,.065],[s*.17,.612,.045],[s*.09,.592,.03],[s*.03,.594,.02]].map(put)
    b.grid(m.belt,lap,1,([a,h,d],k)=>[a,h-.003*k,d+(k-.5)*.046])
    b.box(m.steel,put([s*.13,.603,.037]),[.05,.008,.054],.003,[0,0,-s*.12])
    // Side brackets on two rails across the floor.
    b.box(m.mount,[x+s*.262,floor+.075,z],[.005,.13,.33],.0015)
    b.box(m.mount,[x+s*.275,floor+.012,z],[.031,.005,.33],.0015)
    for(const [h,d] of [[.12,-.13],[.12,.12],[.045,-.13],[.045,.12]])b.cyl(m.edge,[x+s*.267,floor+h,d+z],.012,.006,'x',12)
  }
  b.cyl(m.steel,put([0,.602,.022]),.031,.02,'y',22)
  b.cyl(m.belt,put([0,.614,.022]),.02,.006,'y',18)
  for(const d of [-.14,.13])b.box(m.steel,[x,floor+.018,d+z],[.53,.03,.035],.004)
}

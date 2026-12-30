import {MeshStandardMaterial} from 'three'
import {seq,mix,material} from '../../dacia1300/extSurface.js'
import {dye} from '../../cabins/weave.js'
import {wildBucket} from '../bucket.js'

const sides=[-1,1]
// The sheet between the crew and the engine leans back a little.
export function partition(p,half=.7){
  const z0=.475,floor=.34
  const top=x=>p.roof(z0+.1,x/p.roof(z0,1)[0])[1]-.05
  return (u,t)=>{
    const wide=mix(half,p.roof(z0,1)[0]-.03,Math.max(0,(t-.45)/.55)**1.2),x=u*wide
    return [x,mix(floor,top(x),t),z0+.1*t]
  }
}
// Opening for the mirror, in the partition's own measures.
export const backWindow={half:.54,low:.715,high:.885}
// Lay a sheet over the partition in four pieces around that opening.
export function aroundWindow(draw,[u0,u1],[t0,t1],n=26,rows=12){
  const {half,low,high}=backWindow,rise=Math.max(3,Math.round(rows*.3))
  draw(seq(n,u0,u1),seq(rows,t0,low))
  draw(seq(n,u0,u1),seq(3,high,t1))
  draw(seq(6,u0,-half),seq(rise,low,high))
  draw(seq(6,half,u1),seq(rise,low,high))
}
const opening=(at,lift)=>{
  const {half,low,high}=backWindow,r=.035,pts=[]
  for(const [u,t,a0] of [[half,high,0],[-half,high,1],[-half,low,2],[half,low,3]])for(let i=0;i<4;i++){
    const a=(a0+i/3)*Math.PI/2
    pts.push(at(u-Math.sign(u)*r*1.6+r*1.6*Math.cos(a),t-(t===high?1:-1)*r+r*Math.sin(a),lift))
  }
  return pts
}
export function windowSeal(b,rubber,at,lift=0){b.line(rubber,opening(at,lift),.0095,8,90,true)}

const perspex=new MeshStandardMaterial({name:'Partition window',color:0x6d7a7c,transparent:true,opacity:.2,roughness:.14,metalness:0,depthWrite:false,side:2})
// Bare sheet behind the seats, between the crew and the engine.
export function bulkhead(b,m,p,half=.7){
  const at=partition(p,half),{low,high,half:wide}=backWindow
  aroundWindow((us,ts)=>b.grid(m.trim,us,ts,at),[-1,1],[0,1],16,10)
  b.grid(perspex,6,2,(u,t)=>at(mix(-wide,wide,u),mix(low,high,t)))
  windowSeal(b,m.rubber,(u,t)=>{const [x,y,z]=at(u,t);return [x,y,z-.003]})
  for(const t of [.2,.36,.52])b.line(m.trim,seq(14,-.93,.93).map(u=>{const [x,y,z]=at(u,t);return [x,y,z-.004]}),.007,6,18)
  for(const s of sides)for(const t of [.1,.3,.5,.7,.9]){
    const [x,y,z]=at(s*.95,t)
    b.cyl(m.steel,[x,y,z-.004],.006,.004,'z',8)
  }
}

export const bareRoof=()=>material('Bare painted roof',0xb9b8b0,.55)
export const bareFloor=()=>material('Bare painted floor',0x767a7b,.55,.12)
export const cagePaint=()=>material('Cage paint',0xc9c9c2,.36,.08)
// The tubes ahead of the main hoop. They bend with the body around them.
export function cage(b,m,p,tube){
  const pane=t=>p.windscreen(-1,.9,t,-.055),mirror=([x,y,z],s)=>[s*Math.abs(x),y,z]
  for(const s of sides){
    const roof=z=>{const [x,y]=p.roof(z,.86);return [s*Math.abs(x),y-.041,z]}
    b.line(tube,[[s*.632,.37,-.6],[s*.638,.72,-.655],...[.03,.35,.7,.94].map(t=>mirror(pane(t),s)),roof(0),roof(.22),roof(.44)],.019,10,52)
    b.rod(tube,[s*.63,.419,-.6],[s*.632,.86,.44],.019,12)
    b.rod(tube,[s*.636,.785,-.657],[s*.63,.43,.43],.019,12)
    b.rod(m.rubber,[s*.6305,.64,-.079],[s*.632,.84,.393],.0265,12)
    b.box(tube,[s*.63,.592,-.19],[.012,.09,.1],.003)
    b.box(tube,[s*.63,.366,-.6],[.075,.006,.09],.002)
  }
  const [l,r]=sides.map(s=>mirror(pane(.95),s))
  b.line(tube,[l,[0,l[1]+.018,l[2]+.012],r],.0185,10,20)
  // Bar behind the dash, carrying the column.
  b.rod(tube,[-.637,.722,-.654],[.637,.722,-.654],.0185,12)
  // Bar for the shoulder belts, just ahead of the partition.
  b.rod(tube,[-.63,.866,.447],[.63,.866,.447],.019,12)
}

export const barePaint=dye(0x767a7b,.55,.12)
const alloy=dye(0xaeb2b4,.43,.46),paint=barePaint,black=dye(0x141517,.7),steel=dye(0x3b3e40,.4,.6)
const shine=dye(0xdcdad3,.22,.82),red=dye(0xb3201a,.32,.1),rubber=dye(0x1b1c1e,.8)
const seatCloth={centre:dye(0x47494e,.93),side:dye(0x1d1e21,.9),piping:dye(0xa1221a,.7),shell:dye(0x75663c,.46,.03),
  edge:black,belt:dye(0xa01c14,.74),steel,mount:alloy}
// Two seats, the gear linkage and what else stands on the bare floor.
const fibre={maxi:dye(0x75663c,.46,.03),varf:dye(0x2b2d30,.4,.1),coasta:dye(0xb9b5a6,.42,.02)}
// `rear` is where the floor ends, `pipes` whether the water runs through the cabin.
export function maxiFurniture(b,[dx,y,z],floor,wild='maxi',rear=.47){
  const pipes=wild==='maxi',cloth={...seatCloth,shell:fibre[wild]}
  for(const s of sides)wildBucket(b,cloth,dx+s*.35,[y,z],floor)
  b.box(paint,[0,floor+.045,(rear-.51)/2],[.15,.085,rear+.51],.012)
  if(pipes)for(const s of sides){
    b.rod(alloy,[s*.1,floor+.032,-.52],[s*.1,floor+.032,.47],.0185,12)
    for(const q of [-.4,.02,.38])b.box(rubber,[s*.1,floor+.052,q],[.046,.012,.022],.003)
  }
  // Lever box at knee height; the knob is where the driver's glove meets it.
  const foot=[0,floor+.19,-.165+z],knob=[0,.806+y,-.106+z]
  for(const s of sides)b.grid(alloy,[0,1],[[-.13,-.12],[.13,-.12],[.035,.018],[-.035,.018],[-.13,-.12]],(k,[d,h])=>[s*(.038+.004*k),foot[1]+h,foot[2]+d])
  b.box(alloy,[0,foot[1]+.018,foot[2]],[.08,.005,.074],.001)
  b.blob(steel,[0,foot[1]+.018,foot[2]],[.02,.016,.02],null,14)
  b.rod(shine,[0,foot[1],foot[2]],knob,.0068,10)
  b.blob(alloy,knob,[.0255,.0285,.0255],null,20)
  b.rod(shine,[.02,floor+.098,foot[2]+.02],[.02,floor+.098,rear],.009,10)
  // Foot of the hydraulic handbrake.
  b.box(steel,[-.034,.516+y,.094+z],[.069,.05,.2],.005)
  b.rod(paint,[-.034,floor+.08,.05+z],[-.034,.5+y,.05+z],.02,10)
  b.rod(paint,[-.034,floor+.08,.16+z],[-.034,.5+y,.16+z],.02,10)
  for(const s of sides){
    b.box(alloy,[dx+s*.35,floor+.006,-.36],[.46,.006,.36],.001)
    for(let i=0;i<9;i++)for(let j=0;j<7;j++)b.cyl(black,[dx+s*.35-.2+.05*i,floor+.0095,-.51+.05*j],.0085,.0012,'y',8)
  }
  // Fire extinguisher ahead of the co-driver's seat.
  const at=[dx+.36,floor+.075,-.33+z]
  b.cyl(red,at,.052,.27,'x',24)
  for(const s of sides)b.blob(red,[at[0]+s*.135,at[1],at[2]],[.028,.052,.052],null,18)
  b.cyl(shine,[at[0]+.18,at[1],at[2]],.013,.05,'x',14)
  for(const s of sides)b.cyl(shine,[at[0]+s*.08,at[1],at[2]],.0535,.012,'x',24)
}

// Inside of a door: the painted frame shows around a single aramid panel.
const golden=dye(0x7d6d40,.46,.03),carbon=dye(0x303236,.4,.1),strap=dye(0xa81d15,.72)
export function bareDoor(b,face,s,paint,wild){
  const aramid=wild==='varf'?carbon:golden
  const skin=dye(paint.getHex(),.34,.1),ribbon=v=>1-Math.abs(2*v-1)**22
  b.grid(skin,seq(14,.02,.98),[0,.01,.5,.985,1],(u,v)=>face(u,mix(.03,.985,v),.002+.004*ribbon(v)))
  b.grid(aramid,[.055,.06,.3,.6,.9,.935,.94],[.1,.108,.4,.7,.792,.8],(u,t)=>face(u,t,u>.056&&u<.939&&t>.101&&t<.799?.0095:.004))
  b.line(black,[[.055,.1],[.5,.1],[.94,.1],[.94,.45],[.94,.8],[.5,.8],[.055,.8],[.055,.45],[.055,.1]].flatMap(([u,t],i,all)=>i?[[mix(all[i-1][0],u,.03),mix(all[i-1][1],t,.03)],[mix(all[i-1][0],u,.97),mix(all[i-1][1],t,.97)]]:[]).map(([u,t])=>face(u,t,.0088)),.0032,6,90)
  for(const u of [.09,.36,.63,.905])for(const t of [.13,.77])b.cyl(shine,face(u,t,.0115),.0085,.004,'x',14)
  b.line(black,seq(12,.03,.972).map(u=>face(u,.985,.006)),.011,8,36)
  // Webbing loop and the bare lever of the lock.
  const loop=k=>face(mix(.6,.86,k),.68-.055*(1-(2*k-1)**2),.012+.03*(1-(2*k-1)**4))
  b.grid(strap,seq(16),2,(k,v)=>{const [x,y,z]=loop(k);return [x,y+(v-.5)*.036,z]})
  for(const k of [0,1]){const [x,y,z]=loop(k);b.box(steel,[x,y,z],[.006,.046,.026],.002);b.cyl(shine,[x-s*.004,y,z],.0055,.005,'x',8)}
  b.box(steel,face(.44,.72,.013),[.006,.034,.05],.002)
  b.line(shine,[face(.44,.72,.017),face(.455,.721,.034),face(.55,.728,.037)],.005,7,10)
}

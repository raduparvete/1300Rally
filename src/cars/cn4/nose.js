import {CatmullRomCurve3,Vector3} from 'three'
import {seq,pi,mix,smooth,clamp,outline,inset} from '../dacia1300/extSurface.js'
import {noseFace,ridgeRows} from '../dacia1300/extBody.js'
import {laterBonnet} from './bonnet.js'
import {plate} from '../coachworks/hardware.js'
import {onCar,stations} from './place.js'

// Proportions were measured on a square-on photograph of the last saloon
// built, nr. 1.959.730, and checked against two three-quarter views.
const mouth={wide:.374,foot:.606,brow:.739}
const skin=(u,t)=>noseFace(u,t,0,laterBonnet)

// One wide opening: nearly straight along the bonnet, a deep curve below. It
// ends on a row of the sheet it is cut from.
let cut
function opening(){
  if(cut)return cut
  const row=ridgeRows.findIndex(t=>skin(.51,t)[1]>=mouth.brow)
  let end=.51
  for(let i=0;i<8;i++)end*=mouth.wide/skin(end,ridgeRows[row])[0]
  const [,high,front]=skin(end,ridgeRows[row])
  const across=x=>Math.min(1,Math.abs(x)/mouth.wide)
  return cut={row,end,front,
    lower:x=>mix(high,mouth.foot,Math.max(0,1-across(x)**3.2)**.52),
    upper:x=>high+.003*(1-across(x)**2)}
}

// The closing panel of the nose. The bonnet lip above the opening lifts with
// the lid. The rows are those of the wings, so that no seam can open up.
export function nosePanel(b,m,lid,columns){
  const {row,end,lower,upper}=opening()
  const uv=(_u,_v,[x,y])=>[.5+x*.5,y],line=ridgeRows[row]
  const inner=[...[1,.993,.98,.96,.93].map(k=>-k*end),...columns.filter(u=>Math.abs(u)<.91*end),...[.93,.96,.98,.993,1].map(k=>k*end)]
  const under=(u,t)=>{
    const [x,y,z]=skin(u,t),[,edge]=skin(u,line)
    return [x,y+(lower(x)-edge)*smooth(clamp((y-.5)/(edge-.5))),z]
  }
  const over=(u,t)=>{
    const [x,y,z]=skin(u,t),[,edge]=skin(u,line),[,top]=skin(u,1)
    return [x,y+(upper(x)-edge)*(1-smooth(clamp((y-edge)/(top-edge)))),z]
  }
  const low=ridgeRows.slice(0,row+1),lip=ridgeRows.slice(row),side=.889
  const proud=([x,y,z])=>[x,y,z-.0006]
  for(const s of [-1,1]){
    const flank=[s*end,...columns.filter(u=>u*s>end+.004)].sort((a,b)=>a-b)
    const bonnet=flank.filter(u=>Math.abs(u)<=side)
    b.grid(m.ends,flank,low,skin,uv)
    lid.grid(m.ends,bonnet,lip,skin,uv)
    b.grid(m.ends,flank.filter(u=>Math.abs(u)>=side),lip,skin,uv)
    // Shut line of the bonnet: down to the lamp, then along its lower lip.
    b.line(m.seals,lip.slice().reverse().map(t=>proud(skin(s*side,t))),.0021,5,14)
    b.line(m.seals,bonnet.map(u=>proud(skin(u,line))),.0021,5,16)
  }
  b.grid(m.ends,inner,low,under,uv)
  lid.grid(m.ends,inner,lip,over,uv)
  // Turned edge of the opening.
  const xs=inner.map(u=>skin(u,line)[0]),z=opening().front
  const loop=[...xs.map(x=>[x,lower(x)]),...xs.slice().reverse().slice(1).map(x=>[x,upper(x)])]
  b.grid(m.ends,loop,[0,1],([x,y],d)=>[x,y,z+.017*d],(u,d,[x,y])=>[.5+x*.5,y])
}

// Five broad blades across a dark duct, clipped by the curved lower lip.
function grille(b,m){
  const {lower,upper,front}=opening(),{wide}=mouth
  const reach=y=>{
    let a=0,d=wide
    for(let i=0;i<24;i++){const x=(a+d)/2;if(lower(x)<y)a=x;else d=x}
    return a+.004
  }
  b.grid(m.grille,seq(22,wide+.02,-wide-.02),seq(6,.59,.752),(x,y)=>[x,y,front+.047])
  // The moulding carries its own rim just inside the painted edge.
  const xs=[...seq(24,-wide+.0045,wide-.0045)]
  const rim=[...xs.map(x=>[x,Math.min(upper(x)-.002,lower(x)+.002)]),...xs.slice().reverse().map(x=>[x,upper(x)-.002])]
  rim.push(rim[0])
  b.grid(m.slats,rim,[[0,.03],[-.12,-.0002],[.3,-.0012],[1,.0022],[1,.02]],([x,y],[k,d])=>[x*(1-.013*k),mix(y,.68,.085*k),front+d])
  for(const x of seq(17,-.333,.333))
    b.grid(m.slats,1,[[lower(x),.016],[upper(x),.016]],(u,[y,d])=>[x+.0024*(1-2*u),y,front+d])
  // Each blade leans back from its front edge and shows a lit upper face.
  const blade=[[-.0076,.034],[-.0086,.012],[-.007,.0062],[-.002,.0042],[.0037,.0062],[.0078,.015],[.008,.034]]
  for(const y of [.6275,.6515,.6755,.6995,.7225]){
    const w=reach(y-.0082)
    b.grid(m.slats,seq(28,w,-w),blade,(x,[h,d])=>[x,y+h+.0025*(1-(x/wide)**2),front+d])
  }
  for(const s of [-1,1])b.cyl(m.trim,[s*.343,.7245,front+.0045],.0052,.004,'z',10)
  const shield=(u,v)=>{
    const taper=v>.5?1-.07*(v-.5):Math.max(.03,1-((.5-v)/.5)**1.7)**.8
    return [(.5-u)*.0475*taper,.6265+.0625*v,front-.0075-.0015*Math.sin(pi*u)]
  }
  b.box(m.slats,[0,.6195,front-.0005],[.0125,.024,.007],.003)
  b.cyl(m.steel,[0,.6185,front-.0045],.0036,.002,'z',9)
  b.grid(m.badge,9,18,shield)
  b.line(m.trim,[...seq(16,0,1).map(v=>shield(0,v)),...seq(6,0,1).slice(1).map(u=>shield(u,1)),...seq(16,1,0).slice(1).map(v=>shield(1,v))],.0016,6,70,true)
}

// One wide unit per side. The inner end is a quarter ellipse, the bottom is
// flat, and the clear turn signal rounds off the upper corner of the wing.
const lamp={inner:.409,outer:.7125,low:.6225,high:.7485,split:.6375}
const curve=(v,n)=>1-Math.sqrt(Math.max(0,1-Math.max(0,v)**n))
const innerEdge=v=>lamp.inner+.092*curve(v,2.3)+.012*Math.max(0,1-v/.075)**2
const outerEdge=v=>lamp.outer-.052*curve(v,2.4)-.004*Math.max(0,1-v/.09)**2
function lampFace(b,m,s,face){
  const height=(a,v)=>mix(lamp.low,lamp.high,v)+.002*Math.sin(pi*clamp((a-lamp.inner)/.3))
  const rows=[0,.02,.05,.09,.16,.26,.38,.5,.62,.73,.82,.89,.94,.97,.99,1]
  // Behind the glass the surface leans back less than the wing around it.
  const patch=(mat,from,to,d,grow=0,crown=0,n=22)=>b.grid(mat,s>0?seq(n,1,0):n,rows,(u,v)=>{
    const lo=from(v)-grow,hi=to(v)+grow,x=mix(lo,hi,u),y=height(x,v)+grow*(2*v-1)*.8
    return [s*x,y,face-d-crown*Math.sin(pi*u)*Math.sin(pi*v)]
  },(u,v)=>{
    const lo=from(0),hi=Math.max(to(0),to(.5)),x=mix(from(v),to(v),u),a=(x-lo)/(hi-lo)
    return [s>0?1-a:a,v]
  })
  const edge=k=>()=>lamp.split+k
  patch(m.grille,innerEdge,outerEdge,.0022,.0024)
  patch(m.trim,innerEdge,edge(-.0014),.0044,.0002)
  patch(m.head,v=>innerEdge(v)+.0034,edge(-.0044),.0062,0,.0085,26)
  patch(m.trim,edge(.0014),outerEdge,.0044,.0002,0,10)
  patch(m.position,edge(.0044),v=>outerEdge(v)-.003,.0062,0,.005,12)
}

// The moulding hangs from wheel arch to wheel arch: a rounded shelf, a groove,
// a plain face with a low air slot, and a lip that tucks under.
const crown=[[.578,-.085],[.5865,-.042],[.5885,-.022],[.5872,-.009],[.5828,.001],[.5755,.0072],[.565,.0098],[.554,.0095],[.5455,.0078],[.541,.0045],[.5388,.0002]]
const wall=[[.5388,.0002],[.5355,.0012],[.5305,.0042],[.52,.0062],[.49,.0078],[.455,.0076],[.438,.0068]]
const chin=[[.366,.0042],[.351,.0008],[.334,-.0075],[.317,-.0195],[.3015,-.0375],[.294,-.06],[.293,-.095]]
export const frontPlan=[[0,-2.096],[.15,-2.0915],[.3,-2.0755],[.45,-2.045],[.57,-2.006],[.665,-1.961],[.73,-1.908],[.773,-1.84],[.7925,-1.76],[.7985,-1.67],[.803,-1.56],[.8065,-1.44],[.807,-1.4]]
const slot={wide:.302,low:.366,high:.438,round:.014}

function bumper(fore,m){
  const line=new CatmullRomCurve3([...frontPlan.slice(1).reverse().map(([x,z])=>new Vector3(-x,0,z)),
    ...frontPlan.map(([x,z])=>new Vector3(x,0,z))])
  const spot=stations(line,.1,.9)
  // Both ends follow the edge of the wheel arch, a finger's width in front.
  const end=y=>{
    const t=clamp((y-.319)/.305)
    return -1.2205-.349*(1-t**2.12)**(1/2.12)-.011
  }
  const point=(t,y,d)=>{
    const a=line.getPoint(t),n=line.getTangent(t)
    const k=clamp((a.z+1.86)/.46),z=a.z>-1.86?mix(-1.86,end(y),k):a.z
    return [a.x+n.z*d,y,z-n.x*d]
  }
  const at=(t,[y,d])=>point(t,y,d)
  const front=[.7,.66,.62,.58,.54,.49,.44,.39,.345,slot.wide,.297,.29,.27,.22,.165,.11,.055]
  const xs=[...front,0,...front.slice().reverse().map(x=>-x)]
  const side=seq(20,0,spot(-.722)),turned=side.map(t=>1-t)
  const columns=[...turned,...xs.map(spot),...side.slice().reverse()]
  for(const band of [crown,wall,chin])fore.grid(m.mould,columns,band.slice().reverse(),at)
  const inside=xs.filter(x=>Math.abs(x)<=slot.wide+1e-6)
  const deep=y=>mix(.0042,.0068,smooth((y-slot.low)/(slot.high-slot.low)))
  for(const s of [1,-1]){
    const edge=spot(s*slot.wide)
    fore.grid(m.mould,columns.filter(t=>s>0?t>=edge-1e-6:t<=edge+1e-6),5,(t,v)=>{const y=mix(slot.low,slot.high,v);return point(t,y,deep(y))})
    // Blank covers where a dearer model would carry its fog lamps.
    const blank=(u,v,d=0)=>{
      const a=s>0?1-u:u,x=.345+a*(.262-.05*(1-v)**1.6),y=mix(.3765,.4335,v)
      return point(spot(s*x),y,deep(y)+d)
    }
    fore.line(m.grille,outline((u,v)=>blank(u,v,.0002),.09,.3,0,7,14),.0016,5,96,true)
    inset(fore,m.mould,(u,v)=>blank(mix(.012,.988,u),mix(.04,.96,v),.0016),.09,.3,7,18)
    fore.cyl(m.grille,point(spot(s*.327),.386,.0052),.0042,.002,'z',10)
  }
  const pinch=x=>slot.round*(1-Math.sqrt(1-clamp((Math.abs(x)-slot.wide+slot.round)/slot.round)**2))
  const under=x=>slot.low+pinch(x),over=x=>slot.high-pinch(x)
  fore.grid(m.mould,inside,2,(x,v)=>{const y=mix(slot.low,under(x),v);return point(spot(x),y,deep(y))})
  fore.grid(m.mould,inside,2,(x,v)=>{const y=mix(over(x),slot.high,v);return point(spot(x),y,deep(y))})
  const lip=[...inside.slice().reverse().map(x=>[x,under(x)]),...inside.map(x=>[x,over(x)])]
  fore.grid(m.mould,[...lip,lip[0]],[-.045,.0045],([x,y],d)=>point(spot(x),y,d))
  fore.grid(m.grille,seq(16,.31,-.31),1,(x,v)=>point(spot(x),mix(.358,.446,v),-.043))
  fore.grid(m.slats,seq(16,.3,-.3),[[-.004,-.03],[-.004,-.011],[.004,-.011],[.004,-.03]],(x,[h,d])=>point(spot(x),.401+h,d))
  for(const x of [-.15,0,.15])fore.box(m.slats,point(spot(x),.402,-.022),[.012,.074,.022],.003)
  // Rolled ends in front of the wheels, with their fixing screw.
  const section=[...chin.slice().reverse(),...seq(4,.366,.438).slice(1,-1).map(y=>[y,deep(y)]),...wall.slice().reverse(),...crown.slice(1).reverse()]
  for(const t of [0,1])fore.grid(m.mould,1,section,(u,[y,d])=>point(t,y,mix(d,-.05,t?1-u:u)))
}

export function front(b,m,fore){
  grille(b,m)
  for(const s of [-1,1])lampFace(b,m,s,opening().front)
  const f=onCar(fore)
  bumper(f,m)
  plate(f,m,-1,.4835,-2.108,0,.497)
}

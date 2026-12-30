import {CatmullRomCurve3,Vector3} from 'three'
import {seq,pi,mix,smooth,clamp,outline,inset} from '../dacia1300/extSurface.js'
import {plate,beforeShaping} from './hardware.js'
import {papucGrille} from './sheet.js'

// Parts given where they sit on the finished car. The panels are drawn
// flat and the whole nose is bowed afterwards, see shapeEnds().
export const placed=(b,p)=>mounted(b,q=>beforeShaping(p,q))
export function mounted(b,at){
  return {...b,
    grid:(mat,u,v,fn,uv)=>b.grid(mat,u,v,(...a)=>at(fn(...a)),uv),
    line:(mat,pts,...r)=>b.line(mat,pts.map(at),...r),
    rod:(mat,a,c,...r)=>b.rod(mat,at(a),at(c),...r),
    box:(mat,q,...r)=>b.box(mat,at(q),...r),
    cyl:(mat,q,...r)=>b.cyl(mat,at(q),...r),
    blob:(mat,q,...r)=>b.blob(mat,at(q),...r)
  }
}

// Five thin blades across a dark duct, clipped by the curved lower lip.
function grille(b,m,p){
  const {wide,upper,lower}=papucGrille,front=p.nose
  const reach=y=>{
    let a=0,d=wide
    for(let i=0;i<24;i++){const x=(a+d)/2;if(lower(x)<y)a=x;else d=x}
    return a-.002
  }
  b.grid(m.grille,seq(20,wide+.012,-wide-.012),seq(6,.622,upper(0)+.004),(x,y)=>[x,y,front+.043])
  for(const x of seq(15,-.301,.301))
    b.grid(m.slats,1,[[lower(x)-.004,.011],[upper(x)+.004,.011]],(u,[y,d])=>[x+.0022*(1-2*u),y,front+d])
  const blade=[[-.0058,.031],[-.0066,.009],[-.005,.004],[0,.0022],[.005,.004],[.0066,.009],[.0058,.031]]
  for(const y of [.6535,.6765,.6995,.7225]){
    const w=reach(y-.0066)
    b.grid(m.slats,seq(26,w,-w),blade,(x,[h,d])=>[x,y+h,front+d])
  }
  const shield=(u,v)=>[(.5-u)*.05*Math.sqrt(.1+.90*Math.min(1,2.1*v)),.659+.069*v,front-.0055]
  b.grid(m.badge,11,11,shield)
  b.line(m.trim,outline(shield,.07,.07),.0022,6,46,true)
  b.box(m.slats,[0,.694,front+.006],[.02,.04,.018],.003)
}

// One wide unit per side behind a common glass. The inner end rises in a
// quarter circle, the outer end leans away with the wing.
export function lampOutline(a,v){
  const x=mix(.385+.012*v+.052*v**4,.696-.01*v-.034*Math.max(0,v)**2.6,a)
  return [x,.6545+.0035*a+(.1145-.0035*a+.0045*Math.sin(pi*a))*v-.012*v**6*a**6]
}
function lamps(b,m,p,s){
  const lens=(u,v,d=0)=>{
    const a=s>0?1-u:u,[x,y]=lampOutline(a,v)
    return [s*x,y,p.nose-.005-.0085*Math.sin(pi*clamp(u))*Math.sin(pi*clamp(v))-d]
  }
  const panel=(a,d)=>(u,v,l)=>lens(mix(a,d,u),v,l)
  const main=s>0?panel(.292,1):panel(0,.708),turn=s>0?panel(0,.279):panel(.721,1)
  // The shadowed recess behind the unit shows as a fine even gap.
  inset(b,m.grille,(u,v)=>lens(mix(-.014,1.014,u),mix(-.045,1.045,v),-.0035),.05,.13,7,22)
  inset(b,m.head,main,.045,.13,9,24)
  b.line(m.steel,outline(main,.045,.13,-.0005,6,20),.0018,6,96,true)
  // Clear turn signal with an amber bulb in a silvered bowl of its own.
  inset(b,m.trim,(u,v)=>turn(u,v,-.002),.08,.11,6)
  inset(b,m.position,(u,v)=>turn(mix(.045,.955,u),mix(.035,.965,v),.0012),.08,.11,8)
  // Oval repeater flush on the wing, tipped along the crease.
  const side=(u,v,d)=>{const z=-1.085+.078*(u-.5),y=.805+.037*(v-.5)-.004*(u-.5);return [s*(p.sideWidth(z,y)+d),y,z]}
  const oval=(u,v,d)=>side(s<0?u:1-u,v,d)
  inset(b,m.slats,(u,v)=>oval(u,v,.0008),.3,.5,8,18)
  inset(b,m.amber,(u,v)=>oval(mix(.045,.955,u),mix(.08,.92,v),.0022+.0085*Math.sin(pi*u)**.5*Math.sin(pi*v)**.5),.3,.5,9,20)
}

// Deep moulding from one front wheel to the other: a black cap along the
// top, the coloured shell, and one long opening for air and fog lamps.
const cap=[[.626,-.088],[.633,-.036],[.6325,-.014],[.6295,-.002],[.6235,.0065],[.613,.0112],[.599,.0127],[.591,.0115],[.587,.0075],[.584,.0005]]
const shell=[[.584,.0005],[.5775,.0045],[.565,.008],[.546,.0105],[.52,.0112],[.493,.0108]]
const skirt=[[.392,.0045],[.362,-.0025],[.341,-.0125],[.327,-.027],[.32,-.05],[.319,-.09]]
export const plan=[[0,-2.252],[.15,-2.245],[.3,-2.222],[.45,-2.18],[.585,-2.133],[.7,-2.093],[.762,-2.055],[.795,-1.99],[.806,-1.9],[.804,-1.75],[.793,-1.575]]
const opening={wide:.627,low:.397,high:.4875,round:.044}
const rounded=x=>{
  const {wide,round}=opening,t=clamp((Math.abs(x)-wide+round)/round)
  return round*(1-Math.sqrt(1-t*t))
}
const under=x=>opening.low+rounded(x),over=x=>opening.high-rounded(x)

function bumper(fore,m,p){
  const curve=new CatmullRomCurve3([...plan.slice(1).reverse().map(([x,z])=>new Vector3(-x,0,z)),
    ...plan.map(([x,z])=>new Vector3(x,0,z))])
  const spot=x=>{
    let a=.04,d=.96
    for(let i=0;i<26;i++){const t=(a+d)/2;if(curve.getPoint(t).x<x)a=t;else d=t}
    return (a+d)/2
  }
  // Behind the corner the moulding ends along the edge of the wheel arch.
  const end=y=>-1.575-.213*clamp((.63-y)/.246)**.75
  const point=(t,y,d)=>{
    const a=curve.getPoint(t),n=curve.getTangent(t)
    const z=a.z>-1.95?mix(-1.95,end(y),(a.z+1.95)/.375):a.z
    return [a.x+n.z*d,y,z-n.x*d]
  }
  const at=(t,[y,d])=>point(t,y,d)
  const front=[.725,.68,.65,.638,.627,.62,.609,.596,.583,.55,.5,.45,.4,.34,.28,.22,.16,.1,.05]
  const xs=[...front,0,...front.slice().reverse().map(x=>-x)]
  const side=seq(17,0,spot(-.755)),turned=side.map(t=>1-t)
  const columns=[...turned,...xs.map(spot),...side.slice().reverse()]
  fore.grid(m.slats,columns,cap.slice().reverse(),at)
  fore.grid(m.ivory,columns,shell.slice().reverse(),at)
  fore.grid(m.ivory,columns,skirt.slice().reverse(),at)
  // The face between those two bands, left open in the middle.
  const face=y=>mix(.0045,.0108,smooth((y-.392)/.101))
  const inside=xs.filter(x=>Math.abs(x)<=opening.wide+1e-6)
  for(const s of [1,-1]){
    const outer=columns.filter(t=>s>0?t>=spot(opening.wide)-1e-6:t<=spot(-opening.wide)+1e-6)
    fore.grid(m.ivory,outer,seq(4,.392,.493),(t,y)=>point(t,y,face(y)))
  }
  fore.grid(m.ivory,inside,3,(x,v)=>{const y=mix(.392,under(x),v);return point(spot(x),y,face(y))})
  fore.grid(m.ivory,inside,3,(x,v)=>{const y=mix(over(x),.493,v);return point(spot(x),y,face(y))})
  const lip=[...inside.slice().reverse().map(x=>[x,under(x)]),...inside.map(x=>[x,over(x)])]
  fore.grid(m.slats,[...lip,lip[0]],[-.052,.003],([x,y],d)=>point(spot(x),y,d))
  for(const t of [0,1])fore.grid(m.slats,1,[...skirt.slice().reverse(),...shell.slice().reverse(),...cap.slice(1).reverse()],
    (u,[y,d])=>point(t,y,mix(d,-.05,t?1-u:u)))
  // Air for the radiator between the lamps.
  fore.grid(m.grille,seq(18,.42,-.42),1,(x,v)=>point(spot(x),mix(.388,.498,v),-.049))
  for(const y of [.4145,.4315,.4485,.4655])fore.grid(m.slats,seq(18,.404,-.404),[[-.0035,-.034],[-.0035,-.017],[.0035,-.017],[.0035,-.034]],
    (x,[h,d])=>point(spot(x),y+h,d))
  for(const x of seq(9,-.36,.36))fore.grid(m.slats,1,[.392,.494],(u,y)=>point(spot(x+.003*(1-2*u)),y,-.0195))
  for(const s of [-1,1]){
    // Fog lamp in a black bezel that fills the rounded end of the opening.
    const pocket=[.405,.44,.48,.52,.56,.583,.596,.609,.62,.6262].map(x=>s*x)
    fore.grid(m.slats,s>0?pocket.slice().reverse():pocket,5,(x,v)=>
      point(spot(x),mix(under(x)+.001,over(x)-.001,v),-.012-.006*Math.sin(pi*v)))
    fore.grid(m.slats,[-.05,-.012].slice(s>0?0:0),2,(d,v)=>point(spot(s*.405),mix(.397,.4875,s>0?1-v:v),d))
    const fog=(u,v,d=0)=>{
      const a=s>0?1-u:u,x=.4175+.166*a-.012*v*a**3
      return point(spot(s*x),.4105+.004*a+(.0655-.004*a)*v,d)
    }
    inset(fore,m.grille,(u,v)=>fog(mix(-.022,1.022,u),mix(-.06,1.06,v),-.0095),.09,.21,5,14)
    inset(fore,m.fog,(u,v)=>fog(u,v,-.0075+.0085*Math.sin(pi*u)*Math.sin(pi*v)),.095,.21,8,17)
    fore.cyl(m.slats,point(s>0?.974:.026,.527,.0115),.0155,.006,'x',18)
  }
}

export function nose(b,m,p,fore){
  grille(b,m,p)
  for(const s of [-1,1])lamps(b,m,p,s)
  if(p.wild)return
  const f=placed(fore,p)
  bumper(f,m,p)
  plate(f,m,-1,.546,-2.279,0,.497)
  // Tubular guard around the number plate, bolted up under the bumper.
  const tube=[[.352,.338,-2.13],[.352,.35,-2.215],[.348,.37,-2.262],[.337,.412,-2.288],[.321,.5,-2.299],[.309,.568,-2.305],
    [.294,.601,-2.309],[.262,.616,-2.313],[.13,.621,-2.319]]
  f.line(m.steel,[...tube.map(([x,y,z])=>[-x,y,z]),[0,.622,-2.321],...tube.slice().reverse()],.0185,10,84)
  f.line(m.steel,[[-.343,.39,-2.28],[-.32,.383,-2.292],[-.15,.38,-2.312],[0,.38,-2.317],[.15,.38,-2.312],[.32,.383,-2.292],[.343,.39,-2.28]],.0175,10,40)
}

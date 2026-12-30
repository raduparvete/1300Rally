import {field,sideAt,topAt,mix,ramp} from './shape.js'
import {lay} from './cut.js'
import {both,bead,loft} from './fit.js'
import {lines} from './lines.js'
import {floorHeight} from './under.js'
import {seq,tau} from '../dacia1300/extSurface.js'

// The luggage bay under the boot lid: a painted gutter with its seal round the
// opening, bare sides with the humps of the wheel arches, and a felt mat over
// the spare. Without the mat the wheel shows in its well.
const {abs,sqrt,max,cos,sin}=Math
const front=1.215,level=.468,inner=.518,well={x:.075,z:1.65,r:.3,y:.272}
const end=x=>1.995-.18*x*x
const flank=z=>mix(.7,.6,ramp(z,1.72,1.93))
const hump=z=>{const d=.425**2-(z-1.315)**2;return d>0?.308+sqrt(d):0}

export function loganBoot(b,gear,m,compact,entry,spare){
  const l=lines(),bare=!!(entry?.battle||entry?.cup),felt=m.felt||m.slats
  const ground=(x,z)=>bare?floorHeight(x,z)+.012:level
  const channel=[[-.006,-.0095],[.01,-.0105],[.013,-.028],[.024,-.03],[.0265,-.01],[.031,-.01],[.033,-.055]]
  const seal=[[.021,-.01],[.0215,.001],[.0265,.004],[.0315,.001],[.032,-.01]]
  const open=[...l.lidSide,...l.lidFoot.slice(1)],hinge=l.lidFront.filter(p=>p[0]<.612)
  for(const [line,toward] of [[open,[-1,0,0]],[hinge,[0,0,1]]]){
    both(b,m.ivory,bead(field,line,channel,toward))
    both(b,m.rubber,bead(field,line,seal,toward))
  }
  // From the flange out to the side, and below the lock down to the end panel.
  const rim=bead(field,open,[[.032,-.05],[.033,-.051]],[-1,0,0]).position
  const from=open.map((_,i)=>[...rim.slice(6*i,6*i+3)])
  const to=from.map(([x,y,z],i)=>i>=l.lidSide.length-6?[x,.6,end(x)]:[flank(max(1.62,z)),mix(y-.03,.94,ramp(y,.8,1.02)),Math.min(1.94,z)])
  both(b,m.ivory,loft([0,.3,.7,1].map(t=>from.map((p,i)=>p.map((v,k)=>mix(v,to[i][k],k===1?t*t:t))))))
  both(b,m.ivory,loft([.61,.54,.44,.36].map(y=>seq(8,0,.6).map(x=>[x,y,end(x)]))))
  const side=z=>{
    const x=flank(z),y=max(hump(z),ground(inner,z)),high=max(y+.03,.77)
    return [[x,.96,z],[x,mix(high,.96,.5),z],[x,high,z],[x-.012,y+.012,z],[inner+.02,y,z],[inner,y-.02,z],[inner,mix(ground(inner,z),y,.4),z],[inner,ground(inner,z),z]]
  }
  both(b,m.ivory,loft([...seq(12,front,1.72),...seq(5,1.733,1.95)].map(side)))
  // Under the parcel shelf, and the back of the rear seat.
  const shelf=[0,.5,1].map(t=>seq(16,-.6,.6).map(x=>[x,mix(1.02,topAt(abs(x),1.64)-.06,t),mix(front+.03,1.7-.22*x*x,t)]))
  lay(b,m.ivory,loft(shelf),null)
  lay(b,bare?m.ivory:felt,loft([.34,.6,.8,1.025].map(y=>seq(16,-.7,.7).map(x=>[x,y,front+.045*(y-.34)]))),null)
  const edge=z=>z>1.9?end:()=>z
  if(!bare)lay(b,felt,loft([...seq(8,front,1.9),2].map(z=>seq(16,-inner-.08,inner+.08).map(x=>[x,level+.004*sin(9*x+7*z),edge(z)(x)]))),null)
  else{
    // Painted floor round the well.
    const n=48,ring=(r,y)=>Array.from({length:n},(_,i)=>{const a=tau*i/n,x=well.x+r*cos(a),z=well.z+r*sin(a);return [x,y??ground(x,Math.min(z,1.95)),z]})
    const outer=Array.from({length:n},(_,i)=>{
      const a=tau*i/n,c=cos(a),s=sin(a),k=Math.min(((c>0?inner:-inner)-well.x)/(c||1e-9),s?((s>0?1.95:front)-well.z)/s:Infinity)
      const x=well.x+k*c,z=well.z+k*s;return [x,ground(x,z),z]
    })
    const lip=ring(well.r+.012)
    lay(b,m.ivory,loft([ring(.001,well.y),ring(well.r-.02,well.y),ring(well.r-.004,well.y+.02),ring(well.r,.34),lip,
      lip.map((p,i)=>{const x=mix(p[0],outer[i][0],.5),z=mix(p[2],outer[i][2],.5);return [x,ground(x,Math.min(z,1.95)),z]}),outer],{loop:true}),null)
    // Cup cars strap the spare down behind the seats instead.
    if(entry.battle)spare(gear,m,well.x,well.y+.006,well.z,.285,compact,entry)
  }
  // Striker, and the kit that every car carries on Romanian roads.
  const z=end(0)+.062
  b.box(m.steel,[0,.7,z],[.075,.012,.03],.003)
  b.line(m.trim,[[-.018,.703,z],[-.016,.728,z],[.016,.728,z],[.018,.703,z]],.0042,6,12)
  const y=ground(-.45,1.6)
  b.cyl(m.red,[-.445,y+.052,1.6],.047,.25,'z',compact?10:22)
  b.blob(m.red,[-.445,y+.052,1.725],[.047,.047,.03])
  b.cyl(m.steel,[-.445,y+.052,1.76],.017,.03,'z',10)
  b.box(m.rubber,[-.445,y+.085,1.755],[.02,.022,.075],.004)
  for(const d of [-.07,.07])b.cyl(m.trim,[-.445,y+.052,1.6+d],.0485,.012,'z',compact?10:22)
  if(!bare)b.box(m.red,[.43,y+.036,1.79],[.13,.07,.2],.012)
  return {z:well.z,depth:bare?well.y:level,sign:1,radius:entry?.battle?.285:0,stop:end(0)+.07,lip:.7,light(x,y,z){
    const corner=Math.min(inner+.06-abs(x),z-front+.02,end(x)-z+.05)
    const wheel=bare&&y<.4?ramp(abs(Math.hypot(x-well.x,z-well.z)-.29),-.02,.09):1
    return mix(.3,1,ramp(y,.36,.86))*mix(.62,1,ramp(corner,0,.16))*mix(.4,1,ramp(z,1.25,1.72))*mix(.35,1,wheel)
  }}
}

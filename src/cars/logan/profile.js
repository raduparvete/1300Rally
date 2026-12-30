import {perch} from '../../drivingViews.js'
import {field,cast,topAt,sideAt,glassAt,slope,hubs,archPoint,archRadius,clamp,mix} from './shape.js'
import {lines} from './lines.js'
import {headroom,recline} from './seating.js'

// What the shared systems ask of any body: dents, doors, crew, dirt, wipers
// and loose panels. Every answer comes from the same skin as the panels.
const curve=rows=>v=>{
  let i=0
  while(i<rows.length-2&&v>rows[i+1][0])i++
  const [a,p]=rows[i],[b,q]=rows[i+1]
  return mix(p,q,clamp((v-a)/(b-a)))
}
// Lower edge of the side glass, then the shoulder of the wings.
const belt=curve([[-2.089,.79],[-1.78,.802],[-1.706,.84],[-1.548,.892],[-1.386,.932],[-1.224,.971],[-1.06,1.004],[-.95,1.0],[-.86,.93],
  [-.612,.929],[.088,.9655],[.2,.972],[.268,.979],[.96,1.0095],[1.11,1.016],[1.45,1.05],[1.606,1.09],[1.775,1.1],[1.958,1.085],[2.06,.9],[2.158,.68]])
const ledge=curve([[-2.089,.45],[-1.9,.62],[-1.78,.702],[-1.628,.7195],[-1.386,.7277],[-1.06,.7275],[-.86,.77],[-.6,.8],[1.1,.78],[1.45,.72],
  [1.606,.68],[1.775,.625],[1.958,.609],[2.158,.45]])
const eaves=curve([[-.834,1.057],[-.63,1.203],[-.493,1.294],[-.352,1.382],[-.279,1.42],[-.202,1.451],[-.121,1.47],[-.038,1.48],[.13,1.4915],
  [.256,1.497],[.507,1.501],[.675,1.4985],[.822,1.491],[.895,1.462],[.959,1.412],[1.065,1.285],[1.11,1.13]])
const lower=curve([[-2.089,.3],[-1.9,.25],[-1.66,.27],[-.98,.23],[-.838,.2285],[1.0155,.2335],[1.66,.31],[1.9,.33],[2.158,.35]])
const reveal=rows=>{const at=curve(rows.map(([z,y])=>[y,z]));return y=>at(y)}
const doors={
  bottom:.317,
  front:reveal([[-.838,.317],[-.85,.38],[-.862,.47],[-.869,.6],[-.87,.786],[-.857,.932],[-.846,1]]),
  centre:reveal([[.128,.317],[.1285,.57],[.14,.765],[.182,1.037],[.222,1.291],[.256,1.4965]]),
  back:reveal([[.785,.317],[.828,.3265],[.854,.358],[.878,.42],[.905,.5],[.937,.577],[.972,.64],[1.013,.684],[1.066,.728],
    [1.0985,.788],[1.1095,.869],[1.1105,1],[1.11,1.11]])
}

let panes
function openings(){
  if(panes)return panes
  const l=lines(),of=(list,a,b)=>curve(list.map(p=>[p[a],p[b]]).sort((p,q)=>p[0]-q[0]))
  const edge=(list,foot,top)=>{
    const z=list.map(p=>p[2]),x=of(list,2,0),[a,b]=foot<top?[Math.min(...z),Math.max(...z)]:[Math.max(...z),Math.min(...z)]
    return {x,a,b}
  }
  return panes={
    front:{...edge(l.screenSide,0,1),foot:of(l.screenFoot,0,2),top:of(l.screenTop,0,2)},
    back:{...edge(l.backSide,1,0),foot:of(l.lidFront,0,2),top:of(l.backTop,0,2)}
  }
}
const unit=v=>{const l=Math.hypot(...v)||1;return v.map(n=>n/l)}
// A point of the front or rear screen: u from side to side, t from foot to top.
function windscreen(end,u,t,d=0){
  const pane=openings()[end<0?'front':'back'],k=Math.abs(u)
  const x=k*pane.x(mix(pane.a,pane.b,t))
  const z=mix(pane.foot(k*pane.x(pane.a)),pane.top(k*pane.x(pane.b)),t)
  const p=[x,topAt(x,z),z]
  if(d){
    const n=slope(field,p,.004)
    p.forEach((v,i)=>{p[i]=v+n[i]*d})
  }
  return [u<0?-p[0]:p[0],p[1],p[2]]
}
const cap=.56
export const loganShape={
  key:'logan',logan:true,eleven:false,sport:false,pickup:false,
  axle:1.315,track:1.475,radius:hubs.height,tyre:.185,sill:.087,
  nose:-2.089,tail:2.158,
  front:[-.834,-.345],back:[1.606,1.112],post:[.182,.256],quarter:[1.111,.822],
  frontArch:[.383,.308,.383,2],rearArch:[.383,.308,.375,2],
  door:[.007,.977],handle:.819,mirrorZ:-.7,
  // The lid is hinged under the windscreen and opens at the nose.
  bonnet:[.7275,-1.19,-2.02,.794],boot:[.646,1.66,1.1],
  bonnetHinge:[-1.13,.965],
  get driver(){return perch('logan').driver},
  // Height and depth of the crowns of the helmets against the saloon's.
  get crown(){
    const [x,y,z]=perch('logan').driver
    return [x,y+headroom,z+recline(1.2)]
  },
  belt,ledge,roofEdge:eaves,floor:lower,
  crease:()=>.62,
  halfWidth:z=>Math.max(sideAt(z,.55),sideAt(z,.7)),
  sideWidth:sideAt,
  arch:rear=>rear?loganShape.rearArch:loganShape.frontArch,
  archHeight(z){
    const end=z<0?-1:1,hub=end<0?hubs.front:hubs.rear
    let a=Math.PI/2
    for(let i=0;i<4;i++)a=Math.acos(clamp((z-hub)/archRadius(end,a),-1,1))
    return archPoint(end,a)[1]
  },
  top:(z,x)=>topAt(Math.abs(x),z),
  roof:(z,u)=>[cap*u,topAt(cap*Math.abs(u),z),z],
  tip:(end,t)=>mix(...(end<0?loganShape.front:loganShape.back),t),
  sideGlass(s,z,t,d=0){
    const y=mix(belt(z),eaves(z),t)
    return [s*(glassAt(z,y)+d),y,z]
  },
  windscreen,
  apertures:doors
}
export const skinNormal=p=>slope(field,p)
// First hit of a ray from outside, for the tests and the fittings.
export const meet=(from,dir,f=field)=>{
  const d=unit(dir),g=(x,y,z)=>-f(x,y,z)
  return cast(g,from,d,0,1.6)
}

import {field,glassAt,topAt,slope,mix} from './shape.js'
import {cut,lattice,strip,through,raw,lay} from './cut.js'
import {lines,windows,side as atSide} from './lines.js'
import {loft} from './fit.js'
import {seq} from '../dacia1300/extSurface.js'

// Windscreen, rear window and door glass with their rubbers. The glass sits a
// little under the painted skin and the printed border closes the edge.
const {max,min,abs}=Math
const N=p=>slope(field,p,.004)
const raise=(p,h)=>{const n=N(p);return p.map((v,k)=>v+n[k]*h)}

// The seal round a door window rises from the paint, rounds over and drops to
// the glass. Offsets run from the edge of the steel into the opening.
const seal=[[-.0028,-.006],[-.0022,-.0005],[-.0005,.0016],[.002,.0022],[.005,.0014],[.0075,-.0008],[.0095,-.004],[.013,-.0075],[.0145,-.0135]]
const waist=[[-.0015,-.004],[-.001,.003],[.0015,.0052],[.012,.0056],[.02,.005],[.0235,.003],[.025,-.002],[.025,-.0135]]
const pane=(x,y,z)=>abs(x)-glassAt(z,y)+.0125
const side={to:([,y,z])=>[z,y],at:(z,y)=>[glassAt(z,y)-.0125,y,z]}

let made
function doorGlass(){
  if(made)return made
  const l=lines()
  return made=[l.windowFront,l.windowRear].map((edge,i)=>{
    const z=edge.map(p=>p[2]),y=edge.map(p=>p[1]),z0=min(...z),z1=max(...z),y0=min(...y),y1=max(...y)
    const glass=cut(pane,side,[[[raw,edge.map(p=>side.at(p[2],p[1]))]]],lattice(z0,z1,y0,y1,.055),{rows:0})
    // The straight run along the waist carries a wide wiper strip.
    const foot=through(windows[i?'rear':'front'].slice(0,i?4:5),atSide,.0115)
    const middle=[[...edge.reduce((a,p)=>[a[0]+p[0]/edge.length,a[1]+p[1]/edge.length,a[2]+p[2]/edge.length],[0,0,0])]][0]
    return {glass,ring:strip(field,edge,seal,{loop:true}),foot:strip(field,foot,flip(foot,waist,middle),{caps:true}),span:[z0,z1,y0,y1]}
  })
}
// strip() offsets to one side of the line. Make that side the opening.
const flip=(line,section,middle)=>{
  const i=line.length>>1,p=line[i],t=line[i+1].map((v,k)=>v-line[i-1][k]),n=N(p)
  const s=[t[1]*n[2]-t[2]*n[1],t[2]*n[0]-t[0]*n[2],t[0]*n[1]-t[1]*n[0]]
  return s.reduce((a,v,k)=>a+v*(middle[k]-p[k]),0)<0?section.map(([x,h])=>[-x,h]):section
}

export function glazing({body},m,shape,entry){
  for(const s of [-1,1])doorGlass().forEach(({glass,ring,foot,span:[z0,z1,y0,y1]},i)=>{
    const b=body.doors?.get(s,i)||body
    lay(b,m.windows,glass,(_x,y,z)=>[s<0?(z-z0)/(z1-z0):1-(z-z0)/(z1-z0),(y-y0)/(y1-y0)],s)
    lay(b,m.mould,ring,null,s)
    lay(b,m.mould,foot,null,s)
  })
  const front=(u,t,h)=>raise(shape.windscreen(-1,u,t),h)
  const back=(u,t,h)=>raise(shape.windscreen(1,u,t),h)
  // The panes. u runs from the car's right to its left, as the wipers expect.
  body.grid(m.windows,34,18,(u,v)=>front((1-2*u)*.945,mix(.052,.95,v),-.002),(u,v)=>[u,v])
  body.grid(m.windows,26,14,(u,v)=>back((2*u-1)*.93,mix(.07,.945,v),-.002),(u,v)=>[u,v])
  // Black border printed on the glass, then the rubber or the pillar trim that
  // closes the gap to the steel.
  const frame=(at,mat,rows,side)=>{
    for(const s of side?[-1,1]:[1])lay(body,mat,loft(rows(s)),null)
  }
  const across=seq(40,-1,1),up=seq(26)
  const pillar=[[.957,-.0012],[.9615,.0022],[.972,.0036],[.984,.0034],[.994,.0016],[1.0,-.004],[1.0,-.014]]
  frame(front,m.frit,s=>[.938,.95,.9615].map(u=>up.map(t=>front(s*u,mix(0,.99,t),-.0016))),true)
  frame(front,m.mould,s=>pillar.map(([u,h])=>up.map(t=>front(s*u,mix(-.0,1,t),h))),true)
  frame(front,m.frit,()=>[.94,.965,.988].map(t=>across.map(u=>front(u*.962,t,-.0016))))
  frame(front,m.mould,()=>[[.985,-.0012],[.9875,.0018],[.9925,.0024],[.998,.0002],[1,-.006],[1,-.013]].map(([t,h])=>across.map(u=>front(u,t,h))))
  frame(front,m.frit,()=>[0,.03,.062].map(t=>across.map(u=>front(u*.962,t,-.0016))))
  const rubber=[[.979,-.0012],[.982,.0012],[.988,.002],[.994,.001],[1,-.004],[1,-.013]]
  frame(back,m.frit,s=>[.926,.955,.981].map(u=>up.map(t=>back(s*u,t,-.0016))),true)
  frame(back,m.mould,s=>rubber.map(([u,h])=>up.map(t=>back(s*u,t,h))),true)
  frame(back,m.frit,()=>[.936,.96,.985].map(t=>across.map(u=>back(u*.968,t,-.0016))))
  frame(back,m.mould,()=>[[.979,-.0012],[.982,.0016],[.989,.0026],[.996,.001],[1,-.005],[1,-.013]].map(([t,h])=>across.map(u=>back(u,t,h))))
  frame(back,m.frit,()=>[0,.04,.08].map(t=>across.map(u=>back(u*.968,t,-.0016))))
  // The heating wires of the rear window are printed by its shader (finishes.js).
  scuttle(body,m.mould)
}

// Slotted panel between the bonnet and the screen.
export function scuttle(b,mat){
  const across=seq(40,-1,1),rib=[]
  for(let i=0;i<=9;i++)rib.push([i/9-.028,-.0085],[i/9-.016,-.0045],[i/9+.016,-.0045],[i/9+.028,-.0085])
  const edge=t=>across.map(u=>{
    const l=lines(),at=list=>{let i=1;const x=abs(u)*.715;while(i<list.length-1&&list[i][0]<x)i++;const [a,b]=[list[i-1],list[i]];return mix(a[2],b[2],max(0,min(1,(x-a[0])/(b[0]-a[0]))))}
    const x=u*.715,z=mix(at(l.bonnetBack)-.004,at(l.screenFoot)+.012,t)
    return [x,topAt(abs(x),z),z]
  })
  lay(b,mat,loft(rib.filter(([t])=>t>=-.03&&t<=1.03).map(([t,h])=>edge(t).map(p=>raise(p,h-.003)))),null)
}

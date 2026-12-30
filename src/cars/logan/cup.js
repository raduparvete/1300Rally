import {field,nose,tailBand,sideAt,topAt,glassAt,slope,mix} from './shape.js'
import {behind,ahead,lines} from './lines.js'
import {gradient,unit,lay} from './cut.js'
import {loft,fan,proud} from './fit.js'
import {bonnetPin} from '../battle/bonnets.js'
import {seq,tau} from '../dacia1300/extSurface.js'
import {patch} from './cupArt.js'

// What the scrutineers want to see on a rally Logan: pins and catches on both
// lids, straps to pull it out of a ditch, flaps, the cut-off switch and stickers.
// Measured off cup cars of 2010.
const {sin,cos,PI,abs,hypot}=Math
const off=(p,h,f=field)=>{const n=unit(gradient(f,p));return p.map((v,k)=>v+n[k]*h)}

// Tape of a given width along a line of [y, z] points, both faces and the edges.
function tape(b,mat,x,half,line,thick=.0022){
  const rows=line.map(([y,z],i)=>{
    const [a,c]=line[Math.max(0,i-1)],[d,e]=line[Math.min(line.length-1,i+1)],l=hypot(d-a,e-c)||1,ny=(e-c)/l*thick/2,nz=-(d-a)/l*thick/2
    return [[-1,1],[1,1],[1,-1],[-1,-1],[-1,1]].map(([u,k])=>[x+u*half,y+k*ny,z+k*nz])
  })
  b.grid(mat,5-1,rows.length-1,(u,v)=>rows[Math.round(v*(rows.length-1))][Math.round(u*4)])
}

// Extension spring over a short bracket on the lid, hooked into the bumper.
function bootCatch(lid,bumper,m,s){
  const seat=behind(.437,.796),foot=behind(.419,.6535,tailBand)
  const n=unit(gradient(field,seat)),tilt=-Math.asin(n[1]),k=unit(gradient(tailBand,foot))
  const at=(p,d,N=n)=>[s*(p[0]+N[0]*d),p[1]+N[1]*d,p[2]+N[2]*d]
  lid.box(m.trim,at(seat,.0015),[.044,.021,.003],.0012,[tilt,0,s*.18])
  for(const x of [-.014,.014])lid.blob(m.steel,at([seat[0]+x,seat[1]+x*.18*s,seat[2]],.0035),[.004,.004,.0022],[tilt,0,0],10)
  lid.line(m.trim,[at(seat,.002),at(seat,.013),at([seat[0]-.001,seat[1]-.012,seat[2]],.0135),at([seat[0]-.002,seat[1]-.017,seat[2]],.0085)],.0026,8,14)
  // The coil, tight at both ends, runs down over the edge of the lid.
  const a=at([seat[0]-.0015,seat[1]-.014,seat[2]],.0105),c=at([foot[0],foot[1]+.013,foot[2]],.0095,k),d=c.map((v,i)=>v-a[i]),l=hypot(...d),t=d.map(v=>v/l)
  const u=unit([t[1]*n[2]-t[2]*n[1],t[2]*n[0]*s-t[0]*n[2],t[0]*n[1]-t[1]*n[0]*s]),w=[t[1]*u[2]-t[2]*u[1],t[2]*u[0]-t[0]*u[2],t[0]*u[1]-t[1]*u[0]]
  const turns=23,steps=turns*9,coil=seq(steps).map((q,i)=>{const g=i*tau/9;return a.map((v,j)=>v+d[j]*mix(.1,.9,q)+.0054*(u[j]*cos(g)+w[j]*sin(g)))})
  lid.line(m.trim,coil,.0013,4,steps)
  for(const [p,q] of [[0,.11],[.89,1]])lid.rod(m.trim,a.map((v,j)=>v+d[j]*p),a.map((v,j)=>v+d[j]*q),.0015,6)
  // Its eye on the bumper, with two pop rivets.
  const lean=-Math.asin(Math.max(-1,Math.min(1,k[1])))
  bumper.box(m.trim,at(foot,.001,k),[.034,.012,.0024],.001,[lean,0,0])
  bumper.line(m.trim,[at([foot[0]-.004,foot[1],foot[2]],.001,k),at([foot[0]-.003,foot[1]+.011,foot[2]],.011,k),at([foot[0]+.003,foot[1]+.011,foot[2]],.011,k),at([foot[0]+.004,foot[1],foot[2]],.001,k)],.0018,6,12)
  for(const x of [-.012,.012])bumper.blob(m.steel,at([foot[0]+x,foot[1],foot[2]],.0026,k),[.0032,.0022,.0032],null,8)
}

function straps({front,rear},m){
  // Red webbing, folded double and stitched, out of the hole for the towing eye.
  const band=proud(nose,.0035),face=y=>ahead(.498,y,y>.476?band:nose)[2],z=face(.497)
  tape(front,m.strap,.498,.0215,[[.499,z+.03],[.4985,z-.004],[.4955,z-.0135],[.486,z-.0185],[.46,face(.46)-.012],[.425,face(.425)-.0095],[.4,face(.4)-.011],[.3935,face(.4)-.0145],[.396,face(.4)-.0195],[.43,face(.43)-.0185],[.465,face(.465)-.0225],[.488,z-.0275],[.5,z-.021],[.505,z-.004],[.505,z+.03]])
  front.box(m.pad,[.498,.4745,face(.4745)-.021],[.036,.012,.0035],.0008,[-.08,0,0])
  const y0=.5025,e=behind(.489,.462,tailBand)[2]
  const back=y=>Math.max(e-.004,behind(.489,Math.max(.36,Math.min(.46,y)))[2])
  tape(rear,m.strap,.489,.02,[[.5,e-.04],[.4985,e-.012],[.492,e+.004],[.48,e+.0095],[.455,e+.0095],[.42,e+.0065],[.396,e+.006],[.3895,e+.0095],[.392,e+.0145],[.42,e+.0155],[.456,e+.0185],[.485,e+.019],[.5025,e+.011],[y0+.004,e-.006],[y0+.004,e-.04]])
  rear.box(m.pad,[.489,.463,e+.0195],[.034,.012,.0035],.0008)
}

// Rubber sheets behind the wheels. The lower corner on the outside is cut away.
function flaps({body},m){
  for(const s of [-1,1])for(const [z,x0,x1,top,foot] of [[-.907,.515,.806,.335,.112],[1.737,.52,.802,.45,.118]]){
    const at=(u,v,d)=>{
      const y=mix(foot,top,v),x=mix(x0,x1-.012*(1-v)**6,u)
      return [s*x,y,z+.03*(1-v)**1.6+.006*sin(u*7.4+s)*(1-v)+d]
    }
    for(const d of [-.002,.002])body.grid(m.flap,8,8,(u,v)=>at(u,v,d))
    body.grid(m.flap,8,1,(u,v)=>at(u,0,mix(-.002,.002,v)))
    body.grid(m.flap,1,8,(u,v)=>at(1,v,mix(-.002,.002,u)))
    // Steel strip and bolts that clamp it to the end of the sill or the liner.
    body.box(m.steel,[s*(x0+x1)/2,top-.012,z-.004],[x1-x0-.03,.016,.003],.001)
    for(const u of [.14,.5,.86])body.cyl(m.trim,[s*mix(x0,x1,u),top-.012,z-.0065],.0045,.004,'z',8)
  }
}

// Pull ring for the marshals, beside the foot of the windscreen.
function cutOff({body},m){
  const x=-.655,z=-1.008,y=topAt(-x,z),p=off([x,y,z],.0015),n=unit(gradient(field,[x,y,z]))
  const up=h=>p.map((v,k)=>v+n[k]*h)
  body.cyl(m.grille,up(.002),.0155,.006,'y',20)
  body.cyl(m.trim,up(.007),.0105,.007,'y',16)
  body.rod(m.steel,up(.008),up(.021),.003,8)
  body.line(m.strap,[...seq(18,0,tau)].slice(0,-1).map(a=>{const q=up(.0245);return [q[0]+.0135*cos(a),q[1]+.0055*sin(a)+.004,q[2]+.0125*sin(a)]}),.0032,6,30,true)
}

function stickers({body},m){
  const put=(b,name,nu,nv,at)=>b.grid(m.decals,nu,nv,at,(u,v)=>patch(name,u,v))
  const lead=y=>loganLead(y)+.024
  for(const s of [-1,1]){
    const toNose=s>0
    // Number, crew and flags on the rear door's glass.
    const [zc,w,y0,y1]=[.545,.42,1.047,1.383]
    put(body.doors?.get(s,1)||body,'window',10,8,(u,v)=>{
      const z=zc+(toNose?.5-u:u-.5)*w,y=mix(y0,y1,v)
      return [s*(glassAt(z,y)-.0111),y,z]
    })
    // Rally plate at the front edge of the front door.
    const z0=lead(.79)
    put(body.doors?.get(s,0)||body,toNose?'right':'left',24,8,(u,v)=>{
      const z=z0+(toNose?1-u:u)*.64,y=mix(.703,.873,v)
      return [s*(sideAt(z,y)+.0016),y,z]
    })
  }
  const n=p=>slope(field,p,.004),screen=(u,t)=>{const p=loganShapeScreen(u,t),N=n(p);return p.map((v,k)=>v-N[k]*.0006)}
  put(body,'banner',36,3,(u,v)=>screen((1-2*u)*.928,mix(.85,.942,v)))
  put(body,'cutOff',4,4,(u,v)=>{const z=-.93+(u-.5)*.088,y=mix(.802,.89,v);return [-(sideAt(z,y)+.0016),y,z]})
}
let loganLead,loganShapeScreen

export function cupTrim(batches,m,shape){
  const {skin,trunk,rear}=batches
  loganLead=y=>shape.apertures.front(y)
  loganShapeScreen=(u,t)=>shape.windscreen(-1,u,t)
  const at=(x,z,h)=>[x,shape.top(z,x)+h,z]
  for(const s of [-1,1]){
    bonnetPin(skin,m,at,.435*s,-1.735)
    bootCatch(trunk,rear,m,s)
  }
  straps(batches,m)
  flaps(batches,m)
  cutOff(batches,m)
  stickers(batches,m)
}

// ---- Wheel ----------------------------------------------------------------------
// Fifteen inches with fourteen thin spokes, one deep window between each pair.
const spokes=14,pitch=tau/spokes
const face=r=>r<.058?.0655:mix(.0655,.0795,Math.min(1,(r-.058)/.104)**.72)
const turnedAt=(run,n)=>loft(run.map(([x,r])=>seq(n,0,tau).map(a=>[x,r*cos(a),-r*sin(a)])))
export function cupWheel(b,m){
  const rim=m.rim,round=(mat,runs,n=84)=>{for(const run of runs)lay(b,mat,turnedAt(run,n),null)}
  // Rolled lip, the wall down to the ring that joins the spokes, and that ring.
  round(rim,[[[.0792,.2042],[.0846,.2037],[.0874,.202],[.0884,.1996],[.0876,.1968],[.085,.1951],[.0826,.1938],[.0808,.19],[.0802,.184],[.0798,.177],[.0795,.1655]]],96)
  // Hub: a flat pad with a lower ring for the bolts and the open bore.
  round(rim,[[[face(.0705),.0705],[.0672,.066],[.0655,.0615],[.0655,.0395],[.0648,.0375],[.0618,.0365]],[[.0618,.0365],[.05,.0358]]],72)
  for(let i=0;i<spokes;i++){
    // One spoke: a bar with rounded shoulders that widens at both ends.
    const a=i*pitch,c=cos(a),s=sin(a),rs=seq(16,.0672,.1672)
    const width=r=>{
      const free=.0098,inner=.0168*Math.max(0,1-(r-.0672)/.0115)**2,outer=.0265*Math.max(0,1-(.1672-r)/.0125)**2.1
      return Math.min(free+inner+outer,2*r*Math.tan(pitch/2)+.0002)
    }
    const section=[[-1,-.031],[-1,-.0042],[-.93,-.0014],[-.72,0],[0,.0005],[.72,0],[.93,-.0014],[1,-.0042],[1,-.031]]
    const rows=rs.map(r=>section.map(([u,d])=>{const y=r,z=u*width(r)/2;return [face(r)+d*(1+.2*(r-.067)/.1),y*c-z*s,y*s+z*c]}))
    lay(b,rim,loft(rows),null)
  }
  // Inside of the barrel, seen between the spokes.
  round(rim,[[[.0725,.1672],[.052,.1712],[.028,.1748],[-.03,.1762],[-.062,.1775],[-.0745,.186],[-.079,.1935]]],72)
  round(m.grille,[[[-.0745,.186],[-.0835,.198],[-.082,.2035]]],48)
  round(m.grille,[[[-.022,.1755],[-.026,.12],[-.026,.02]]],48)
  // Brake behind it: iron with the bright track of the pads.
  round(m.steel,[[[-.006,.1015],[.002,.1005],[.004,.097],[.004,.075]],[[.004,.075],[.022,.072],[.0245,.069],[.0245,.03]]],64)
  round(m.trim,[[[-.0165,.1295],[-.0158,.1295],[-.0152,.128],[-.0152,.1015]]],72)
  // Four bolts on 100 mm, sunk into their seats, and the hub nut.
  for(let i=0;i<4;i++){
    const a=pitch*.5+i*tau/4,y=.05*cos(a),z=.05*sin(a),ring=(x,r,n)=>seq(n,0,tau).map(t=>[x,y+r*cos(t),z-r*sin(t)])
    lay(b,m.grille,loft([ring(.0659,.0118,18),ring(.0657,.0108,18),ring(.0585,.0092,18)]),null)
    lay(b,m.trim,loft([ring(.0585,.0082,6),ring(.0712,.0082,6),ring(.0718,.0072,6)]),null)
    lay(b,m.trim,fan(ring(.0718,.0072,6),[.0718,y,z],[1,0,0]),null)
  }
  round(m.trim,[[[.0445,.0245],[.054,.0238],[.0552,.0222],[.0552,.0145]],[[.0552,.0145],[.049,.0138],[.049,.0002]]],32)
  round(m.grille,[[[.0445,.0365],[.0445,.0245]]],32)
  // Valve in the drop of the barrel.
  const v=pitch*7.5,stem=(r,k)=>[k,r*cos(v),r*sin(v)]
  const side=[0,-sin(v),cos(v)],ring=(r,k,w)=>seq(8,0,tau).map(t=>{const p=stem(r,k);return [p[0]+w*cos(t),p[1]+side[1]*w*sin(t),p[2]+side[2]*w*sin(t)]})
  lay(b,m.grille,loft([ring(.172,.058,.0044),ring(.158,.062,.0038),ring(.143,.066,.0034),ring(.1425,.0662,.0002)]),null)
}

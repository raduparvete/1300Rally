import {Color,DoubleSide,MeshStandardMaterial,TorusGeometry} from 'three'
import {seq,mix,clamp,smooth,tau} from '../dacia1300/extSurface.js'
import {sideAt,topAt,ramp} from './shape.js'
import {loganShape} from './profile.js'
import {column} from './seating.js'
import {sheet,bend,liningAt,plateAt} from './interior.js'

// What a rally Logan has where the trim used to be: a cage welded into the bare
// shell, two bucket seats with their belts, plain door panels and the tools of
// the crew. In the car's own metres, like the rest of the cabin.
const {sin,cos,max,min,abs,hypot,sqrt,PI}=Math
const lerp=(a,b,t)=>a.map((v,i)=>mix(v,b[i],t))
const less=(a,b)=>a.map((v,i)=>v-b[i]),dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0)
const unit=a=>{const l=hypot(...a)||1;return a.map(v=>v/l)}
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
const metres=(_u,_v,p)=>[p[0]*18,(p[1]+p[2])*18]

// ---- Colours --------------------------------------------------------------------
export const rallyTones=e=>({
  bare:e.colour,cage:e.cage??0xd6d8d6,alloy:0xa4a8aa,bucket:0x1d1f22,padding:0x2a2c31,webbing:0xb0161d,
  foam:0x17181a,tyre:0x1a1a1c,wheel:e.wheels??0xe8e6df,extinguisher:0xb4141a
})
const metal={alloy:[.42,.55],cage:[.36,.05],bare:[.5,.05],bucket:[.34,.02],extinguisher:[.3,.05],wheel:[.4,.1]}
export const rallyRoles=e=>Object.fromEntries(Object.entries(rallyTones(e)).map(([k,v])=>{
  const [roughness,metalness]=metal[k]||[.86,0]
  return [k,{name:k,color:new Color(v),roughness,metalness,lift:k==='cage'?1.65:1}]
}))
export const rallyFinishes=e=>Object.fromEntries(Object.entries(rallyRoles(e)).map(([k,{color,roughness,metalness}])=>
  [k,new MeshStandardMaterial({name:'Logan '+k,color,roughness,metalness,side:DoubleSide})]))

// ---- Tubes ----------------------------------------------------------------------
// Straight runs with rounded corners, as a tube bender leaves them.
function bent(points,radius,k){
  const out=[points[0]]
  for(let i=1;i<points.length-1;i++){
    const p=points[i],a=less(points[i-1],p),c=less(points[i+1],p),la=hypot(...a),lc=hypot(...c),u=unit(a),w=unit(c)
    const half=Math.acos(clamp(dot(u,w),-1,1))/2,back=min(radius/Math.tan(half),.45*la,.45*lc)
    const from=p.map((v,j)=>v+u[j]*back),to=p.map((v,j)=>v+w[j]*back)
    for(const t of seq(k))out.push(from.map((v,j)=>(1-t)**2*v+2*t*(1-t)*p[j]+t*t*to[j]))
  }
  out.push(points.at(-1))
  return out
}
function pipe(b,mat,line,r,n){
  let N
  const rows=line.map((p,i)=>{
    const T=unit(less(line[min(line.length-1,i+1)],line[max(0,i-1)]))
    N??=unit(cross(T,abs(T[1])<.9?[0,1,0]:[1,0,0]))
    N=unit(N.map((v,k)=>v-T[k]*dot(N,T)))
    const B=cross(T,N)
    return seq(n,0,tau).map(a=>p.map((v,k)=>v+r*(N[k]*cos(a)+B[k]*sin(a))))
  })
  sheet(b,mat,rows)
}
const both=fn=>{for(const s of [-1,1])fn(s)}

// ---- Cage -----------------------------------------------------------------------
const tubing=.0195,hoop=.39
// Along the windscreen pillar, tight against the bare metal: seen from the seats
// the tube hides behind the post and leaves the road clear.
const pillar=t=>{const [x,y,z]=loganShape.windscreen(-1,.955,t,-.01);return [x+.004-.02*ramp(t,.6,.95),y-.006,z+.052]}
export const cagePaths=(()=>{
  let paths
  return ()=>paths??=(()=>{
    const under=(x,z,d=.0245)=>[x,liningAt(x,z)-d,z],corner=under(.545,-.25),rear=under(.545,hoop)
    const s=(k,list)=>list.map(([x,y,z])=>[k*x,y,z]),list=[]
    const add=(name,points,radius=0,near=true)=>list.push({name,points,radius,near})
    add('main hoop',[[-.668,.338,hoop],[-.668,1.0,hoop],[-.56,rear[1],hoop],[.56,rear[1],hoop],[.668,1.0,hoop],[.668,.338,hoop]],.11)
    for(const k of [-1,1]){
      add('side hoop',s(k,[[.692,.3,-.715],[.69,.82,-.742],pillar(.2),pillar(.5),pillar(.86),corner,under(.545,-.1),under(.545,.1),rear]),.085)
      add('door bar',s(k,[[.692,.42,-.722],[.672,.8,hoop]]));add('door bar',s(k,[[.692,.79,-.738],[.672,.42,hoop]]))
      add('roof cross',s(k,[[-.545,corner[1],-.25],[.545,rear[1],hoop]]))
      add('backstay',s(k,[[.54,rear[1]-.006,hoop+.012],[.578,.7,1.12]]),0,false)
      add('rear cross',s(k,[[.5,rear[1]-.022,hoop+.03],[-.548,.728,1.095]]),0,false)
    }
    add('windscreen bar',[[-.545,corner[1],-.25],[.545,corner[1],-.25]])
    add('harness bar',[[-.668,.985,hoop],[.668,.985,hoop]])
    add('diagonal',[[-.545,rear[1]-.02,hoop],[.668,.43,hoop]])
    return list
  })()
})()
export function cage(b,m,q,near=false){
  const n=q>1?16:8,k=q>1?8:3
  for(const {points,radius,near:front} of cagePaths())if(front||!near)pipe(b,m.cage,radius?bent(points,radius,k):points,tubing,n)
  both(s=>{
    // Plates that spread the load, foam where a helmet could reach a tube, and
    // the rubber where the leg goes through the dashboard.
    b.box(m.cage,[s*.668,.342,hoop],[.13,.006,.13],.001)
    b.box(m.cage,[s*.692,.303,-.715],[.1,.006,.12],.001)
    if(!near)b.box(m.cage,[s*.585,.7,1.12],[.12,.006,.13],.001,[-.18,0,0])
    const bar=z=>[s*.545,liningAt(.545,z)-.0245,z]
    pipe(b,m.foam,seq(5,-.17,.27).map(bar),.031,n)
    const [x,,z]=pillar(.17)
    b.cyl(m.foam,[s*(x+.002),1.036,z-.004],.034,.014,'y',n+4)
  })
}

// ---- Seats -----------------------------------------------------------------------
// Rows from the front edge over the cushion and up the back: middle of the
// padding as [height, station], then the crest of the side bolster and half of
// the width there.
const shell=[
  [.47,-.412,.478,-.41,.196],[.52,-.432,.532,-.43,.208],[.556,-.429,.575,-.428,.218],[.5745,-.408,.606,-.412,.226],[.5815,-.365,.632,-.375,.233],
  [.5775,-.31,.65,-.322,.238],[.5758,-.24,.666,-.262,.24],[.5748,-.177,.68,-.205,.24],[.572,-.1,.698,-.146,.238],[.573,-.045,.714,-.108,.235],
  [.583,-.004,.732,-.08,.231],[.61,.024,.756,-.06,.226],[.65,.041,.79,-.044,.222],[.7,.051,.832,-.034,.22],[.76,.056,.878,-.026,.223],
  [.82,.06,.922,-.02,.231],[.88,.067,.963,-.012,.243],[.94,.082,1.002,.002,.255],[1.0,.104,1.038,.022,.263],[1.05,.125,1.072,.044,.263],
  [1.09,.142,1.1,.068,.248],[1.12,.154,1.124,.09,.216],[1.155,.169,1.156,.106,.184],[1.2,.185,1.2,.12,.171],[1.25,.193,1.25,.13,.167],
  [1.295,.198,1.293,.148,.157],[1.325,.203,1.322,.177,.139],[1.34,.211,1.338,.202,.113]
]
const across=[0,.2,.4,.52,.62,.71,.79,.86,.92,.965,1]
export function bucket(b,m,s,q){
  const x0=s*.403,rows=q>1?bend(shell,2):shell
  const normal=i=>{const a=rows[max(0,i-1)],c=rows[min(rows.length-1,i+1)],[t,n]=unit([c[0]-a[0],c[1]-a[1]]);return [n,-t]}
  // d is the height above the shell: the padding is 9 mm thick.
  const at=(i,u,d=0,lip=0)=>{
    const [y,z,ey,ez,w]=rows[i],[ny,nz]=normal(i),a=abs(u),rise=a<.5?0:((a-.5)/.5)**1.75,r=1-rise
    const k=lip?rise-lip*.14:rise,x=w*(a<.6?a*1.08:.648+.352*sin((a-.6)/.4*PI/2)**.9)+(lip?.017*sin(lip*PI/2):0)
    return [x0+Math.sign(u)*x,mix(y+ny*(d-.009),ey,k)+(lip?.004*sin(lip*PI):0),mix(z+nz*(d-.009),ez,k)+0*r]
  }
  const us=[...across.slice(1).reverse().map(u=>-u),...across],ids=rows.map((_,i)=>i),lips=[.35,.7,1]
  sheet(b,m.bucket,ids.map(i=>[...[...lips].reverse().map(l=>at(i,-1,0,l)),...us.map(u=>at(i,u)),...lips.map(l=>at(i,1,0,l))]))
  // Padding in three pieces, soft at the edges.
  const step=rows.length/shell.length
  for(const [from,to,wide] of [[3.4,9.4,.74],[11.6,19.6,.66],[22.6,25.8,.6]]){
    const a=Math.round(from*step),c=Math.round(to*step),list=seq(q>1?22:10,-1,1)
    sheet(b,m.padding,ids.slice(a,c+1).map((i,j,all)=>list.map(u=>{
      const edge=min(1-abs(u),1.6*j/all.length+.0,1.6*(all.length-1-j)/all.length)
      return at(i,u*wide,.0005+.0085*sqrt(clamp(edge/.16)))
    })))
  }
  // Slots for the shoulder straps, and the straps on to the bar behind.
  const row=Math.round(21*step),[sy,sz]=rows[row]
  both(k=>{
    const x=x0+k*.098
    b.box(m.foam,[x,sy-.004,sz+.004],[.078,.03,.02],.004,[.42,0,0])
    b.line(m.alloy,[...seq(12,0,tau)].slice(0,-1).map(a=>[x+.041*cos(a)*(1+.12*cos(2*a)),sy-.003+.017*sin(a),sz-.0085+.007*sin(a)]),.0028,5,24,true)
    const strap=[[sy-.006,sz+.012],[sy-.03,sz+.075],[1.012,hoop-.04],[1.0075,hoop-.012],[.998,hoop+.0215],[.975,hoop+.0215],[.9635,hoop]]
    sheet(b,m.webbing,strap.map(([y,z])=>[-1,1].map(u=>[x+u*.0245-k*.012*ramp(z,.18,.36),y,z])))
    // Hanging down in front of an empty seat, over the cushion to the buckle.
    const lay=[...ids.filter(i=>i<=row&&i>=Math.round(9*step))].reverse().map(i=>[i,mix(.098,.03,ramp(row-i,0,(row-9)*.9))])
    sheet(b,m.webbing,lay.map(([i,a])=>[-1,1].map(u=>{const w=rows[i][4];return at(i,k*(a+u*k*.022)/(1.08*w),.0115)})))
    // Lap straps come through the sides.
    const hip=Math.round(9.4*step)
    sheet(b,m.webbing,seq(8).map(t=>[-1,1].map(u=>{const p=at(clamp(hip+Math.round(u*step*.45),0,rows.length-1),k*mix(.9,.06,t),.012);return p})))
    // Side mounts of folded aluminium on two bars across the floor.
    b.box(m.alloy,[x0+k*.262,.452,-.15],[.005,.21,.34],.001)
    b.box(m.alloy,[x0+k*.274,.35,-.15],[.03,.005,.36],.001)
    for(const z of [-.27,-.03])b.cyl(m.foam,[x0+k*.266,.53,z],.009,.008,'x',8)
  })
  for(const z of [-.29,.005])b.box(m.alloy,[x0,.348+.01*ramp(z,-.3,0),z],[.56,.03,.032],.003)
  const [by,bz]=[rows[Math.round(8.6*step)][0]+.017,rows[Math.round(8.6*step)][1]]
  b.cyl(m.alloy,[x0,by,bz],.027,.016,'y',q>1?28:12)
  b.box(m.red,[x0,by+.0095,bz],[.036,.004,.012],.001,[0,.5,0])
}

// ---- Steering wheel --------------------------------------------------------------------
// Three drilled spokes, a suede rim and a mark at the top. Axes of the column.
export function raceWheel(b,m,q){
  const {radius,thick}=column,n=q>1?120:48
  b.add(m.rim,new TorusGeometry(radius,thick,q>1?18:8,n).scale(1,1,.94))
  b.add(m.yellow,new TorusGeometry(radius,thick+.0006,q>1?18:8,8,.11).rotateZ(PI/2-.055).scale(1,1,.94))
  const depth=r=>mix(-.034,-.002,smooth((r-.045)/(radius-.045)))
  for(const a of [.04,PI-.04,-PI/2]){
    const c=cos(a),s=sin(a),at=(r,w,z)=>[r*c-w*s,r*s+w*c,z]
    const half=r=>.0165+.013*(1-ramp(r,.04,.09))+.0105*ramp(r,.125,radius)
    for(const [side,lift] of [[1,.0023],[-1,-.0023]])
      b.grid(m.dark,seq(q>1?12:4,-1,1),seq(q>1?18:6,.036,radius-.004),(u,r)=>at(r,side*u*half(r),depth(r)+lift))
    for(const e of [-1,1])b.grid(m.dark,[-1,1],seq(q>1?18:6,.036,radius-.004),(u,r)=>at(r,e*half(r),depth(r)+u*.0023))
    for(const r of [.078,.104,.13]){
      const w=mix(.0068,.0092,(r-.078)/.052),ring=(k,z)=>seq(q>1?24:10,0,tau).map(t=>at(r+k*cos(t),k*sin(t),depth(r+k*cos(t))+z))
      sheet(b,m.trim,[ring(w+.0016,.0026),ring(w,.0034),ring(w-.0004,.0024)])
      sheet(b,m.foam??m.dark,[ring(w-.0004,.0028),ring(.0002,.0028)])
    }
  }
  // Hub with six bolts round the horn button, and its extension on the column.
  b.cyl(m.dark,[0,0,-.03],.046,.012,'z',q>1?40:16)
  b.cyl(m.dark,[0,0,-.06],.034,.05,'z',q>1?32:12,.046)
  for(const a of seq(6,0,tau).slice(1))b.cyl(m.trim,[.037*cos(a),.037*sin(a),-.0225],.0042,.005,'z',6)
  b.cyl(m.trim,[0,0,-.0215],.0285,.006,'z',q>1?36:14)
  b.blob(m.dark,[0,0,-.0195],[.0255,.0255,.0085],null,q>1?28:12)
}

// ---- Floor and rear of the cabin -----------------------------------------------------------
const well=z=>z<=.42?[[-.888,.77],[-.878,.564],[-.852,.4],[-.8,.306],[-.74,.294],[-.62,.297],[-.5,.3025],[-.3,.317],[0,.334],[.42,.336]]:[]
const ground=z=>{
  const l=well(0);let i=0
  while(i<l.length-2&&z>l[i+1][0])i++
  const [a,p]=l[i],[c,r]=l[i+1]
  return mix(p,r,clamp((z-a)/(c-a)))
}
const house=z=>{const d=.43**2-(z-1.315)**2;return d>0?.308+sqrt(d):0}
export function bareFloor(b,m,q,near){
  const section=[[.735,.012],[.62,0],[.3,0],[.112,.003],[.101,.03],[.096,.17],[.088,.2],[.06,.212],[0,.214]]
  const y=(h,z)=>min(.77,max(ground(z)+h*(1-.62*ramp(z,.06,.42)),h>.1&&z<.02?.43+h*.46:0))
  const zs=[-.888,-.878,-.852,-.8,-.74,-.62,-.5,-.3,-.15,0,.08,.16,.24,.32,.42]
  sheet(b,m.bare,zs.map(z=>[...section.map(([x,h])=>[-x,y(h,z),z]),...section.slice(0,-1).reverse().map(([x,h])=>[x,y(h,z),z])]))
  // Aluminium sheets under the heels, and a rest for the co-driver's feet.
  both(s=>b.grid(m.alloy,1,8,(u,v)=>{const z=mix(-.725,-.33,v);return [s*.39+mix(-.215,.215,u),ground(z)+.0002,z]}))
  b.box(m.alloy,[.4,.41,-.815],[.36,.2,.004],.001,[-.33,0,0])
  if(q>1)for(let j=-2;j<3;j++)b.box(m.trim,[.4,.411+.03*j*cos(.33),-.8125-.03*j*sin(.33)],[.33,.004,.004],.001,[-.33,0,0])
  // A folded box carries the levers and the master switch.
  const box=[[.07,.5],[.0575,.604],[.052,.6175],[0,.6185]],ends=[-.655,.036]
  const line=z=>[...box.map(([x,h])=>[-x,h,z]),...box.slice(0,-1).reverse().map(([x,h])=>[x,h,z])]
  sheet(b,m.alloy,seq(6,...ends).map(line))
  for(const z of ends)sheet(b,m.alloy,[line(z),line(z).map(([x])=>[x,.5,z])])
  b.cyl(m.dark,[0,.6235,-.592],.022,.012,'y',q>1?28:12)
  b.cyl(m.red,[0,.636,-.592],.0085,.018,'y',12)
  b.box(m.red,[0,.655,-.592],[.007,.026,.034],.002,[0,.7,0])
  if(near)return
  // Raised floor over the tank, the bulkhead and the wheel housings.
  const rise=[[.42,.336],[.47,.34],[.5,.4],[.54,.425],[1.05,.44],[1.13,.47],[1.165,.56],[1.17,1.03],[1.19,1.07]]
  sheet(b,m.bare,rise.map(([z,h])=>[-.735,-.522,-.3,0,.3,.522,.735].map(x=>[x,h+(z<.46&&abs(x)<.1?.08*(1-abs(x)/.1):0),z])))
  for(const x of [-.36,.36])for(const z of [.66,.92])b.cyl(m.foam,[x,.431+.012*ramp(z,.5,1),z],.032,.004,'y',12)
  const shelf=[[1.061,1.2],[1.084,1.28],[1.0855,1.4],[1.0865,1.55],[1.089,1.66]]
  sheet(b,m.bare,shelf.map(([h,z])=>seq(18,-1,1).map(u=>{const x=.7*u,e=z-.17*ramp(z,1.3,1.66)*u*u;return [x,min(h,topAt(abs(x),max(e,1.62))-.02+(e<1.62?.05:0)),e]})))
  both(s=>{
    b.cyl(m.foam,[s*.44,1.087,1.42],.082,.005,'y',20)
    sheet(b,m.bare,seq(6,.886,1.19).map(z=>{const h=max(.44,house(z));return [[s*.523,.43,z],[s*.523,mix(.43,h,.6),z],[s*.527,h-.012,z],[s*.54,h,z],[s*.72,h+.01,z]]}))
    sheet(b,m.bare,[.97,1.05,1.13,1.21].map(z=>seq(4,z>.9?house(z)+.012:.42,1.03).map(h=>[s*(sideAt(z,h)-.055),h,z])))
  })
}

// ---- Behind the seats -------------------------------------------------------------------------
export function stowage(b,m,q,spare=true){
  // Hand extinguisher on the tunnel, in two steel bands.
  const n=q>1?28:14,y=.553
  b.cyl(m.extinguisher,[0,y,.23],.053,.26,'z',n)
  for(const [z,r] of [[.36,.032],[.1,.053]])b.blob(m.extinguisher,[0,y,z],[.053,.053,r],null,n)
  b.cyl(m.dark,[0,y,.4],.016,.03,'z',10)
  b.box(m.dark,[0,y+.032,.402],[.018,.02,.07],.003)
  for(const z of [.15,.3]){b.cyl(m.alloy,[0,y,z],.0545,.018,'z',n);b.box(m.alloy,[0,y-.04,z],[.075,.05,.02],.002)}
  b.box(m.bucket,[0,y+.02,.225],[.07,.07,.07],.02)
  if(!spare)return
  const at=[0,.436,.765],turn=(mat,run,k=q>1?72:36)=>sheet(b,mat,run.map(([r,h])=>seq(k,0,tau).map(a=>[at[0]+r*sin(a),at[1]+h,at[2]+r*cos(a)])))
  turn(m.tyre,[[.206,.014],[.25,.004],[.283,.012],[.301,.03],[.308,.052],[.308,.14],[.301,.162],[.283,.18],[.25,.189],[.208,.181]])
  turn(m.wheel,[[.208,.181],[.2035,.187],[.197,.186],[.193,.176],[.19,.158],[.166,.157]])
  turn(m.foam,[[.19,.1],[.02,.09]])
  turn(m.wheel,[[.068,.146],[.062,.15],[.036,.148]])
  for(let i=0;i<14;i++){const a=i*tau/14;b.box(m.wheel,[at[0]+.117*sin(a),at[1]+.146,at[2]+.117*cos(a)],[.0125,.02,.108],0,[-.09,a,0,'YXZ'])}
  // Three straps to the floor and a ratchet in the middle.
  for(const a of [.2,2.3,4.25]){
    const c=cos(a),s=sin(a),p=r=>[at[0]+r*s,at[2]+r*c]
    sheet(b,m.webbing,[[.01,.196],[.21,.197],[.29,.186],[.314,.15],[.322,.02],[.34,.002]].map(([r,h])=>[-1,1].map(u=>{const [x,z]=p(r);return [x+u*.021*c,at[1]+h,z-u*.021*s]})))
  }
  b.box(m.alloy,[at[0]+.02,at[1]+.206,at[2]+.03],[.05,.02,.1],.004,[0,.5,0])
}

// ---- Switches, lamp and doors --------------------------------------------------------------------
// In place of the radio: a plate with four toggles and the starter button.
export function switches(b,m,q){
  const lean=[-.05,0,0],p=(u,v,d)=>plateAt(u,v,d)
  b.box(m.alloy,p(.5,.795,.002),[.188,.0565,.0035],.001,lean)
  for(const [i,u] of [.14,.29,.44,.59].entries()){
    b.cyl(m.dark,p(u,.79,.006),.0082,.006,[PI/2-.05,0,0],q>1?18:8)
    const [x,y,z]=p(u,.79,.008),up=i%2?-.0085:.0085
    b.rod(m.trim,[x,y,z],[x,y+up,z+.0175],.0028,q>1?10:6)
    b.blob(i===3?m.red:m.trim,[x,y+up,z+.0175],[.0042,.0042,.0042],null,q>1?12:6)
  }
  const [x,y,z]=p(.83,.79,.006)
  b.cyl(m.dark,[x,y,z],.0145,.006,[PI/2-.05,0,0],q>1?28:10)
  b.cyl(m.red,[x,y,z+.005],.0105,.009,[PI/2-.05,0,0],q>1?24:10)
}
// Middle of the trip meter, and how far it leans back.
export const tripAt=[.272,1.071,-.748],tripLean=-.2
export function crewTools(b,m,q){
  const turn=[tripLean,0,0],[x,y,z]=tripAt
  b.box(m.dark,tripAt,[.168,.07,.048],.005,turn)
  b.box(m.alloy,[x,y-.04,z-.006],[.08,.02,.03],.002,turn)
  // Map lamp on its bendy neck, from the cage towards the road book.
  const [px,py,pz]=pillar(.3)
  b.box(m.foam,[px-.004,py,pz],[.034,.05,.034],.006)
  b.line(m.foam,[[px-.01,py,pz+.01],[px-.03,py+.07,pz+.05],[px-.09,py+.11,pz+.13],[px-.15,py+.075,pz+.19],[px-.165,py+.035,pz+.205]],.0048,q>1?10:5,q>1?30:10)
  b.cyl(m.foam,[px-.167,py+.02,pz+.208],.0165,.034,[.25,0,.2],q>1?20:8,.011)
}
// A flat sheet on every door, with its screws, and a strap to pull it shut.
export function plainDoor(b,m,s,isRear,q){
  const {front:f,centre:c,back:r}=loganShape.apertures,a=isRear?c:f,e=isRear?r:c
  const top=isRear?1.006:.968,foot=isRear?.33:.296
  const z=(u,y)=>mix(a(min(y,1.05))+(isRear?.055:.045),e(min(y,1.05))-.03,u)
  const x=(zz,y)=>min(mix(.776,.768,clamp((y-foot)/.6))-.024*ramp(y,.89,top-.03)+.03*ramp(y,top-.018,top),sideAt(zz,clamp(y,.33,.92))-.034)
  const at=(zz,y,d=0)=>[s*(x(zz,y)-d),y,zz]
  const ys=[foot,.45,.6,.75,.88,top-.05,top-.03,top-.018,top]
  b.grid(m.bucket,q>1?16:8,ys,(u,y)=>at(z(u,y),y),metres)
  if(!q)return
  const edge=[...seq(5,.04,.96).flatMap(u=>[[u,foot+.03],[u,.885]]),...seq(3,.42,.76).flatMap(y=>[[.035,y],[.965,y]])]
  for(const [u,y] of edge)b.cyl(m.trim,at(z(u,y),y,.001),.0055,.003,'x',q>1?12:6)
  // Handle in its bowl, as the factory made it.
  const gz=isRear?z(.22,.86):-.545,gy=isRear?.905:.868
  b.blob(m.dark,at(gz,gy,.001),[.006,.031,.061],null,q>1?28:10)
  b.box(m.dark,at(gz+.012,gy+.004,.011),[.008,.021,.074],.0035)
  if(isRear)return
  const pull=seq(q>1?14:7).map(t=>{const zz=mix(-.4,-.18,t);return [-1,1].map(u=>{const p=at(zz,.79+u*.0125,.003+.034*sin(PI*t)**.7);return p})})
  sheet(b,m.webbing,pull)
  for(const zz of [-.4,-.18])b.box(m.alloy,at(zz,.79,.004),[.004,.034,.02],.001)
}
// Strengthening ribs across the bare roof.
export function roofRibs(b,m,q){
  for(const z of [.13,.62])sheet(b,m.bare,[[-.03,0],[-.02,.009],[0,.011],[.02,.009],[.03,0]].map(([d,h])=>seq(q>1?20:10,-.56,.56).map(x=>[x,liningAt(x,z+d)-h-.001,z+d])))
}

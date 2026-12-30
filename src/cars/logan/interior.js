import {Color,Float32BufferAttribute,TorusGeometry} from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {batch,material,seq,mix,clamp,smooth,tau} from '../dacia1300/extSurface.js'
import {sideAt,topAt,glassAt,ramp} from './shape.js'
import {loganShape} from './profile.js'
import {lines} from './lines.js'
import {column} from './seating.js'
import {cage,bucket,bareFloor,stowage,switches,crewTools,plainDoor,roofRibs} from './rallyCabin.js'

// The Logan's cabin in the car's own metres, measured from the real one. The
// driver's view, the look through the windows and the opponents all take their
// parts from here. q is the amount of detail: 2 from the driver's seat, 1 from
// outside, 0 in an opponent.
const {abs,sin,cos,max,min,sqrt,hypot,sign,PI}=Math
const mirrored=list=>[...list.map(([x,...p])=>[-x,...p]).reverse(),...list]
const lerp=(a,b,t)=>a.map((v,i)=>mix(v,b[i],t))
// A smooth line through measured points, k steps from each to the next.
export function bend(list,k){
  if(k<2)return list
  const at=i=>list[clamp3(i,0,list.length-1)],out=[]
  for(let i=0;i<list.length-1;i++)for(let j=0;j<k;j++){
    const t=j/k,a=at(i-1),b=at(i),c=at(i+1),d=at(i+2)
    out.push(b.map((v,n)=>.5*(2*v+(c[n]-a[n])*t+(2*a[n]-5*v+4*c[n]-d[n])*t*t+(3*v-a[n]-3*c[n]+d[n])*t*t*t)))
  }
  out.push(list.at(-1))
  return out
}
const clamp3=(v,a,b)=>max(a,min(b,v))
const table=rows=>v=>{
  let i=0
  while(i<rows.length-2&&v>rows[i+1][0])i++
  const [a,p]=rows[i],[c,r]=rows[i+1]
  return mix(p,r,clamp((v-a)/(c-a)))
}
const metres=(x,y,z)=>[x*18,(y+z)*18]
// Sheets given as rows of finished points.
export const sheet=(b,mat,rows,uv=metres)=>b.grid(mat,rows[0].map((_,i)=>i),rows.map((_,i)=>i),(i,j)=>rows[j][i],(_i,_j,p)=>uv(...p))

// ---- Dashboard ------------------------------------------------------------
// [height, depth] from the foot of the windscreen over the edge and down to the
// knees: round over the vents, a sloping ledge before the passenger, and a pit
// under the hood for the instruments.
const lower=[[.937,-.6],[.9,-.6015],[.868,-.604],[.849,-.609],[.806,-.63],[.764,-.668],[.75,-.7],[.745,-.8],[.75,-.98]]
const round=[[1.0225,-.906],[1.035,-.82],[1.038,-.748],[1.032,-.694],[1.018,-.653],[.997,-.623],[.97,-.605],...lower]
const ledge=[[1.0225,-.905],[1.033,-.82],[1.0345,-.757],[1.0285,-.728],[1.004,-.69],[.984,-.65],[.9705,-.607],...lower]
const pit=[[1.0225,-.906],[1.028,-.83],[1.014,-.775],[.985,-.735],[.9655,-.708],[.9655,-.655],[.9705,-.608],...lower]
export const gauges=[-.39,1.019,-.672]
const middle=gauges[0]
const screenFoot=x=>{const [,y,z]=loganShape.windscreen(-1,clamp3(x/.727,-1,1),0,-.012);return [y-.003,z+.012]}
function profile(x){
  const passenger=ramp(x,.133,.172)*(1-ramp(x,.53,.612)),driver=ramp(x,middle-.223,middle-.206)*(1-ramp(x,middle+.187,middle+.205))
  const foot=screenFoot(x),rows=round.map((p,i)=>lerp(lerp(p,ledge[i],passenger),pit[i],driver))
  rows[0]=[rows[0][0],max(rows[0][1],foot[1]+.055)]
  return [foot,...rows]
}
// Front of the dashboard at a height, for anything that is mounted on it.
export const faceAt=y=>table([[.75,-.7],[.764,-.668],[.806,-.63],[.849,-.609],[.868,-.604],[.9,-.6015],[.937,-.6],[.97,-.605],[.997,-.623],[1.018,-.653]])(y)

function dashboard(b,m,q,cup){
  const n=[4,20,44][q],k=[1,2,4][q]
  const xs=q?[...seq(q*5,-.775,middle-.226).slice(0,-1),...seq(6,middle-.226,middle-.2).slice(0,-1),...seq(q*4,middle-.2,middle+.183).slice(0,-1),
    ...seq(6,middle+.183,middle+.21).slice(0,-1),...seq(q*4,middle+.21,.132).slice(0,-1),...seq(10,.132,.173).slice(0,-1),...seq(q*6,.173,.52).slice(0,-1),...seq(8,.52,.62).slice(0,-1),...seq(q*3,.62,.775)]:seq(14,-.775,.775)
  const cut=xs.map(x=>bend(profile(x),k).map(([y,z])=>[x,y,z]))
  const half=10*k,rows=cut[0].map((_,j)=>cut.map(c=>c[j]))
  sheet(b,m.dash,rows.slice(0,half+1))
  sheet(b,m.under,rows.slice(half))
  hood(b,m,q)
  if(q===0){b.box(m.under,[0,.74,-.665],[.25,.25,.12],.02);return}
  // Lid of the airbag, with its groove, and the glovebox under it.
  const lid=(u,v)=>{
    const x=mix(.178,.574,u),y=mix(.8655,.9605,v),edge=min(u*.396,(1-u)*.396,v*.095,(1-v)*.095)
    const groove=ramp(x,.205,.235)*(1-ramp(x,.518,.548))*(1-smooth(abs(y-.905)/.0125))
    return [x,y,faceAt(y)+.0035*ramp(edge,0,.0035)-.0062*groove-.0012]
  }
  const fine=(d,l)=>[0,...[.0012,.0024,.0036,.008].map(e=>e/l),...seq(d,.02/l,1-.02/l),...[.008,.0036,.0024,.0012].map(e=>1-e/l),1]
  b.grid(m.dash,fine(n/2,.396),fine(q*7,.095),lid,(u,v,p)=>metres(...p))
  const gap=(x0,x1,y0,y1,r=.012)=>{
    const p=[]
    for(const [cx,cy,a] of [[x1-r,y1-r,0],[x0+r,y1-r,1],[x0+r,y0+r,2],[x1-r,y0+r,3]])for(const t of seq(4)){const g=(a+t)*PI/2;p.push([cx+r*cos(g),cy+r*sin(g)])}
    p.push(p[0])
    return p.flatMap(([x,y],i)=>i&&hypot(x-p[i-1][0],y-p[i-1][1])>.03?seq(5).slice(1).map(t=>[mix(p[i-1][0],x,t),mix(p[i-1][1],y,t)]):[[x,y]]).map(([x,y])=>[x,y,faceAt(y)+.0007])
  }
  b.line(m.dark,gap(.176,.576,.8635,.9625),.0016,q>1?5:3)
  b.line(m.dark,seq(14,.152,.735).map(x=>[x,.8585,faceAt(.8585)+.0006]),.0018,q>1?5:3)
  b.line(m.dark,seq(8,-.735,-.5).map(x=>[x,.8585,faceAt(.8585)+.0006]),.0014,q>1?5:3)
  b.blob(m.dark,[.372,.838,faceAt(.838)+.001],[.042,.0125,.006],null,q>1?16:8)
  b.blob(m.under,[.372,.8285,faceAt(.8285)+.004],[.046,.006,.009],null,q>1?16:8)
  // Warm air for the screen: a long ribbed slot, and three short ones each side.
  const top=(x,z)=>[x,table([[-1.07,.999],[-.906,1.0225],[-.82,1.034],[-.748,1.037]])(z),z]
  b.box(m.dark,[0,1.0176,-.941],[.52,.006,.034],0,[-.14,0,0])
  const ribs=q>1?41:0
  for(let i=0;i<ribs;i++)b.box(m.dash,[mix(-.255,.255,i/(ribs-1)),1.0202,-.941],[.0026,.005,.034],0,[-.14,0,0])
  b.box(m.dash,[0,1.0208,-.941],[.52,.0035,.0026],0,[-.14,0,0])
  if(q>1)for(const s of [-1,1])for(let i=0;i<3;i++){
    const [x,y,z]=top(s*(.612+.026*i),-.79+.012*i)
    b.box(m.dark,[x,y-.0005,z],[.0085,.004,.044],.002,[0,s*.5,0])
  }
  console(b,m,q,cup)
  for(const x of [-.6445,-.0615,.0615,.6445])vent(b,m,[x,.947,-.6],q)
}

// The brow over the instruments: lands on the dashboard at both ends.
const span=.234,lip=r=>.985+.114*max(0,1-abs(r)**2.3)**.9
function hood(b,m,q){
  const over=table([[-1.06,.998],[-.906,1.0225],[-.82,1.034],[-.748,1.037],[-.66,1.02],[-.62,.995]])
  const section=r=>{
    const h=lip(r),crest=h+.013,x=middle+span*r
    const rise=(z,k)=>over(z)-.004+max(0,crest-over(-.722))*k
    return [[-1.0,rise(-1.0,0)],[-.955,rise(-.955,.3)],[-.9,rise(-.9,.74)],[-.83,rise(-.83,.93)],[-.775,rise(-.775,1)],[-.722,mix(crest,rise(-.722,1),.4)],[-.67,h+.0085],[-.632,h+.003],[-.6215,h-.001]].map(([z,y])=>[x,y,z])
  }
  const rs=q?[...seq(q*14,-1,1)]:seq(6,-1,1),k=[1,1,3][q]
  const cut=rs.map(r=>bend(section(r),k))
  sheet(b,m.dash,cut[0].map((_,j)=>cut.map(c=>c[j])))
  const inner=rs.map(r=>{
    const x=middle+span*r,h=lip(r),y=max(.958,h-.008)
    return [[x,h-.001,-.6215],[x,h-.004,-.6235],[mix(x,middle,.02),max(.958,h-.005),-.65],[mix(x,middle,.05),y,-.69]]
  })
  sheet(b,m.dark,inner[0].map((_,j)=>inner.map(c=>c[j])))
  // The black panel the instruments sit in.
  const plate=rs.map(r=>[0,.5,1].map(t=>{const y=mix(.955,max(.96,lip(r)-.006),t);return [middle+.95*span*r,y,gaugeDepth(y)]}))
  sheet(b,m.gloss,plate[0].map((_,j)=>plate.map(c=>c[j])))
}
// The panel leans back a little, towards the driver's eyes.
export const gaugeLean=.2
export const gaugeDepth=y=>gauges[2]-(y-gauges[1])*Math.tan(gaugeLean)

// Middle of the dashboard with the silver plate.
export const plateAt=(u,v,d=0)=>{
  const y=mix(.632,.868,v),w=mix(.0945,.1105,v)
  return [w*(2*u-1),y,consoleFront(y)+.0025+d]
}
const consoleFront=table([[.6,-.634],[.627,-.6265],[.772,-.6025],[.86,-.598],[.9,-.5965],[.95,-.597],[.97,-.604]])
function console(b,m,q,cup){
  const ys=[.965,.95,.9,.86,.82,.772,.7,.64,.622,.612,.606],r=.024
  const ring=y=>{
    const w=mix(.117,.1365,clamp((y-.62)/.25)),f=consoleFront(max(y,.622))-(y<.622?(.622-y)*1.6:0)-(y>.95?(y-.95)*.3:0)
    const out=[[w,-.84],[w,-.72],[w,f-r]]
    for(const t of seq(q>1?5:3).slice(1))out.push([w-r+r*cos(t*PI/2),f-r+r*sin(t*PI/2)])
    return mirrored(out.reverse()).map(([x,z])=>[x,y,z])
  }
  sheet(b,m.dash,ys.map(ring))
  const step=(l,d)=>[0,...[.0014,.003,.007].map(e=>e/l),...seq(d,.016/l,1-.016/l),...[.007,.003,.0014].map(e=>1-e/l),1]
  // Rounded corners and a soft edge.
  const at=(u,v,d=0)=>{
    const a=min(u,1-u)*.21,c=min(v,1-v)*.236,round=.011,k=max(0,round-c)
    const shift=(round-sqrt(max(0,round*round-k*k)))/.21
    const s=u<.5?max(u,0)+shift*(1-2*u):u-shift*(2*u-1),e=min(a,c)
    return plateAt(s,v,d-.004*(1-ramp(e,0,.003)))
  }
  b.grid(m.silver,step(.21,q*6),step(.236,q*6),at,(u,v)=>[u,v])
  b.line(m.dark,[...seq(10,.03,.97).map(u=>at(u,0,-.001)),...seq(10,.04,.96).map(v=>at(1,v,-.001)),...seq(10,.97,.03).map(u=>at(u,1,-.001)),...seq(10,.96,.04).map(v=>at(0,v,-.001)),at(.03,0,-.001)],.0017,3)
  const box=(u,v,w,h,d,mat,lift=0,bevel=.002)=>{const p=plateAt(u,v,lift);b.box(mat,p,[w,h,d],bevel,[-.165*(v<.6?1:.3),0,0])}
  // Radio, two pairs of switches with the hazard button between them.
  if(cup)switches(b,m,q)
  else{
    box(.5,.795,.19,.0585,.012,m.dark,.002,.004)
    box(.5,.795,.184,.0525,.007,m.gloss,.0075,.003)
  }
  for(const u of [.155,.26,.5,.745,.85])box(u,.51,u===.5?.036:.023,.04,.012,m.dark,.003,.003)
  const knob=(u,v,r)=>{
    const [x,y,z]=plateAt(u,v),lean=[PI/2-.165,0,0]
    b.cyl(m.dark,[x,y,z],r,.006,lean,q>1?40:14)
    b.cyl(m.dark,[x,y+.001,z+.009],r*.66,.016,lean,q>1?32:10,r*.72)
    if(q>1)b.box(m.dark,[x,y+.0015,z+.017],[r*.34,r*1.22,.012],.004,[-.165,0,-.5])
  }
  knob(.485,.295,.0235);knob(.245,.15,.0235);knob(.735,.15,.0235);knob(.215,.3,.0125)
  box(.62,.035,.072,.008,.01,m.dark,0,.002)
  if(q>1)box(.56,.035,.03,.006,.012,m.silver,.004,.002)
}

// Round vents: a soft collar, a black ring with four notches, and a domed flap
// split by one curved gap, with a small knob.
function vent(b,m,[x,y,z],q){
  const lean=.12,n=q>1?48:18
  const at=(r,d)=>(a)=>[x+r*cos(a),y+r*sin(a)*cos(lean)+d*sin(lean),z-r*sin(a)*sin(lean)+d*cos(lean)]
  const turn=(mat,list)=>{const ring=seq(n,0,tau);sheet(b,mat,list.map(([r,d])=>ring.map(at(r,d))))}
  turn(m.dash,[[.0665,-.03],[.0625,-.004],[.059,.0075],[.0548,.0125],[.0515,.0125]])
  turn(m.dark,[[.0515,.0125],[.0505,.0155],[.0465,.0162],[.0422,.0125],[.041,.004],[.0395,-.012]])
  const lid=r=>.0068-.0118*(r/.0388)**2.2
  turn(m.dark,[.0388,.036,.03,.02,.01,.0001].map(r=>[r,lid(r)]))
  if(q<1)return
  if(q>1){
    const dot=(u,v,d)=>at(hypot(u,v),lid(hypot(u,v))+d)(Math.atan2(v,u))
    b.grid(m.black??m.gloss,seq(24,-1,1),[-1,1],(u,k)=>{const h=-.0165+.0135*u*u,t=.0021*(1-u**6);return dot(.0372*u,h+k*t,.0006)})
    b.line(m.under,seq(18,-1,1).map(u=>dot(.0365*u,-.0145+.0135*u*u,.0006)),.0007,5)
    b.cyl(m.dark,dot(0,.006,.0015),.0068,.005,[PI/2-lean,0,0],20,.0058)
    for(let i=0;i<4;i++){const p=at(.0468,.0165)(PI/4+i*PI/2);b.box(m.under,p,[.004,.004,.001],0,[-lean,0,PI/4])}
  }
}

// ---- Steering column -------------------------------------------------------
// Local axes of the wheel: x to the right, y up its face, z towards the driver.
export const wheelSpace=([u,v,w])=>{
  const [x,y,z]=column.centre,c=cos(column.lean),s=sin(column.lean)
  return [x+u,y+v*c-w*s,z+v*s+w*c]
}
export function shroud(b,m,q){
  const at=(u,v,w)=>wheelSpace([u,v,w]),tilt=[column.lean,0,0]
  const ring=(w,a,h,drop)=>seq(q>1?28:10,0,tau).map(t=>{const e=.6,c=cos(t),s=sin(t);return at(a*sign(c)*abs(c)**e,-drop+h*sign(s)*abs(s)**e,w)})
  sheet(b,m.dark,[ring(-.036,.036,.036,.004),ring(-.041,.05,.046,.006),ring(-.075,.056,.05,.012),ring(-.13,.058,.052,.02),ring(-.21,.055,.05,.034)])
  for(const s of [-1,1]){
    const p=t=>at(s*mix(.05,.19,t),mix(-.002,.022,t)-(s<0?.012:0),mix(-.078,-.062,t))
    b.line(m.dark,[p(0),p(.35),p(.62)],.0085,q>1?14:6,q>1?10:4)
    b.line(m.dark,[p(.56),p(.78),p(1)],.0125,q>1?18:6,q>1?8:3)
    if(q>1)for(const t of [.6,.7,.8,.9]){const a=p(t-.006),c=p(t+.006);b.rod(m.under,a,c,.0131,18)}
  }
  return tilt
}

// Three-spoke wheel with the big soft pad. Its own axes, as above.
const padTop=x=>-.002+.0555*(1-smooth((abs(x)-.045)/.085)),padFoot=x=>-.06-.05*(1-smooth((abs(x)-.04)/.08))
const dome=(x,v)=>.0085+.031*(1-abs(2*v-1)**3.2)*(1-(abs(x)/.15)**2.6)
export const padAt=(x,y)=>[x,y,dome(x,clamp((y-padFoot(x))/(padTop(x)-padFoot(x))))]
export function steeringWheel(b,m,q){
  const {radius,thick}=column
  const rim=new TorusGeometry(radius,thick,q>1?18:8,q>1?120:q?48:24)
  rim.scale(1,1,.94)
  b.add(m.rim,rim)
  const n=[8,18,40][q],k=[4,8,18][q]
  const upper=padTop,under=padFoot
  const pad=(u,v)=>{
    const x=.1385*(2*u-1),skirt=v<0?-v:v>1?v-1:0,t=clamp(v)
    return [x,mix(under(x),upper(x),t)+(v<0?1:v>1?-1:0)*skirt*.05,dome(x,t)-skirt*.35]
  }
  const vs=[-.08,-.03,...seq(k),1.03,1.08],us=seq(n)
  b.grid(m.pad,us,vs,pad,(_u,_v,p)=>metres(...p))
  // The arms that run into the rim, and the lower spoke.
  for(const s of [-1,1]){
    b.grid(m.rim,seq(q>1?10:4),vs,(t,v)=>{
      const x=mix(.14,radius,t),grow=.028*t**3,c=clamp(v),skirt=v<0?-v:v>1?v-1:0
      const y=mix(under(.1385)-grow,upper(.1385)+grow,c)
      return [s*x,y+(v<0?1:v>1?-1:0)*skirt*.05,mix(dome(.1385,c),.012*(1-(2*c-1)**2)+.002,t)-skirt*.35]
    },(_u,_v,p)=>metres(...p))
    b.grid(m.dark,[0,1],vs,(t,v)=>{const p=pad(1,v);return [s*(p[0]+.0016*t),p[1]*1.004,p[2]-.0008]})
  }
  b.grid(m.rim,seq(q>1?16:6,-1,1),seq(q>1?10:4),(u,t)=>{
    const y=mix(-.1,-radius+.002,t),w=mix(.034,.058,t*t)
    return [w*u,y+(abs(u)>.92?.004:0),mix(.016,.008,t)-.017*abs(u)**4]
  },(_u,_v,p)=>metres(...p))
  b.cyl(m.dark,[0,-.02,-.02],.062,.04,'z',q>1?36:12,.05)
}

// ---- Seats ------------------------------------------------------------------
// Half a cross-section: [out from the middle, above the middle].
const squab=[[0,0],[.06,-.0012],[.11,-.0002],[.142,.0022],[.149,-.0006],[.156,.0026],[.19,.0145],[.226,.024],[.252,.0195],[.272,.004],[.284,-.024],[.284,-.06],[.27,-.1]]
const cushionLine=[[.462,-.418],[.5,-.436],[.535,-.4395],[.562,-.428],[.5745,-.4],[.576,-.36],[.5705,-.325],[.5725,-.295],[.5705,-.24],[.569,-.18],[.5695,-.11],[.5705,-.055],[.568,.02],[.565,.094]]
const backLine=[[.565,.02],[.595,.0],[.63,.002],[.68,.013],[.74,.036],[.81,.076],[.87,.117],[.93,.15],[.98,.176],[1.02,.193],[1.04,.21],[1.0465,.236],[1.04,.268]]
const rearLine=table([[.55,.1],[.7,.148],[.81,.2],[.9,.248],[1.0,.286],[1.03,.284],[1.047,.262]])
const wing=[[0,0],[.06,-.0015],[.118,.001],[.143,.004],[.149,.001],[.156,.006],[.182,.034],[.212,.052],[.236,.05],[.252,.035],[.262,.004]]
const pick=(list,q)=>q>1?bend(list,2):q?list:list.filter((_,i)=>i%2===0||i===list.length-1)

export function frontSeat(b,m,s,q){
  const x0=s*.403
  if(q<1){
    b.box(m.cloth,[x0,.52,-.17],[.55,.11,.52],.04)
    b.box(m.cloth,[x0,.8,.125],[.52,.5,.1],.045,[.43,0,0])
    b.box(m.cloth,[x0,1.163,.23],[.226,.2,.07],.03,[.1,0,0])
    return
  }
  const cross=pick(squab,q),line=pick(cushionLine,q),full=mirrored(cross.slice(1)).length
  const middleOf=list=>list.filter(p=>p[0]<=.1495),rim=list=>list.filter(p=>p[0]>=.1485)
  // The long nose of the cushion is a little narrower than its middle.
  const seat=([a,h],[y,z],sgn)=>{
    const slim=1-.075*ramp(-z,.3,.44),drop=ramp(-z,.405,.44)
    return [x0+sgn*a*slim,y+.0065+h*(1-drop*.72),z+drop*max(0,a-.17)*.5]
  }
  const halves=(list,fn,mat)=>{
    for(const sgn of [-1,1])sheet(b,mat,line.map(p=>list.map(c=>fn(c,p,sgn))))
  }
  if(full){
    sheet(b,m.weave,line.map(p=>[...middleOf(cross).slice(1).reverse().map(c=>seat(c,p,-1)),...middleOf(cross).map(c=>seat(c,p,1))]))
    halves(rim(cross),seat,m.cloth)
  }
  // Plastic skirts, the front valance and the runners.
  for(const sgn of [-1,1])sheet(b,m.shell,seq(8,-.41,.12).map(z=>[[x0+sgn*.272,.476,z],[x0+sgn*.281,.455,z],[x0+sgn*.274,.42,z],[x0+sgn*.262,.402,z]]))
  sheet(b,m.shell,[[.468,-.43],[.44,-.418],[.41,-.4]].map(([y,z])=>seq(8,-.255,.255).map(a=>[x0+a,y,z+.35*max(0,abs(a)-.17)**1.2])))
  for(const sgn of [-1,1])b.box(m.dark,[x0+sgn*.21,.355,-.14],[.032,.075,.46],.004)
  // Backrest, front and rear.
  const rows=pick(backLine,q),sides=pick(wing,q)
  const slope=i=>{const a=rows[max(0,i-1)],c=rows[min(rows.length-1,i+1)],l=hypot(c[0]-a[0],c[1]-a[1])||1;return [(c[0]-a[0])/l,(c[1]-a[1])/l]}
  const wide=y=>1-.03*ramp(y,.62,.56)-.2*ramp(y,.95,1.047)**1.6
  const back=([a,d],i,sgn)=>{
    const [y,z]=rows[i],[t,n]=slope(i),k=1-ramp(y,.96,1.04)*.8
    return [x0+sgn*a*wide(y),y+d*n*k,z-d*t*k]
  }
  const ids=rows.map((_,i)=>i),mid=middleOf(sides)
  sheet(b,m.weave,ids.slice(0,-3).map(i=>[...mid.slice(1).reverse().map(c=>back(c,i,-1)),...mid.map(c=>back(c,i,1))]))
  sheet(b,m.cloth,ids.slice(-4).map(i=>[...mid.slice(1).reverse().map(c=>back(c,i,-1)),...mid.map(c=>back(c,i,1))]))
  for(const sgn of [-1,1])sheet(b,m.cloth,ids.map(i=>[...rim(sides).map(c=>back(c,i,sgn)),...[.35,.72,1].map(t=>{
    const p=back(sides.at(-1),i,sgn),[y]=rows[i],r=[x0+sgn*(.262-.02*t**3)*wide(y),y-.004,rearLine(y)]
    return [mix(p[0],r[0],t*t),mix(p[1],r[1],t),mix(p[2],r[2],t)]
  })]))
  const ys=seq(q*7,.56,1.043)
  sheet(b,m.shell,ys.map(y=>seq(q*8,-1,1).map(u=>[x0+.242*wide(y)*u,y,rearLine(y)+.012*(1-u**4)-.0])))
  if(q>1){
    for(const sgn of [-1,1])b.line(m.seam,cushionLine.slice(2).map(p=>seat([.149,-.0002],p,sgn)),.0011,4,30)
    b.line(m.seam,seq(10,-.147,.147).map(a=>[x0+a,.5722,-.3085]),.0012,4)
    b.line(m.seam,seq(10,-.143,.143).map(a=>[x0+a,.7405,.0355]),.0012,4)
  }
  // Headrest on its two posts, and the adjusters.
  const head=q>1?24:10
  for(const sgn of [-1,1])b.rod(m.trim,[x0+sgn*.058,1.02,.235],[x0+sgn*.058,1.09,.238],.0058,q>1?12:6)
  b.grid(m.cloth,seq(head,-PI,PI),seq(q>1?14:7,-PI/2,PI/2),(a,v)=>{
    const e=.5,p=(n,k)=>sign(n)*abs(n)**k,c=p(cos(v),e)
    const u=c*p(cos(a),e),w=c*p(sin(a),e*1.2),h=p(sin(v),.55)
    return [x0+.114*u,1.163+.103*h+.012*w,.2305+.036*w*(1+.1*h)-.012*h+.01*u*u]
  },(_u,_v,p)=>metres(...p))
  const out=s*.286
  b.cyl(m.dark,[x0+out,.505,.045],.026,.02,'x',q>1?28:10)
  b.box(m.dark,[x0+out,.47,-.2],[.018,.03,.16],.008,[.06,0,0])
  b.box(m.dark,[x0-s*.275,.6,.06],[.03,.075,.04],.007,[.35,0,0])
  b.box(m.red,[x0-s*.275,.635,.046],[.018,.012,.022],.002,[.35,0,0])
}

function rearBench(b,m,q){
  const k=q>1?2:1,n=q?28:8
  const cushion=bend([[.36,.434],[.5,.424],[.585,.428],[.613,.446],[.617,.49],[.6,.6],[.574,.72],[.55,.79]],k)
  const crown=x=>.012*(1-ramp(abs(abs(x)-.36),.2,.32))-.03*ramp(abs(x),.62,.71)
  sheet(b,m.cloth,cushion.map(([y,z],i)=>seq(n,-.706,.706).map(x=>[x,y+(i>1?crown(x):0),z])))
  const back=bend([[.52,.822],[.6,.846],[.7,.898],[.8,.95],[.9,.996],[.985,1.045],[1.035,1.082],[1.056,1.115],[1.054,1.165],[1.02,1.196]],k)
  sheet(b,m.cloth,back.map(([y,z],i)=>seq(n,-.7,.7).map(x=>[x*(1-.02*(i/back.length)),y,z-(i<back.length-3?.6*crown(x):0)])))
  if(q)for(const x of [-.36,.36])for(const [list,lift,z0] of [[cushion.slice(3*k),.0022,0],[back.slice(1,-3*k),.0022,-.0018]])
    sheet(b,m.weave,list.map(([y,z])=>seq(8,-.17,.17).map(a=>[x+a,y+(z0?0:crown(x+a)+lift),z+(z0?-.6*crown(x+a)+z0-.001:0)])))
  for(const x of [-.4,.4]){
    b.box(m.cloth,[x,1.152,1.14],[.235,.165,.062],.028,[.16,0,0])
    if(q)for(const e of [-.05,.05])b.rod(m.trim,[x+e,1.03,1.13],[x+e,1.08,1.135],.0055,6)
  }
}

function parcelShelf(b,m,q){
  const rows=[[1.035,1.187],[1.061,1.228],[1.084,1.28],[1.0855,1.4],[1.0865,1.55],[1.089,1.66]]
  sheet(b,m.carpet,rows.map(([y,z],i)=>seq(q?18:4,-1,1).map(u=>{
    const x=.7*u,edge=z-.17*ramp(z,1.3,1.66)*u*u
    return [x,min(y,topAt(abs(x),max(edge,1.62))-.02+(edge<1.62?.05:0)),edge]
  })))
  if(!q)return
  for(const s of [-1,1]){
    b.cyl(m.dark,[s*.44,1.088,1.42],.082,.008,'y',28)
    b.cyl(m.under,[s*.44,1.093,1.42],.07,.004,'y',28)
  }
}

// ---- Doors --------------------------------------------------------------------
// Inner skin of a door by height. The pull, the insert, the grip and the pocket
// sit on it.
const front=table([[.281,.796],[.3,.752],[.38,.761],[.46,.77],[.6,.772],[.62,.785],[.755,.781],[.79,.759],[.88,.744],[.945,.739],[.96,.747],[.967,.772],[.97,.796]])
const rear=table([[.321,.784],[.345,.742],[.38,.747],[.48,.772],[.62,.765],[.74,.733],[.84,.728],[.88,.742],[.94,.737],[.99,.733],[1.0,.745],[1.006,.77],[1.01,.79]])
export const cardAt=(isRear,z,y,d=0)=>{
  const x=(isRear?rear:front)(y),skin=sideAt(z,clamp3(y,.33,.92))-.047
  return min(x,skin)-d
}
export function doorCard(b,m,s,isRear,q){
  const {front:f,centre:c,back:r}=loganShape.apertures,a=isRear?c:f,e=isRear?r:c
  const top=isRear?1.006:.968,foot=isRear?.33:.296
  const z=(u,y)=>mix(a(min(y,1.05))+(isRear?.055:.045),e(min(y,1.05))-.03,u)
  const at=(zz,y,d=0)=>[s*cardAt(isRear,zz,y,d),y,zz]
  const ys=q>1?[foot,...seq(26,foot+.012,top-.02),top-.012,top-.006,top]:q?[foot,...seq(10,foot+.015,top-.03),top-.01,top]:seq(4,foot,top)
  b.grid(m.card,[3,10,30][q],ys,(u,y)=>at(z(u,y),y),(_u,_v,p)=>metres(...p))
  const near=isRear?z(.3,.8):-.43,far=z(1,.8)-.035
  const patch=(mat,test,cols,rows,lift,uv)=>b.grid(mat,cols,rows,(u,v)=>{const [zz,y,d=lift]=test(u,v);return at(zz,y,d)},uv||((_u,_v,p)=>metres(...p)))
  // Cloth insert, pointed towards the front.
  patch(m.weave,(u,v)=>{
    const tip=u<.45?sqrt(max(0,1-((.45-u)/.45)**2)):1,h=mix(.0,1,tip)
    return [mix(near,far,u),mix(.861-.052*h,.861+.05*h,v)+.012*(u-.5),.0022+.0035*sqrt(max(0,min(1,8*v*(1-v)*h)))]
  },[4,14,34][q],[1,4,8][q],.003)
  if(!q)return
  if(q>1)b.line(m.seam,[...seq(16).map(t=>[t,0]),...seq(16,1,0).map(t=>[t,1])].map(([u,v])=>{
    const tip=u<.45?sqrt(max(0,1-((.45-u)/.45)**2)):1
    return at(mix(near,far,u),mix(.861-.052*tip,.861+.05*tip,v)+.012*(u-.5),.0025)
  }),.0016,4,70,true)
  // Armrest with the pull cut into its top.
  const rest=[mix(near,far,.18),far+.012],n=q>1?26:10
  patch(m.card,(u,v)=>{
    const zz=mix(...rest,u),nose=sqrt(max(0,1-max(0,1-u*4.2)**2)),d=.056*nose*sin(PI*clamp(v*.94+.03))**.55
    return [zz,mix(.7,.797,v)-.02*(1-nose)*(v-.5),d]
  },n,q>1?14:6,0)
  b.blob(m.dark,at(mix(...rest,.5),.795,.026),[.012,.007,.055],null,q>1?16:8)
  // Black grip in its bowl.
  const gz=isRear?z(.22,.86):-.545,gy=isRear?.905:.868
  b.blob(m.dark,at(gz,gy,.001),[.006,.031,.061],[.12*0,0,0],q>1?28:10)
  b.box(m.dark,at(gz+.012,gy+.004,.011),[.008,.021,.074],.0035)
  // Speaker behind its own grille, and the pocket along the foot.
  if(!isRear){
    const sz=-.665,sy=.52,r=.078
    for(const [mat,rr,d] of [[m.card,r+.008,.004],[m.card,r,.011],[m.under,r*.9,.0125]])b.cyl(mat,[s*(cardAt(false,sz,sy)-d/2),sy,sz],rr,d,'x',q>1?48:18)
    if(q>1)for(let i=1;i<7;i++)for(let j=0;j<i*8;j++){
      const g=tau*j/(i*8),rr=r*.85*i/6
      b.cyl(m.dark,[s*(cardAt(false,sz,sy)-.0128),sy+rr*sin(g),sz+rr*cos(g)],.0021,.0006,'x',6)
    }
  }
  const pz=isRear?[z(.12,.42),z(.8,.42)]:[-.6,.07]
  patch(m.card,(u,v)=>{
    const zz=mix(...pz,u),edge=1-abs(2*u-1)**8
    return [zz,mix(.315,isRear?.45:.455+.02*(1-u),v),(.012+.04*v**.5)*edge]
  },q>1?24:8,q>1?10:4,0)
  patch(m.dark,(u,v)=>[mix(...pz,u),isRear?.448:.4535+.02*(1-u),mix(.0,.049,v)*(1-abs(2*u-1)**8)],q>1?24:8,1,0)
  if(isRear){
    // Winder. The front windows are electric.
    const w=[z(.36,.66),.665],d=.012
    b.cyl(m.dark,at(...w,d),.022,.022,'x',q>1?24:10)
    b.rod(m.dark,at(...w,.024),at(w[0]-.052,w[1]+.058,.032),.0075,8)
    b.cyl(m.dark,at(w[0]-.052,w[1]+.058,.046),.0115,.03,'x',q>1?18:8)
  }
}

const outlineTable=(list,a,b)=>table(list.map(p=>[p[a],p[b]]).sort((p,q)=>p[0]-q[0]))
let openings
function frontWindow(){
  if(openings)return openings
  const l=lines(),edge=l.windowFront,low=edge.filter(p=>p[1]>.955&&p[1]<1.4)
  const mid=y=>mix(-.25,.05,ramp(y,.95,1.4))
  return openings={edge,front:outlineTable(low.filter(p=>p[2]<mid(p[1])),1,2),back:outlineTable(low.filter(p=>p[2]>=mid(p[1])),1,2),
    top:outlineTable([...l.doorTop].filter(p=>p[2]<-.3),1,2)}
}
export function doorPane(s,u,t){
  const {front,back}=frontWindow(),y=mix(.957,1.398,t),z=mix(front(y),back(y),u)
  return [s*(glassAt(z,y)-.0145),y,z]
}
export function doorFrame(b,m,s){
  const {edge,front,top}=frontWindow(),n=edge.length
  const middle=edge.reduce((a,p)=>[a[0]+p[1]/n,a[1]+p[2]/n],[0,0])
  const ring=(out,depth)=>[...edge,edge[0]].map((p,i)=>{
    const a=edge[(i-1+n)%n],c=edge[(i+1)%n],l=hypot(c[1]-a[1],c[2]-a[2])||1
    let ny=(c[2]-a[2])/l,nz=-(c[1]-a[1])/l
    if(ny*(p[1]-middle[0])+nz*(p[2]-middle[1])<0){ny=-ny;nz=-nz}
    const y=p[1]+ny*out,z=p[2]+nz*out
    const glass=glassAt(z,clamp3(y,.95,1.45)),skin=out>.05?min(glass,sideAt(z,y)):glass
    return [s*(skin-depth),y,z]
  })
  sheet(b,m.dark,[ring(-.006,.016),ring(-.005,.022),ring(.001,.026),ring(.006,.025)])
  sheet(b,m.paint,[ring(.004,.022),ring(.007,.031),ring(.012,.034),ring(.03,.037),ring(.053,.035)])
  sheet(b,m.dark,[ring(.053,.035),ring(.057,.04),ring(.066,.032),ring(.076,.012)])
  // Corner piece that carries the mirror, with the stick that sets it.
  const rows=seq(14,.95,1.16)
  sheet(b,m.card,rows.map(y=>{
    const z0=y<1.057?-.862:top(y)-.012,z1=front(max(y,.956))-.011
    const at=(z,d)=>[s*(glassAt(max(z,-.83),max(y,.97))-d),y,z]
    return [...seq(8).map(t=>at(mix(min(z0,z1),z1,t),.052+.006*sin(PI*t))),at(z1+.006,.046),at(z1+.009,.018)]
  }))
  b.rod(m.dark,[s*(glassAt(-.725,1.02)-.05),1.0,-.725],[s*(glassAt(-.725,1.02)-.075),1.006,-.715],.0055,12)
  b.blob(m.dark,[s*(glassAt(-.725,1.02)-.079),1.007,-.713],[.006,.009,.009],null,14)
  b.cyl(m.dark,[s*.752,.985,.055],.0055,.034,'y',12)
}
// Printed border of the windscreen from inside.
export function screenBorder(b,m){
  const at=(u,t)=>loganShape.windscreen(-1,u,t,-.0055)
  for(const s of [-1,1])sheet(b,m.dark,[.934,.95,.966].map(u=>seq(24,0,.99).map(t=>at(s*u,t))))
  sheet(b,m.dark,[.935,.95,.966].map(t=>seq(36,-.95,.95).map(u=>at(u,t))))
  sheet(b,m.dark,[-.01,.03,.066].map(t=>seq(36,-.95,.95).map(u=>at(u,max(0,t)))))
}

// ---- Floor, tunnel and pedals ----------------------------------------------
export const carpet=.302
function floor(b,m,q){
  const along=[[.92,.345],[.42,.336],[.0,.334],[-.3,.317],[-.5,.3025],[-.62,.297],[-.74,.294],[-.8,.306],[-.852,.4],[-.878,.564],[-.888,.77]]
  const across=[[.735,.012],[.62,0],[.3,0],[.112,.003],[.101,.03],[.096,.17],[.088,.2],[.06,.212],[0,.214]]
  const row=([z,y])=>[...across.map(([x,h])=>[-x,min(.77,max(y+h,h>.1?.43+h*.46-ramp(z,.0,.06)*.12:0)),z]),...across.slice(0,-1).reverse().map(([x,h])=>[x,min(.77,max(y+h,h>.1?.43+h*.46-ramp(z,.0,.06)*.12:0)),z])]
  sheet(b,m.carpet,(q?along:along.filter((_,i)=>i%3===0||i===10)).map(row))
  if(!q)return
  // Rubber mats with a raised rim.
  for(const s of [-1,1]){
    const x0=s*.39,h=(u,v)=>{const e=min(u,1-u,v,1-v);return .0014+.005*ramp(e,.0,.02)*(1-ramp(e,.03,.05))}
    const y=z=>table([[-.74,.294],[-.62,.297],[-.5,.3025],[-.3,.317]])(z)
    b.grid(m.dark,fine2(q*7),fine2(q*7),(u,v)=>{const z=mix(-.725,-.33,v);return [x0+mix(-.215,.215,u),max(y(z),v>.3&&v<.7?0:0)+h(u,v)-.0012,z]},(_u,_v,p)=>metres(...p))
  }
}
const fine2=n=>[0,.02,.03,.05,...seq(n,.08,.92),.95,.97,.98,1]

export function pedals(b,m){
  for(const [x,w,h,y,z,tilt] of [[-.505,.062,.056,.415,-.735,-.62],[-.39,.066,.056,.415,-.735,-.62],[-.283,.046,.12,.375,-.762,-.95]]){
    b.line(m.metal,[[x,y+.3,z-.075],[x,y+.14,z-.05],[x,y+.012,z-.006]],.0075,8,12)
    b.box(m.dark,[x,y,z],[w,h,.016],.005,[tilt,0,0])
    const c=cos(tilt),s=sin(tilt)
    for(let i=0;i<5;i++){const v=mix(-.4,.4,i/4)*h;b.box(m.under,[x,y+v*c-.009*s,z+v*s+.009*c],[w*.84,.0045,.004],.001,[tilt,0,0])}
  }
  b.box(m.dark,[-.62,.4,-.77],[.075,.18,.016],.006,[-.8,0,0])
}

// Between the seats: tray, holders, boot of the lever and the handbrake slot.
export function tunnel(b,m,q){
  const w=z=>mix(.083,.062,ramp(z,-.36,-.02)),h=z=>table([[-.672,.612],[-.6,.6185],[-.4,.6185],[-.33,.606],[-.1,.602],[.02,.594]])(z)
  const zs=q>1?[-.672,-.66,...seq(16,-.63,0),.015,.022]:seq(5,-.672,.022)
  sheet(b,m.under,zs.map(z=>mirrored([[0,h(z)],[w(z)*.7,h(z)],[w(z)-.006,h(z)-.002],[w(z),h(z)-.012],[w(z)+.004,.5],[w(z)+.012,.43]].slice(1)).map(([x,y])=>[x,y-.05*ramp(z,.0,.022),z])))
  if(!q){b.blob(m.dark,[0,.71,-.48],[.025,.03,.026]);return}
  const n=q>1?36:12
  for(const [x,z,r] of [[.041,-.6,.034],[-.041,-.6,.03]]){
    b.cyl(m.dark,[x,.6195,z],r,.003,'y',n)
    b.add(m.under,new TorusGeometry(r,.0028,6,n).rotateX(PI/2),[x,.6205,z])
  }
  b.add(m.yellow,new TorusGeometry(.0125,.0022,6,24).rotateX(PI/2),[.05,.6205,-.541])
  b.cyl(m.dark,[.05,.6235,-.541],.0095,.008,'y',18)
  b.box(m.dark,[0,.603,-.12],[.03,.006,.21],.002)
}
// Pivots of the gear lever and the handbrake, and the knob above the first.
export const lever={gear:[0,.5,-.482],knob:.211,brake:[-.004,.603,-.035]}
export function gearLever(b,m,q){
  const n=q>1?32:10,k=lever.knob
  b.rod(m.dark,[0,.18,0],[0,k-.02,0],.0085,q>1?16:6)
  sheet(b,m.under,[[.0125,k-.034],[.0165,k-.028],[.0195,k-.018],[.0235,k-.006],[.0255,k+.003],[.0245,k+.012],[.0205,k+.018],[.013,k+.0205],[0,k+.0212]].map(([r,y])=>seq(n,0,tau).map(a=>[r*cos(a),y,1.06*r*sin(a)])))
}
export function handbrake(b,m,q){
  const n=q>1?24:8
  b.box(m.dark,[0,.004,-.05],[.026,.034,.13],.007)
  const ring=(z,r,h=r)=>seq(n,0,tau).map(a=>[r*cos(a),.012+h*sin(a),z])
  const ribs=q>1?seq(14,-.215,-.272).flatMap(z=>[[z,.0172],[z-.0014,.0158],[z-.0028,.0158]]):[]
  sheet(b,m.dark,[[-.1,.011],[-.115,.0145],[-.15,.0165],[-.2,.0172],...ribs,[-.276,.0165],[-.284,.0125],[-.287,.0001]].map(([z,r])=>ring(z,r)))
  if(q>1)b.cyl(m.under,[0,.012,-.289],.0062,.008,'z',16)
}
const placed=(b,[x,y,z],turn)=>{
  const inner=batch('Lever'),move=g=>{g.rotateX(turn);g.translate(x,y,z);return g}
  return {inner,done(){for(const o of inner.finish().children)b.add(o.material,move(o.geometry))}}
}
// Leather boot around the lever, folded where it bends.
export function gaiter(b,m,q,top=[0,.69,-.482]){
  const n=q>1?64:16
  sheet(b,m.leather,[[.047,.619,1],[.0475,.626,1],[.043,.634,.96],[.0355,.645,.8],[.0325,.654,.62],[.0245,.664,.45],[.0215,.674,.25],[.0145,.684,.1],[.0125,.692,0]].map(([r,y,k],i)=>seq(n,0,tau).map(a=>{
    const fold=1+(i>1&&i<8?.075*sin(5*a+i*1.35)*sin(i*.9+1.1):0)
    return [mix(top[0],0,k)+r*fold*cos(a)*mix(1,.92,k),y,mix(top[2],-.478,k)+r*fold*sin(a)*mix(1,1.24,k)]
  })))
}

// ---- Pillars and roof -----------------------------------------------------------
const along=(list,n)=>{
  const d=[0];for(let i=1;i<list.length;i++)d.push(d[i-1]+hypot(...list[i].map((v,k)=>v-list[i-1][k])))
  return seq(n).map(t=>{const g=t*d.at(-1);let i=0;while(i<d.length-2&&g>d[i+1])i++;const f=(g-d[i])/(d[i+1]-d[i]||1);return lerp(list[i],list[i+1],clamp(f))})
}
export const liningAt=(x,z)=>{
  const mid=table([[-.414,1.4105],[-.36,1.4275],[-.3,1.447],[-.244,1.4615],[-.157,1.4815],[-.072,1.4955],[.147,1.5085],[.632,1.5105],[.866,1.503],[1.01,1.482],[1.102,1.449],[1.13,1.43]])(z)
  return mid-.036*(x/.59)**2-.062*ramp(abs(x),.565,.635)
}
// Upper edge of the door openings, just inside the seals.
let upper
const frame=()=>upper??=(()=>{
  const l=lines(),byDepth=(a,c)=>a[2]-c[2]
  const front=[...l.doorTop].sort(byDepth),rear=[...l.rearDoorTop].sort(byDepth)
  return {front,rear,all:[...front,...rear].sort(byDepth)}
})()
export function roofTrim(b,m,q,cup){
  // Finer rows behind the windscreen, where a roll folds the roof most sharply.
  const n=[6,16,28][q],zs=q>1?seq(34,-.414,1.12):[...seq(q?10:5,-.414,-.06).slice(0,-1),...seq(q?12:4,-.06,1.12)]
  b.grid(m.lining,seq(n,-1,1),zs,(u,z)=>{
    const x=u*mix(.632,.622,ramp(z,.6,1.1)),z1=z+(z<-.3?.045*(x/.62)**2*ramp(-z,.3,.414):0)
    return [x,liningAt(x,z1)-(q?0:.012),z1]
  },(_u,_v,p)=>metres(p[0],0,p[2]))
  const edge=u=>{const g=loganShape.windscreen(-1,u,.962,cup?-.012:-.007),z=-.4+.045*(g[0]/.62)**2;return [g,[g[0],liningAt(g[0],z)-.002,z-.012],[g[0]*1.01,liningAt(g[0],z+.01),z+.01]]}
  if(q)b.grid(m.lining,seq(n,-.95,.95),[0,1,2],(u,i)=>edge(u)[i],(_u,_v,p)=>metres(p[0],0,p[2]))
  const top=frame()
  for(const s of [-1,1]){
    // Windscreen pillar: from the dirt edge of the glass to the door seal.
    const glass=along(seq(20).map(t=>loganShape.windscreen(-1,.955,mix(.0,.995,t),-.01)),16)
    const door=along(top.front.filter(p=>p[1]>1.0&&p[2]<-.2),16)
    const rows=glass.map((g,i)=>{
      const d=[door[i][0]-.022,door[i][1]-.007,door[i][2]+.006]
      return seq(q>1?8:3).map(t=>{const p=lerp(g,d,t),k=cup?.12*sin(PI*t):sin(PI*t);return [s*(p[0]-.026*k),p[1]-.012*k,p[2]+.022*k]})
    })
    sheet(b,m.lining,rows)
    const seal=line=>sheet(b,m.dark,line.map(([x,y,z])=>[[s*(x-.021),y-.0075,z+.0065],[s*(x-.012),y,z],[s*(x-.004),y+.006,z-.006]]))
    if(q)seal(door)
    if(q>1)b.line(m.dark,door.map(([x,y,z])=>[s*(x-.021),y-.009,z+.009]),.0068,8,40)
    // Along the roof from pillar to pillar, down to the seals.
    const rail=along(top.all.filter(p=>p[2]>-.35&&p[2]<1.06),q?26:6)
    sheet(b,m.lining,rail.map(([x,y,z])=>[[s*.6,liningAt(.6,clamp3(z,-.4,1.12))+.002,z],[s*(x-.042),y-.026,z],[s*(x-.02),y-.0135,z]]))
    if(q)sheet(b,m.dark,rail.map(([x,y,z])=>[[s*(x-.021),y-.014,z],[s*(x-.012),y-.004,z],[s*(x-.003),y+.004,z]]))
    if(q>1)b.line(m.dark,rail.map(([x,y,z])=>[s*(x-.021),y-.0155,z]),.0068,8,48)
    // Middle pillar with the belt.
    const zc=y=>mix(loganShape.apertures.centre(min(y,1.45)),loganShape.apertures.centre(min(y,1.45))+.0,1)
    const post=y=>(y>1?glassAt(zc(y)+.03,y):sideAt(zc(y)+.03,y))-.062
    sheet(b,m.lining,seq(q?14:3,.33,1.42).map(y=>seq(q?6:2,-1,1).map(u=>[s*(post(y)-.012*(1-u**4)-(y<1?.012:0)),y,zc(y)+.03+u*mix(.105,.058,ramp(y,.8,1.1))])))
    if(q&&!cup){
      const a=[s*(post(1.27)-.03),1.27,zc(1.27)+.02],c=[s*(post(.42)-.03),.42,zc(.42)+.06]
      b.grid(m.dark,[-1,1],seq(8),(u,t)=>{const p=lerp(a,c,t);return [p[0]+s*.012*sin(PI*t),p[1],p[2]+.0235*u]})
      b.box(m.dark,[a[0]+s*.006,a[1]+.01,a[2]],[.02,.05,.062],.007)
    }
    // Rear pillar down to the parcel shelf.
    const quarter=y=>table([[.9,1.09],[1.02,1.085],[1.2,1.075],[1.34,.97],[1.43,.84]])(y),rearEdge=y=>table([[.9,1.6],[1.06,1.57],[1.2,1.42],[1.34,1.24],[1.43,1.1]])(y)
    sheet(b,m.lining,seq(q?10:3,.98,1.43).map(y=>seq(q?8:2).map(t=>{const z=mix(quarter(y),rearEdge(y),t);return [s*(min(sideAt(z,y),glassAt(z,y))-.05-.02*sin(PI*t)),y,z]})))
  }
  if(!q)return
  if(cup)return roofRibs(b,m,q)
  // Sun visors folded up, the lamp and the grab handles.
  for(const s of [-1,1]){
    const soft=q>1?[0,.012,.03,.055,...seq(6,.1,.9),.945,.97,.988,1]:4
    b.grid(m.lining,soft,q>1?soft:3,(u,v)=>{
      const x=s*mix(.115,.485,u),z=mix(-.392,-.262,v),e=min(u*.37,(1-u)*.37,v*.13,(1-v)*.13),r=.008,k=max(0,1-e/r)
      return [x,liningAt(x,z)-.004-.014*sqrt(max(0,1-k*k)),z+.045*(x/.62)**2]
    })
    b.line(m.lining,[[s*.575,1.462,.27],[s*.548,1.44,.3],[s*.545,1.438,.38],[s*.575,1.462,.41]],.008,q>1?10:5,q>1?16:6)
  }
  b.box(m.lining,[0,liningAt(0,-.21)-.006,-.21],[.145,.016,.075],.006,[-.17,0,0])
  b.box(m.lens,[0,liningAt(0,-.205)-.0145,-.205],[.085,.006,.05],.003,[-.17,0,0])
}

// ---- Assemblies ------------------------------------------------------------------
// Everything that stays put, seen from outside. Doors carry their own cards.
// A cup car is stripped to the paint. Battle cars bring a cage of their own, and
// keep their spare in the boot.
export function cabin(b,m,q,{cup=false,near=false,bracing=true}={}){
  const bare=cup&&q
  if(bare){
    m={...m,lining:m.bare}
    bareFloor(b,m,q,near)
    crewTools(b,m,q)
    if(bracing)cage(b,m,q,near)
  }else{
    floor(b,m,q)
    tunnel(b,m,q)
  }
  dashboard(b,m,q,cup)
  shroud(b,m,q)
  roofTrim(b,m,q,cup)
  if(near)return
  if(q){
    gaiter(b,m,q)
    pedals(b,m)
    const stick=placed(b,lever.gear,0),brake=placed(b,lever.brake,.1)
    gearLever(stick.inner,m,q);stick.done()
    handbrake(brake.inner,m,q);brake.done()
    b.box(m.dark,[0,1.343,-.43],[.25,.07,.022],.009)
    b.rod(m.dark,[0,1.35,-.44],[0,1.392,-.462],.0085,8)
  }
  for(const s of [-1,1])(bare?bucket:frontSeat)(b,m,s,q)
  if(bare)return stowage(b,m,q,bracing)
  if(cup)return
  rearBench(b,m,q)
  parcelShelf(b,m,q)
}

// Colours of the trim, as they look under a grey sky.
export const tones={
  dash:0x525251,under:0x313131,dark:0x111214,gloss:0x1b1c1f,silver:0xaeb1b2,card:0x8f9294,lining:0xc6c6c4,
  cloth:0x5b606a,weave:0x7d828c,shell:0x7c7d7c,carpet:0x18191b,leather:0x1a1a1b,rim:0x26282b,pad:0x2c2e32,
  seam:0x33363c,trim:0xb8babb,metal:0x8b8d8e,red:0xb3231a,yellow:0xd79a1c,lens:0xe6e3da
}
// One mesh with the colours in its corners, so that a car needs a single draw
// for all it shows through the windows.
const roles=Object.fromEntries(Object.entries(tones).map(([k,v])=>[k,{name:k,color:new Color(v),roughness:/silver|trim|metal/.test(k)?.45:.82,metalness:/silver|trim|metal/.test(k)?.4:0}]))
export function painted(build,more){
  const b=batch('Cabin')
  build(b,more?{...roles,...more}:roles,1)
  const parts=b.finish().children.map(({geometry:g,material:{color:tone,lift=1}})=>{
    const n=g.attributes.position.count,c=new Float32Array(3*n),y=g.attributes.position
    for(let i=0;i<n;i++){
      // Seen from outside a cabin is dark, and darker towards the floor.
      const shade=min(1,lift*mix(.16,.56,ramp(y.getY(i),.34,1.05)))
      c[3*i]=tone.r*shade;c[3*i+1]=tone.g*shade;c[3*i+2]=tone.b*shade
    }
    g.setAttribute('color',new Float32BufferAttribute(c,3))
    return g
  })
  return parts.length>1?mergeGeometries(parts):parts[0]
}
// Puts a part of the cabin into a body: opponents take it in their own few
// triangles, the full car as one mesh.
export function furnish(b,m,build){
  if(b.compact)return build(b,roles,0)
  b.add(m.cabin??=material('Cabin trim',0xffffff,.8,0,{vertexColors:true}),painted(build,m.rally))
}
export const passengerRoom=(b,m,entry)=>furnish(b,m,(p,k,q)=>cabin(p,k,q,{cup:!!entry?.cup,bracing:!entry?.battle}))
export const innerDoor=(b,m,s,rear)=>furnish(b,m,(p,k,q)=>(m.rally&&q?plainDoor:doorCard)(p,k,s,!!rear,q))

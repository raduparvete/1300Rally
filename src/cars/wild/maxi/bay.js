import {clamp,mix,seq,smooth,tau} from '../../dacia1300/extSurface.js'
import {alloy,brass,bright,casting,cavity,enamel,foundry,galvanised,graphite,iron,red,rubber} from '../../dacia1300/machining.js'
import {partition,aroundWindow,windowSeal} from './room.js'
import {airbox} from './engine.js'

const sides=[-1,1]
const sheetAlloy=alloy(0xb3b4b0,.46,.74),foil=alloy(0xcfcac0,.3,.86),welded=alloy(0xb9bab6,.4,.8),tube=alloy(0xd3d0c6,.37,.1)
const lead=alloy(0x1c1c1e,.78,.03),braid=alloy(0x8f8f8b,.5,.7),blue=alloy(0x1d4f9a,.33,.45),gold=alloy(0xc79a45,.36,.72)
const milk=alloy(0xd8d3bd,.4,.02),spunRim=alloy(0xc9cac6,.33,.84)

// Where the wheelhouse stands in the way, seen from the engine.
export function wheelhouse(p,z){
  const y=p.archHeight(p.axle+clamp(z-p.axle,-p.rearArch[0],p.rearArch[0]))
  return Math.min(y+.088+.068*(y-.31)/.32,p.belt(z)-.034)
}
export const maxiLight=(x,y,z)=>{
  // Darkest beside the sump, brightest on whatever stands under the opening.
  const depth=mix(.26,.98,smooth((y-.34)/.5)),forward=mix(.72,1,smooth((z-.52)/.4))
  return depth*forward*mix(1,.8,smooth((Math.abs(x)-.42)/.2))
}

function liners(b,p,paint){
  const zs=seq(40,p.axle-p.rearArch[0]+.002,p.axle+p.rearArch[0]-.002)
  for(const s of sides){
    // Painted sheet over each wheelhouse, down to the frame rail.
    const crown=z=>wheelhouse(p,z)+.007
    const outer=z=>p.sideWidth(z,Math.min(crown(z)+.02,p.belt(z)))-.026
    const rows=[[0,0],[.35,0],[.72,0],[.93,0],[.975,-.003],[1,-.016],[1.004,-.05],[1.006,-.5],[1.006,-1]]
    b.grid(paint,s>0?zs:zs.slice().reverse(),rows,(z,[t,d])=>{
      const c=crown(z),low=Math.min(c-.03,.42)
      return [s*mix(outer(z),.438,Math.min(1,t))-s*Math.max(0,t-1),d<-.05?mix(c-.05,low,(-d-.05)/.95):c+d,z]
    })
    b.line(paint,zs.map(z=>[s*.4365,crown(z)-.012,z]),.0055,6,60)
    for(const z of [zs[0]-.012,zs.at(-1)+.012])b.grid(paint,(s>0)===(z>p.axle)?[.4375,.52,.6,.68,1]:[1,.68,.6,.52,.4375],[0,.5,1],(x,t)=>
      [s*Math.min(x,outer(z)),mix(crown(z),.42,t),z])
    for(const z of seq(7,.83,1.41))b.cyl(paint,[s*.4355,crown(z)-.05,z],.0055,.003,'x',8)
    // Shiny blanket where the turbine glows next to the panel.
    if(s<0){
      b.grid(foil,seq(14,.84,1.16),6,(z,t)=>[-.4335+.0016*Math.sin(z*61+t*9),mix(Math.min(crown(z)-.06,.74),.45,t),z])
      for(const z of [.86,1.0,1.14])for(const y of [.49,.6,.69])b.bolt([-.431,y,z],.005,'x',galvanised,true)
    }
    // Shelf in front of the wheel, over the end of the sill.
    b.grid(paint,s>0?[.36,.52,.66,.745]:[.745,.66,.52,.36],[[.505,.45],[.51,.4],[.525,.386],[.72,.386],[.757,.4]],(x,[z,y])=>[s*x,y,z])
    b.box(paint,[s*.365,.35,.63],[.012,.085,.26],.003)
  }
}

// Floor of the old boot: a heat shield over the silencer with the tanks on it.
// It clears the folded lower edge of the rear wings.
const bed=.476
function tail(b,p,paint){
  const back=p.tail-.034,front=1.468,wide=z=>p.sideWidth(z,bed)-.03-.022*smooth((z-back+.09)/.09)
  const floor=(x,z)=>bed+.006*Math.sin(clamp(Math.abs(x)/.6)*tau*2.5)**2*smooth((z-front)/.05)*smooth((back-z)/.05)
  b.grid(sheetAlloy,seq(60,-1,1),seq(18,front,back),(u,z)=>{const x=u*wide(z);return [x,floor(x,z),z]})
  b.grid(sheetAlloy,seq(12,1,-1),1,(u,t)=>[u*.44,bed-.03*t,front-.001])
  b.line(iron,seq(12,-1,1).map(u=>[u*.44,bed+.002,front]),.0045,6,20)
  for(const z of [1.52,1.75,1.98])for(const x of seq(6,-.56,.56))b.bolt([x,floor(x,z)+.003,z],.0045,'y',galvanised)
  // Inner skin of the rear panel, a folded sill and the lock. It follows the
  // panel forward towards the corners.
  const skin=(u,[y,d])=>[u*(p.sideWidth(p.tail,y)-.072),y,back+d-.013*smooth((Math.abs(u)-.5)/.5)]
  b.grid(paint,seq(30,1,-1),[[.478,-.045],[.507,-.02],[.56,-.004],[.64,0],[.67,.01],[.688,.018]],skin)
  b.grid(paint,seq(30,-1,1),[[.688,.018],[.698,.014],[.7,-.002],[.694,-.018],[.672,-.02]],skin)
  for(const s of sides){
    // The flank behind the wheel, up to the gutter of the lid.
    b.grid(paint,s>0?seq(12,1.474,back):seq(12,back,1.474),seq(9,.468,.85),(z,t)=>{const y=Math.min(t,p.belt(z)-.02);return [s*(p.sideWidth(z,y)-.028-.02*smooth((z-back+.09)/.09)),y,z]})
    for(const q of [1.6,1.82])b.grid(paint,[[-.03,0],[-.022,.017],[.022,.017],[.03,0]],seq(8,.48,.78),([d,h],t)=>{
      const y=Math.min(t,p.belt(q)-.022);return [s*(p.sideWidth(q+d,y)-.03-h),y,q+d]
    })
    b.line(rubber,seq(16,1.48,back).map(z=>[s*(p.boot[0]+.012),p.top(z,.64)-.024,z]),.0065,6,24)
  }
  b.box(iron,[0,.688,back-.016],[.1,.044,.03],.005);b.box(cavity,[0,.712,back-.016],[.05,.004,.014])
}

function frame(b,p){
  // Backstays from the cage through the partition, tied together over the
  // gearbox. The coil-overs push against their feet.
  for(const s of sides){
    const foot=[s*.475,wheelhouse(p,1.1)+.012,1.1]
    b.rod(tube,[s*.5,1.1,.575],[foot[0],foot[1]+.012,foot[2]],.0195,14)
    b.rod(tube,[s*.475,foot[1]+.012,1.1],[s*.43,.735,1.5],.0175,14)
    b.rod(tube,[s*.43,.735,1.5],[s*.4,bed,1.62],.0175,14)
    b.box(tube,[foot[0],foot[1],1.1],[.09,.007,.13],.002)
    for(const x of sides)for(const z of sides)b.bolt([foot[0]+x*.032,foot[1]+.006,1.1+z*.052],.0065,'y',galvanised,true)
    b.cyl(rubber,[s*.5,1.097,.579],.03,.012,'z',18)
  }
  b.rod(tube,[-.47,.897,1.1],[.47,.897,1.1],.0185,14)
  b.rod(tube,[-.43,.735,1.5],[.43,.735,1.5],.0165,14)
  b.rod(tube,[-.455,.88,1.115],[.43,.745,1.495],.0145,12)
  // Subframe rails either side of the gearbox and the mount behind it.
  for(const s of sides){
    b.grid(iron,[[-.03,-.03],[.03,-.03],[.03,.03],[-.03,.03],[-.03,-.03]],[[.5,.33],[.62,.37],[.95,.452],[1.3,.452],[1.46,.42]],([x,y],[z,h])=>[s*(.392+x),h+y,z])
    b.box(iron,[s*.235,.427,1.445],[.32,.032,.045],.006)
    b.cyl(rubber,[s*.09,.427,1.445],.026,.05,'y',16)
  }
}

function intercooler(b){
  const y=.762,z=1.3,w=.29,d=.125
  b.box(cavity,[0,y,z],[2*w,.058,2*d],.002)
  b.ribs(0,y,z,2*w,.066,2*d+.004,46,0,sheetAlloy)
  for(let i=0;i<7;i++)b.box(welded,[0,y+.034,z+(i-3)*.0385],[2*w,.006,.011],.001)
  for(let i=0;i<7;i++)b.box(welded,[0,y-.034,z+(i-3)*.0385],[2*w,.006,.011],.001)
  for(const s of sides){
    // Welded end tanks, wide at the core and drawn in towards the hose.
    b.grid(welded,20,[[0,1,1],[.02,1,1],[.055,.93,1.06],[.082,.72,1.02],[.098,.42,.7],[.102,.0,.0]],(u,[x,dz,dy])=>{
      const a=-s*tau*u,c=Math.cos(a),q=Math.sin(a)
      return [s*(w+x),y+.037*dy*Math.sign(q)*Math.abs(q)**.45,z+d*dz*Math.sign(c)*Math.abs(c)**.45]
    })
    b.cyl(welded,[s*.367,y+.014,1.215],.0275,.05,[s*.0,0,0],18)
    b.ring(bright,[s*.367,y+.02,1.205],.0325,.0035,'z',22)
    for(const k of sides){b.box(iron,[s*(w-.03),y-.05,z+k*.1],[.03,.05,.018],.003);b.bolt([s*(w-.03),y-.03,z+k*.112],.006,'z',galvanised,true)}
  }
  // Four jets spray water on the core before a timed run.
  b.pipe(blue,[[.3,.7,1.47],[.25,.82,1.44],[.1,.826,1.4],[-.24,.826,1.4]],.0048,24,8)
  for(const x of [-.23,-.08,.07,.2])b.cyl(brass,[x,.818,1.396],.0058,.012,'y',6)
}

function tanks(b){
  // Oil reservoir of the dry sump, tall enough to keep the pump covered.
  const [x,z]=[-.42,1.735]
  b.cyl(welded,[x,.585,z],.082,.29,'y',34)
  b.cyl(welded,[x,.742,z],.06,.03,'y',30,.079);b.cyl(red,[x,.768,z],.034,.024,'y',20)
  for(const y of [.5,.66]){b.cyl(graphite,[x,y,z],.0835,.016,'y',34);b.box(bright,[x+.082,y,z+.02],[.012,.014,.03],.002)}
  b.ring(spunRim,[x,.441,z],.082,.004,'y',30)
  for(const [y,r] of [[.49,.0125],[.7,.0125]]){
    b.cyl(blue,[x+.092,y,z-.03],.016,.026,'x',6);b.cyl(red,[x+.112,y,z-.03],.0145,.016,'x',6)
  }
  b.pipe(braid,[[x+.12,.49,z-.03],[-.2,.475,1.66],[-.16,.47,1.55],[-.205,.5,1.44],[-.235,.47,1.2],[-.215,.42,1.0],[-.14,.4,.88]],.0125,44,10)
  b.pipe(braid,[[x+.12,.7,z-.03],[-.2,.69,1.7],[.05,.6,1.72],[.19,.545,1.74]],.0125,30,10)
  b.pipe(rubber,[[x-.03,.752,z],[x-.052,.785,z+.012],[x-.082,.765,z+.055],[x-.075,.69,z+.115],[x-.03,.625,z+.15]],.0085,24,8)
  b.cyl(milk,[x-.015,.54,z+.16],.042,.15,'y',24);b.cyl(enamel,[x-.015,.62,z+.16],.024,.014,'y',18);b.ring(graphite,[x-.015,.55,z+.16],.0425,.003,'y',24)
  // Oil cooler with its own fan, blowing out through the slots in the skirt.
  const c=[.38,.54,1.76]
  b.box(cavity,[c[0],c[1],c[2]],[.29,.17,.036],.003)
  b.ribs(c[0],c[1],c[2],.29,.168,.042,13,1,sheetAlloy);b.ribs(c[0],c[1],c[2],.286,.17,.04,40,0,graphite)
  for(const s of sides)b.box(welded,[c[0]+s*.151,c[1],c[2]],[.018,.182,.05],.006)
  b.cyl(enamel,[c[0],c[1],c[2]+.036],.079,.024,'z',30);b.cyl(cavity,[c[0],c[1],c[2]+.0485],.071,.002,'z',30)
  for(let i=0;i<7;i++){const a=i*tau/7;b.box(graphite,[c[0]+.042*Math.cos(a),c[1]+.042*Math.sin(a),c[2]+.05],[.056,.017,.003],0,[.3*Math.sin(a),.3*Math.cos(a),a])}
  b.cyl(enamel,[c[0],c[1],c[2]+.053],.021,.012,'z',18)
  b.cyl(red,[.21,.545,1.74],.0145,.02,'x',6);b.cyl(blue,[.21,.61,1.75],.0145,.02,'x',6)
  b.pipe(braid,[[.2,.61,1.75],[.14,.62,1.7],[.17,.58,1.52],[.235,.5,1.42],[.23,.44,1.15],[.18,.4,.98]],.0125,36,10)
  for(const s of sides)b.box(iron,[c[0]+s*.1,.445,c[2]],[.03,.024,.05],.003)
  // Fire bottle across the car, with its pipe to the engine.
  b.cyl(red,[-.04,.492,1.925],.043,.3,'x',26);b.blob(red,[-.19,.492,1.925],[.03,.043,.043]);b.blob(red,[.11,.492,1.925],[.03,.043,.043])
  b.cyl(brass,[.146,.492,1.925],.012,.034,'x',14);b.box(iron,[.17,.492,1.925],[.026,.034,.03],.004)
  for(const q of [-.13,.05]){b.cyl(bright,[q,.492,1.925],.0445,.014,'x',26);b.box(iron,[q,.445,1.925],[.02,.022,.09],.002)}
  b.pipe(welded,[[.176,.505,1.925],[.21,.52,1.89],[.2,.5,1.62],[.31,.73,1.48],[.35,.83,1.13],[.26,.874,1.086],[-.22,.874,1.086]],.004,44,7)
  for(const q of [.1,-.22]){b.cyl(brass,[q,.862,1.086],.0065,.026,'y',8);b.cyl(graphite,[q+.05,.868,1.092],.02,.012,'x',14)}
}

function auxiliaries(b,p){
  // Two fuel pumps and a swirl pot on the shelf ahead of the right wheel.
  for(const [x,y] of [[.47,.432],[.47,.505]]){
    b.cyl(spunRim,[x,y,.63],.027,.15,'z',22)
    for(const z of [.585,.675])b.cyl(rubber,[x,y,z],.031,.014,'z',22)
    b.cyl(brass,[x,y,.713],.0085,.022,'z',8);b.cyl(brass,[x,y,.547],.0085,.022,'z',8)
  }
  b.cyl(welded,[.6,.49,.63],.052,.2,'y',28);b.cyl(welded,[.6,.594,.63],.032,.02,'y',22)
  b.cyl(red,[.6,.61,.63],.018,.016,'y',14)
  b.pipe(braid,[[.47,.505,.725],[.43,.56,.74],[.345,.6,.72],[.27,.62,.625],[.215,.68,.585]],.0065,26,8)
  b.pipe(braid,[[.47,.432,.725],[.5,.41,.745],[.57,.43,.72],[.6,.44,.69]],.0065,16,8)
  b.pipe(braid,[[.6,.58,.68],[.54,.64,.72],[.42,.62,.8],[.3,.52,1.0],[.2,.4,1.0]],.0055,26,8)
  // Engine computer and relays against the partition, out of the heat.
  const wall=partition(p),at=(u,t,d)=>{const [x,y,z]=wall(u,t);return [x,y,z+d]}
  aroundWindow((us,ts)=>b.grid(sheetAlloy,us,ts,(u,t)=>at(u,t,.011+.0012*Math.sin(u*31+t*17)*Math.sin(t*23))),[-.97,.97],[.05,.985])
  windowSeal(b,rubber,at,.013)
  const e=at(.55,.62,.035)
  b.box(sheetAlloy,e,[.19,.13,.034],.005);b.ribs(e[0],e[1],e[2]+.019,.18,.12,.008,9,0,sheetAlloy)
  b.box(enamel,[e[0]-.02,e[1]-.078,e[2]],[.1,.024,.026],.004)
  for(let i=0;i<3;i++)b.box(i?milk:red,at(.27+.045*i,.6,.03),[.022,.03,.026],.003)
  b.pipe(lead,[[e[0]-.02,e[1]-.09,e[2]],[.36,.73,.56],[.36,.68,.62],[.3,.655,.66],[.17,.71,.62]],.0095,28,8)
  b.pipe(lead,[[e[0]+.02,e[1]-.09,e[2]],[.42,.72,.58],[.425,.7,.8],[.42,.66,1.0],[.39,.62,1.05]],.0085,28,8)
  // Coil and its amplifier, on the cold side.
  b.cyl(enamel,[.31,.655,1.13],.029,.1,'y',22);b.cyl(gold,[.31,.71,1.13],.028,.016,'y',22);b.cyl(graphite,[.31,.725,1.13],.012,.02,'y',14)
  b.pipe(rubber,[[.31,.73,1.13],[.27,.72,1.15],[.196,.7,1.16]],.0056,10,7)
  b.box(iron,[.345,.655,1.13],[.05,.04,.05],.004)
}

export function maxiBay(b,p,paint){
  tanks(b)
  b.form(g=>g.translate(0,bed-.434,0))
  liners(b,p,paint)
  tail(b,p,paint)
  frame(b,p)
  intercooler(b)
  auxiliaries(b,p)
  airbox(b)
}

// Tubes and hinges that carry the louvred half of the rear lid.
export function louvreFrame(lid,p,paint,warp){
  const b=foundry('Louvred lid frame'),at=(u,t,d=-.05)=>p.windscreen(1,u,t,d)
  for(const s of sides){
    b.line(paint,seq(10,.02,.955).map(t=>at(s*.855,t)),.0135,10,24)
    b.box(iron,at(s*.62,.965,-.034),[.07,.02,.04],.004)
    b.cyl(galvanised,[s*.38,p.lidHinge[0]-.026,p.lidHinge[1]+.012],.0085,.085,'x',12)
  }
  for(const t of [.05,.945])b.line(paint,seq(16,-.86,.86).map(u=>at(u,t)),.0125,10,26)
  const frame=b.finish(.8,-1)
  warp(frame)
  lid.add(frame)
  return frame
}

// Air leaves the radiator upwards. A sheet box leads it to the vents in the
// bonnet and keeps it out of the cabin.
export function maxiNose(b,p){
  const half=.325,path=[[-1.735,.384],[-1.66,.392],[-1.56,.47],[-1.47,.6],[-1.4,.72],[-1.372,.8]]
  const lid=(x,z)=>p.top(z,x)-.034
  const point=(u,[z,y])=>[u*half,Math.min(y,lid(u*half,z)),z]
  b.grid(sheetAlloy,seq(14,-1,1),path,point)
  b.line(rubber,seq(14,-1,1).map(u=>point(u,path.at(-1))),.006,6,20)
  for(const s of sides){
    const roof=z=>Math.min(lid(half,z),mix(.755,lid(half,-1.6),clamp((z+1.735)/.09)))
    const lower=z=>{let i=1;while(i<path.length-1&&path[i][0]<z)i++;const [a,c]=[path[i-1],path[i]];return mix(a[1],c[1],clamp((z-a[0])/(c[0]-a[0])))}
    b.grid(sheetAlloy,s>0?seq(16,-1.735,-1.372):seq(16,-1.372,-1.735),4,(z,t)=>[s*half,mix(Math.min(lower(z),roof(z)),roof(z),t),z])
    b.line(rubber,seq(16,-1.735,-1.372).map(z=>[s*half,roof(z),z]),.006,6,24)
    for(const z of [-1.7,-1.6,-1.5])b.bolt([s*(half+.003),mix(lower(z),roof(z),.5),z],.005,'x',galvanised,true)
    // The water goes to the back in two aluminium pipes.
    b.pipe(rubber,[[s*.2-.03,s<0?.74:.42,-1.735],[s*.29,s<0?.7:.4,-1.72],[s*.352,s<0?.55:.37,-1.66],[s*.352,.34,-1.55]],.0185,18,12)
    b.pipe(welded,[[s*.352,.36,-1.57],[s*.35,.31,-1.45],[s*.33,.29,-1.2],[s*.31,.285,-.94]],.0175,20,12)
  }
  for(const s of sides){
    // Twin electric fans behind the core.
    const f=[-.044+s*.135,.565,-1.712]
    b.ring(enamel,f,.122,.007,'z',30);b.cyl(enamel,[f[0],f[1],f[2]+.012],.034,.03,'z',20)
    for(let i=0;i<6;i++){const a=i*tau/6;b.box(graphite,[f[0]+.073*Math.cos(a),f[1]+.073*Math.sin(a),f[2]],[.088,.03,.004],.001,[.35*Math.sin(a),.35*Math.cos(a),a])}
    for(let i=0;i<3;i++){const a=i*tau/3+.5;b.rod(iron,[f[0]+.03*Math.cos(a),f[1]+.03*Math.sin(a),f[2]+.022],[f[0]+.12*Math.cos(a),f[1]+.12*Math.sin(a),f[2]+.008],.0035,6)}
  }
  // Brace between the two front towers, tied back to the scuttle.
  const y=.868
  b.rod(tube,[-.44,y,-1.12],[.44,y,-1.12],.0165,14)
  for(const s of sides)b.rod(tube,[s*.43,y,-1.12],[s*.1,.868,-.94],.0145,12)
}

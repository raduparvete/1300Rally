import {CatmullRomCurve3,Vector3} from 'three'
import {seq,pi,mix,smooth,clamp,outline,inset} from '../dacia1300/extSurface.js'
import {gateFinish} from '../raid/paint.js'
import {face,plate,transfer} from './hardware.js'
import {placed} from './papucNose.js'

const gateWide=.6255,gateLow=.7285,gateHigh=1.066
// Four fields share one upright lens: red, clear, amber and red.
const lamp={inner:.651,low:.7215,high:1.0585}

// The body corner behind the lamp, from the flat post round to the flank.
// Positive d stands proud of the skin.
function corner(p,q,y,d=0){
  const flat=.43,end=p.tail,W=p.sideWidth(end,y)
  const spot=q=>{
    if(q<=flat)return [mix(lamp.inner,W,q/flat),end]
    const z=end-.052*((q-flat)/(1-flat))**1.7
    return [p.sideWidth(z,y),z]
  }
  const [x,z]=spot(q)
  if(!d)return [x,y,z]
  const [a,b]=spot(q-.03),[c,e]=spot(q+.03),l=Math.hypot(c-a,e-b)
  return [x-(e-b)/l*d,y,z+(c-a)/l*d]
}

function lamps(b,m,p,s){
  const round=v=>{
    const top=Math.max(0,1-(1-v)/.045),low=Math.max(0,1-v/.075)
    return .11*(1-Math.sqrt(1-top*top))+.2*(1-Math.sqrt(1-low*low))
  }
  const at=(u,v,d,grow=0)=>{
    const e=round(clamp(v)),q=mix(e-grow,1-e+grow,s>0?u:1-u),[x,y,z]=corner(p,q,mix(lamp.low,lamp.high,v),d)
    return [s*x,y,z]
  }
  b.grid(m.rubber,14,[-.012,0,.012,.03,.06,.2,.5,.8,.94,.975,.993,1,1.01],(u,v)=>at(u,v,.0012,.035))
  let high=1
  for(const [lens,h] of [[m.brake,.25],[m.reverse,.25],[m.indicator,.19],[m.tail,.31]]){
    const low=high-h+.0025,top=high,edge=v=>Math.min(v-low,top-v)/.02
    const rows=[0,.02,.05,.1,.2,.35,.5,.65,.8,.9,.95,.98,1].map(k=>mix(low,top,k))
    b.grid(lens,18,rows,(u,v)=>at(u,v,.0035+.0035*smooth(clamp(edge(v)))*smooth(clamp(Math.min(u,1-u)/.04))),
      (u,v)=>[u,(v-low)/(top-low)])
    b.grid(lens,18,[low,low+.0001],(u,v)=>at(u,v,v===low?.0012:.0035))
    high-=h
  }
  for(const [u,v] of [[.42,.955],[.12,.475],[.66,.44],[.4,.045]])b.cyl(m.trim,at(s>0?u:1-u,v,.0078),.0032,.0024,'z',9)
  b.line(m.seals,outline((u,v,d)=>at(u,v,d,.035),.1,.05,.0005,5,14),.0016,5,90,true)
}

// Rounded posts either side of the drop gate and the plate panel below.
function posts(b,m,p){
  const end=p.tail,top=p.belt(end)
  const rows=[.596,.62,.66,.7,.76,.82,.88,p.crease(end),.96,1,1.04,1.06,1.072,top]
  for(const s of [-1,1]){
    const columns=s>0?[0,.25,.6,1]:[1,.6,.25,0]
    b.grid(m.ivory,columns,rows,(u,y)=>[s*mix(gateWide+.006,p.sideWidth(end,y),u),y,end])
    b.grid(m.ivory,s>0?[1,0]:[0,1],rows,(u,y)=>[s*(gateWide+.006),y,end-.11*u])
    b.grid(m.ivory,s>0?[0,1]:[1,0],[0,1],(u,v)=>[s*mix(gateWide+.006,p.sideWidth(end,top),u),top,end-.11*v])
    b.grid(m.arch,s>0?[1,0]:[0,1],rows,(u,y)=>[s*mix(gateWide+.006,.7,u),y,end-.11])
  }
  const panel=seq(24,-gateWide-.008,gateWide+.008)
  b.grid(m.ivory,panel,[.598,.601,.604,.66,.715,.721,.7245],(x,y)=>[x,y,end-(y<.6?.012:y>.722?.012:0)])
  b.grid(m.ivory,panel,[0,1],(x,v)=>[x,.7245,end-.012-.05*v])
  b.grid(m.arch,panel,[0,1],(x,v)=>[x,mix(.56,.598,v),end-.012-.05*(1-v)])
}

function gate(g,m,p,e){
  const end=p.tail
  const near=(a,sign)=>[-.016,-.01,-.004,.002,.009,.02].map(k=>a+sign*k)
  const xs=[0,.13,.27,.38,.44,...near(.505,1),.56,.6,.6185,.6235,gateWide]
  const columns=[...xs.slice(1).reverse().map(x=>-x),...xs].map(x=>.5+.5*x/gateWide)
  const rows=[gateLow,gateLow+.002,gateLow+.009,.75,.77,...near(.7965,1),.84,.888,.94,...near(.9795,1),1.01,1.03,gateHigh-.012,gateHigh-.003,gateHigh]
    .sort((a,b)=>a-b).map(y=>(y-gateLow)/(gateHigh-gateLow))
  // One wide field with rounded corners, pressed into the outer skin.
  g.grid(m.battleGate||(e.raid?gateFinish(e):m.ivory),columns,rows,(u,v)=>{
    const x=(2*u-1)*gateWide,y=mix(gateLow,gateHigh,v),r=.032
    const a=Math.max(0,Math.abs(x)-.505+r),c=Math.max(0,Math.abs(y-.888)-.0915+r)
    const away=Math.hypot(a,c)-r+Math.min(0,Math.max(Math.abs(x)-.505+r,Math.abs(y-.888)-.0915+r))
    const rolled=Math.max(1-smooth(clamp(Math.min(v,1-v)*42)),1-smooth(clamp(Math.min(u,1-u)*150)))
    return [x,y,end+.001-.0065*(1-smooth(clamp((away+.007)/.014)))-.007*rolled]
  })
  g.box(m.arch,[0,.897,end-.031],[1.244,.332,.037],.008)
  g.box(m.arch,[0,gateHigh-.013,end-.018],[1.25,.026,.046],.009)
  for(let j=-7;j<=7;j++)g.box(m.arch,[j*.081,.888,end-.052],[.049,.243,.012],.006)
  for(const s of [-1,1]){
    // Painted levers in the top corners, hooked behind the posts.
    g.box(m.ivory,[s*.553,1.041,end+.011],[.142,.021,.02],.008)
    g.box(m.ivory,[s*.606,1.033,end+.0125],[.062,.019,.027],.007)
    g.cyl(m.steel,[s*.487,1.041,end+.021],.0075,.006,'z',10)
    g.cyl(m.steel,[s*.42,.7255,end-.004],.0072,.07,'x',10)
  }
  if(m.battleGate||e.raid)return
  const title=e.id==='asistenta'?'ASISTENȚĂ':e.id==='bucegi'?'BUCEGI':'D  A  C  I  A'
  const road=e.roadTrim
  g.grid(transfer(title,road?6.9:5.35,road?'#d6d8d4':e.accent,'900'),6,4,
    face(0,.888,end-.0035,road?.55:.642,road?.08:.12))
  if(road)g.grid(transfer('1.6i',2.5,'#d6d8d4'),3,3,face(.47,.7665,end+.003,.09,.036))
}

function plateLamps(b,m,p){
  const end=p.tail
  plate(b,m,1,.6485,end+.007,0,.497)
  for(const s of [-1,1]){
    b.box(m.rubber,[s*.337,.665,end+.004],[.086,.088,.014],.006)
    b.box(m.slats,[s*.337,.665,end+.031],[.069,.073,.052],.011)
    b.box(m.clear,[s*.3015,.6625,end+.034],[.004,.049,.034],.0015)
    b.cyl(m.trim,[s*.3445,.668,end+.0575],.0045,.0025,'z',8)
    b.box(m.rubber,[s*.5615,.657,end+.005],[.077,.079,.016],.007)
    b.box(m.reflex,[s*.5615,.657,end+.012],[.061,.063,.014],.004)
    // Eyes for the lashing ropes.
    b.line(m.ivory,[[s*.489,.688,end-.002],[s*.489,.688,end+.018],[s*.489,.664,end+.024],[s*.489,.642,end+.017],[s*.489,.64,end-.002]],.0065,8,18)
  }
}

// Tall mouldings wrap both corners from the wheel arch to the plate. A
// lower beam joins them and leaves a gap under the panel.
const plan=[[0,2.489],[.2,2.4875],[.4,2.484],[.6,2.477],[.69,2.464],[.752,2.433],[.79,2.375],[.808,2.28],[.8135,2.1],[.8125,1.85],[.808,1.57]]
function bumper(aft,m,p){
  const f=placed(aft,p)
  const half=new CatmullRomCurve3([[-.2,2.4875],...plan].map(([x,z])=>new Vector3(x,0,z)))
  const start=1/plan.length
  const along=t=>Math.min(1,start+t*(1-start))
  const at=t=>half.getPoint(along(t))
  const spot=x=>{
    let a=0,d=.75
    for(let i=0;i<26;i++){const t=(a+d)/2;if(at(t).x<x)a=t;else d=t}
    return (a+d)/2
  }
  const joint=spot(.606)
  const end=y=>y>.64?1.57+1.75*(y-.64):1.57+.24*clamp((.64-y)/.213)**.75
  const point=(t,y,d)=>{
    const a=at(t),n=half.getTangent(along(t))
    const z=a.z<1.95?mix(1.95,end(y),(1.95-a.z)/.38):a.z
    return [a.x-n.z*d,y,z+n.x*d]
  }
  // Height of the upper edge: over the corner, then down to the beam.
  const crest=t=>{
    const {x,z}=at(t)
    if(z<2.4)return .688+.027*smooth((z-2.05)/.33)
    return mix(.598,.715,smooth((x-.612)/.125))
  }
  const lip=[[-.002,-.085],[.003,-.028],[.001,-.006],[-.006,.0045],[-.017,.0085],[-.034,.009],[-.041,.0045],[-.045,-.0015]]
  const wall=[[0,-.0015],[.05,.0035],[.15,.0095],[.32,.0128],[.52,.0118],[.72,.007],[.86,-.001],[.94,-.0115],[.985,-.028],[1,-.052],[1,-.09]]
  const outer=seq(44,joint,1)
  for(const s of [-1,1]){
    const flip=([x,y,z])=>[s*x,y,z],columns=s>0?outer:outer.slice().reverse()
    f.grid(m.slats,columns,lip.slice().reverse(),(t,[h,d])=>flip(point(t,crest(t)+h,d)))
    f.grid(m.ivory,columns,wall.slice().reverse(),(t,[k,d])=>flip(point(t,mix(crest(t)-.045,.427,k),d)))
    for(const t of [joint,1]){
      const rim=t=>[...lip.map(([h,d])=>[crest(t)+h,d]),...wall.map(([k,d])=>[mix(crest(t)-.045,.427,k),d])]
      f.grid(m.slats,(s>0)===(t===1)?[1,0]:[0,1],rim(t).reverse(),(u,[y,d])=>flip(point(t,y,mix(d,-.055,u))))
    }
    f.line(m.seals,wall.slice(0,-1).map(([k,d])=>flip(point(joint-.002,mix(crest(joint)-.045,.427,k),d+.0008))),.0026,5,16)
    f.cyl(m.slats,flip(point(.93,.556,.0118)),.0135,.005,'x',16)
  }
  const beam=seq(34,-.612,.612)
  const across=(x,[y,d])=>{const [a,h,z]=point(spot(Math.abs(x)),y,d);return [Math.sign(x)*Math.abs(a),h,z]}
  f.grid(m.slats,beam,[[.545,.0085],[.5605,.0045],[.5695,-.006],[.573,-.021],[.573,-.07],[.566,-.078]],across)
  f.grid(m.ivory,beam,[[.44,-.075],[.44,-.03],[.4445,-.011],[.456,.001],[.478,.0085],[.51,.0115],[.545,.0085]],across)
  for(const x of [.19,.47])for(const s of [-1,1])f.cyl(m.trim,across(s*x,[.519,.013]),.0072,.004,'z',10)
}

export function tail(b,m,p,boot,aft,e){
  posts(b,m,p)
  for(const s of [-1,1])lamps(b,m,p,s)
  plateLamps(b,m,p)
  gate(boot,m,p,e)
  if(!p.wild)bumper(aft,m,p)
}

import * as T from 'three'
import {foundry,alloy,iron,bright,rubber,galvanised,casting,graphite,baked,enamel,brass,red,cavity} from '../dacia1300/machining.js'
import {batch,texture,seq,smooth,mix,clamp,tau} from '../dacia1300/extSurface.js'
import {topAt} from './shape.js'
import {lines} from './lines.js'

// Under the bonnet of the 1.6 with eight valves. The engine sits across the car
// with the gearbox on the left. Places and heights were measured off a real bay
// and the workshop manual's plan view of it. Car coordinates throughout.
const {abs,cos,sin,sqrt,max,min,atan2}=Math
const sides=[-1,1]
const matt=alloy(0x1b1c1e,.6,.02),felt=alloy(0x202021,.95,.01),cream=alloy(0xd9d4bd,.36,.02),milk=alloy(0xc9c7b4,.33,.02)
const coolant=alloy(0x9fa873,.3,.03),alu=alloy(0xb9b9b3,.44,.8),pressed=alloy(0xa7a69f,.5,.74),lead=alloy(0x1a1b1d,.55,.03)
const grey=alloy(0xb4b8ba,.42,.03),white=alloy(0xe6e5de,.4,.02),yellow=alloy(0xe0b21d,.4,.03),block=alloy(0x55534f,.62,.5)
const curve=rows=>v=>{
  let i=0
  while(i<rows.length-2&&v>rows[i+1][0])i++
  const [a,p]=rows[i],[b,q]=rows[i+1]
  return mix(p,q,clamp((v-a)/(b-a)))
}
const ordered=list=>[...list].map(([x,,z])=>[abs(x),z]).sort((a,b)=>a[0]-b[0])

// ---- Sheet metal ----------------------------------------------------------
const gutter=curve([[-1.86,.778],[-1.78,.79],[-1.7,.809],[-1.62,.832],[-1.54,.857],[-1.46,.874],[-1.38,.894],[-1.3,.909],[-1.2,.925]])
// Painted steel in front of the black liner that the wheel sees.
const arch=z=>.308+sqrt(max(0,.432*.432-(z+1.315)**2))
const tower={x:.59,z:-1.298}
function shell(b,paint){
  // Everything stays below the skin, also where the lamps cut into the corners.
  const under=([x,y,z],gap=.014)=>[x,min(y,topAt(abs(x),z)-gap),z]
  const l=lines(),wing=curve(l.bonnetSide.map(p=>[p[2],p[0]]).sort((a,c)=>a[0]-c[0]))
  for(const s of sides){
    // From the gutter beside the wing down over the wheelhouse to the rail.
    b.grid(paint,seq(11),seq(34,-1.835,-1.19),(u,z)=>{
      const g=gutter(z),e=wing(z)-.009,w=max(arch(z)+.004,mix(.5,.6,smooth((-z-1.62)/.12))),i=u*11,o=.022*smooth((.095-abs(z-tower.z))/.05)
      const at=[[e,topAt(e,z)-.016],[e-.004,g+.012],[.663,g],[.632+o,g-.002],[.622+o*1.35,g-.03],[.61+o,mix(w,g,.4)],[.575,w+.012],[.505,w+.003],[.452,w],[.438,w-.012],[.436,w-.1],[.428,.47],[.405,.42]]
      const a=at[Math.floor(min(i,10.999))],c=at[min(11,Math.floor(min(i,10.999))+1)],t=i-Math.floor(min(i,10.999))
      return under([s*mix(a[0],c[0],t),mix(a[1],c[1],t),z])
    })
    // Turret over the strut, its rubber mounting and the nut in the dish.
    const rows=[[.152,.7],[.13,.775],[.112,.84],[.104,.868],[.096,.879],[.08,.8825],[.064,.8825],[.058,.876]]
    b.grid(paint,34,rows,(u,[r,y])=>[s*tower.x+r*cos(tau*u),y,tower.z+r*sin(tau*u)])
    b.sleeve(rubber,s*tower.x,tower.z,.872,.888,.056,30);b.ring(rubber,[s*tower.x,.888,tower.z],.046,.007,'y',30)
    b.cyl(iron,[s*tower.x,.892,tower.z],.032,.008,'y',26);b.bolt([s*tower.x,.901,tower.z],.013,'y',bright,true)
    b.cyl(iron,[s*tower.x,.912,tower.z],.0055,.014,'y',10)
    // Spot welds and grommets along the flange, a loom clipped to it.
    for(let i=0;i<8;i++)b.cyl(paint,[s*.647,gutter(-1.76+i*.066)+.0005,-1.76+i*.066],.0035,.002,'y',8)
    for(const z of [-1.7,-1.56])b.cyl(rubber,[s*.648,gutter(z)+.001,z],.009,.003,'y',14)
    b.pipe(lead,seq(12,-1.8,-1.4).map((z,i)=>[s*(.612-.004*sin(i*1.9)),gutter(z)-.034+.003*cos(i*2.3),z]),.0065,40,7)
    for(const z of [-1.72,-1.58,-1.45])b.box(graphite,[s*.612,gutter(z)-.034,z],[.017,.018,.012],.003)
  }
  // Panel over the lamps and the radiator, folded down along both edges.
  const front=curve(ordered([...l.grilleTop,...l.lampTop.slice(1)])),back=x=>-1.812+.03*smooth((abs(x)-.4)/.2)
  const across=seq(46,-.612,.612)
  const slam=x=>{
    const f=front(abs(x)),r=back(x),y=.789-.012*(abs(x)/.6)**2
    return [[f+.0195,y-.055],[f+.0185,y-.02],[f+.0195,y-.009],[f+.025,y-.003],[mix(f,r,.52),y+.004],[r-.012,y+.006],[r-.003,y+.003],[r,y-.004],[r+.001,y-.04]]
  }
  b.grid(paint,across,seq(8),(x,v)=>{const p=slam(x)[Math.round(v*8)];return under([x,p[1],p[0]],.011)})
  const flat=(x,z)=>{const p=slam(x),t=clamp((z-p[3][0])/(p[5][0]-p[3][0]));return mix(p[3][1],p[5][1],t)}
  b.pipe(rubber,seq(24,-.56,.56).map(x=>[x,flat(x,back(x)-.022)+.004,back(x)-.022]),.0055,60,7)
  // Lock in the middle with its cable, and the stops at both ends.
  b.box(galvanised,[0,flat(0,-1.885)+.004,-1.885],[.092,.006,.066],.002)
  b.box(iron,[0,flat(0,-1.885)+.011,-1.885],[.05,.012,.046],.003);b.box(cavity,[0,flat(0,-1.885)+.0175,-1.885],[.012,.002,.034])
  b.pipe(bright,[[-.014,.8,-1.9],[.006,.8035,-1.892],[.018,.8,-1.876]],.0032,12,6)
  for(const s of sides)for(const z of [-1.905,-1.865])b.bolt([s*.037,flat(0,z)+.0075,z],.0062,'y',galvanised,true)
  b.pipe(lead,[[-.03,.802,-1.88],[-.12,.8,-1.846],[-.3,.798,-1.836],[-.5,.79,-1.805],[-.585,.8,-1.74],[-.6,.83,-1.6]],.0032,40,6)
  for(const s of sides){
    b.cyl(iron,[s*.455,flat(.455,-1.835)+.004,-1.835],.015,.008,'y',18);b.cyl(rubber,[s*.455,flat(.455,-1.835)+.014,-1.835],.0125,.014,'y',18,.0145)
    for(const [x,z] of [[.2,-1.86],[.33,-1.848],[.53,-1.812]])b.bolt([s*x,flat(x,z)+.0025,z],.0055,'y',galvanised,true)
  }
  // Bulkhead with its sound mat, and the edge of the scuttle over it.
  b.grid(paint,seq(20,-.66,.66),[[.35,-1.06],[.45,-1.1],[.6,-1.15],[.75,-1.172],[.955,-1.172]],(x,[y,z])=>[x,y,z])
  // Steel sheet over the steering rack closes the view down to the road.
  b.grid(matt,seq(28,-.425,.425),seq(9,-1.445,-1.09),(x,z)=>[x,.425+.006*cos(x*46)*smooth((.4-abs(x))/.05)+.05*smooth((z+1.2)/.09),z])
  b.grid(felt,seq(56,-.455,.455),seq(18,.47,.925),(x,y)=>{
    const quilt=.004*sin(x*62)*sin(y*62),edge=min(1,min(.455-abs(x),y-.47,.925-y)/.02)
    return [x,y,-1.174-(.016+quilt)*sqrt(max(0,edge))]
  })
  const lip=x=>-1.224-.036*smooth(abs(x)/.62)
  b.grid(matt,seq(40,-.7,.7),[[.918,.006],[.948,-.001],[.9605,.004],[.965,.014],[.9655,.04],[.984,.085],[.99,.13]],(x,[y,d])=>[x,min(y,topAt(abs(x),lip(x)+d)-.026),lip(x)+d])
  b.pipe(rubber,seq(30,-.66,.66).map(x=>[x,min(.966,topAt(abs(x),lip(x)+.009)-.024),lip(x)+.009]),.0075,60,8)
  for(let i=0;i<40;i++){const x=(i-19.5)*.032;if(abs(x)>.09)b.box(cavity,[x,.9672,lip(x)+.03],[.02,.003,.017])}
}

function cooling(b){
  // Radiator top tank and the cowl that carries the electric fan.
  b.box(matt,[-.02,.735,-1.846],[.6,.05,.046],.016);b.ribs(-.02,.735,-1.846,.56,.054,.05,19,0,matt)
  b.box(cavity,[-.02,.565,-1.846],[.58,.3,.03]);b.ribs(-.02,.565,-1.833,.56,.29,.008,60,0,graphite)
  b.grid(matt,44,[[.215,-1.826],[.176,-1.819],[.168,-1.79],[.162,-1.785],[.156,-1.79],[.155,-1.822]],(u,[r,z])=>{
    const c=cos(tau*u),e=sin(tau*u),k=r>.2?1/max(abs(c)/1.3,abs(e)/.72)/r*.215:1
    return [.05+r*k*c,.565+r*(r>.2?min(k,.72*1.4):1)*e,z]
  })
  for(let i=0;i<5;i++){const a=tau*i/5+.3;b.rod(matt,[.05,.565,-1.783],[.05+.16*cos(a),.565+.16*sin(a),-1.789],.006,6)}
  b.cyl(matt,[.05,.565,-1.776],.047,.03,'z',26)
}

// ---- Bottles, brakes and battery -----------------------------------------
function fluids(b){
  // Servo on the bulkhead, master cylinder and its bottle.
  b.cyl(enamel,[-.262,.79,-1.212],.107,.05,'z',34,.1);b.ring(iron,[-.262,.79,-1.226],.105,.005,'z',34);b.cyl(enamel,[-.262,.79,-1.246],.07,.03,'z',28,.095)
  b.cyl(casting,[-.255,.775,-1.32],.023,.13,'z',18);b.cyl(iron,[-.255,.775,-1.39],.017,.02,'z',14)
  b.box(cream,[-.243,.818,-1.31],[.09,.034,.118],.012);b.box(milk,[-.243,.797,-1.31],[.082,.016,.108],.006)
  b.sleeve(cream,-.243,-1.297,.833,.841,.026,24);b.cyl(enamel,[-.243,.847,-1.297],.0285,.015,'y',26);b.ring(yellow,[-.243,.8545,-1.297],.019,.0022,'y',24)
  for(let i=0;i<14;i++){const a=tau*i/14;b.box(enamel,[-.243+.0285*cos(a),.847,-1.297+.0285*sin(a)],[.004,.014,.004])}
  b.pipe(lead,[[-.243,.858,-1.297],[-.235,.87,-1.285],[-.19,.862,-1.262],[-.16,.83,-1.235]],.004,18,6)
  for(const [i,z] of [-1.34,-1.365].entries())b.pipe(galvanised,[[-.23,.775,z],[-.2,.76,z],[-.175,.7-.02*i,-1.31],[-.17+.02*i,.6,-1.215],[-.1,.52,-1.17]],.003,24,6)
  // Blow-moulded coolant bottle in the corner beside the turret.
  const bottle=[[.002,.853],[.34,.852],[.42,.857],[.7,.853],[.88,.842],[.975,.82],[1,.796],[1.045,.794],[1.045,.7885],[1,.7865],[.99,.765],[.95,.735],[.82,.708],[.45,.695],[.002,.694]]
  b.grid(milk,44,bottle,(u,[k,y])=>{
    const c=cos(tau*u),e=sin(tau*u),q=(abs(c)**2.7+abs(e)**2.7)**(-1/2.7)
    return [-.378+.078*k*q*c,y,-1.336+.074*k*q*e+.006*k*c]
  })
  b.cyl(coolant,[-.378,.74,-1.336],.066,.062,'y',30,.056)
  b.sleeve(milk,-.352,-1.33,.85,.864,.0225,24);b.cyl(enamel,[-.352,.873,-1.33],.0275,.021,'y',28);b.cyl(enamel,[-.352,.885,-1.33],.017,.006,'y',22)
  for(let i=0;i<12;i++){const a=tau*i/12;b.box(enamel,[-.352+.0275*cos(a),.873,-1.33+.0275*sin(a)],[.0045,.019,.0045])}
  b.pipe(rubber,[[-.345,.779,-1.35],[-.318,.782,-1.362],[-.27,.782,-1.385],[-.2,.775,-1.44],[-.1,.715,-1.505]],.0125,30,10);b.ring(bright,[-.292,.782,-1.373],.0135,.0022,[0,1.16,0],16)
  b.pipe(rubber,[[-.372,.7,-1.335],[-.36,.66,-1.36],[-.25,.6,-1.42],[-.12,.56,-1.49]],.0125,24,10)
  // Power steering bottle behind the lock panel.
  b.cyl(cream,[-.06,.762,-1.748],.04,.062,'y',30,.034);b.ring(cream,[-.06,.77,-1.748],.0405,.003,'y',30)
  b.cyl(white,[-.06,.8,-1.748],.0445,.016,'y',34);b.cyl(white,[-.06,.81,-1.748],.026,.008,'y',28);b.ring(grey,[-.06,.8085,-1.748],.034,.002,'y',30);b.bolt([-.06,.816,-1.748],.0075,'y',grey)
  b.pipe(rubber,[[-.03,.745,-1.735],[.03,.735,-1.725],[.12,.7,-1.735],[.27,.66,-1.715]],.0095,28,9)
}

const turn=.314,middle=[-.394,-1.585]
const onTray=(x,y,z)=>[middle[0]+x*cos(turn)+z*sin(turn),y,middle[1]-x*sin(turn)+z*cos(turn)]
function electrics(b,cup){
  const spin=[0,turn,0],box=(mat,p,size,r)=>b.box(mat,onTray(...p),size,r,spin)
  box(matt,[0,.645,0],[.3,.02,.22],.006)
  box(enamel,[0,.735,0],[.242,.16,.172],.008);box(grey,[0,.817,0],[.243,.03,.174],.007);box(grey,[0,.834,0],[.2,.008,.09],.003)
  for(let i=0;i<6;i++)b.cyl(grey,onTray(-.08+.032*i,.8395,0),.0105,.003,'y',16)
  for(const x of [-.096,.096]){
    b.cyl(pressed,onTray(x,.84,-.055),.0085,.02,'y',16);box(x<0?red:pressed,[x,.843,-.055],[.034,.016,.03],.004)
    b.bolt(onTray(x,.853,-.049),.0048,'y',galvanised)
  }
  b.pipe(red,[onTray(-.096,.846,-.055),onTray(-.13,.85,-.04),onTray(-.145,.845,.03),onTray(-.135,.83,.09)],.0062,22,8)
  b.pipe(lead,[onTray(.096,.846,-.055),onTray(.125,.848,-.06),onTray(.14,.79,-.07),onTray(.13,.66,-.06),[-.2,.5,-1.6]],.0068,28,8)
  // Black plastic wall behind and beside it, with the relays at the outer end.
  box(matt,[-.015,.755,.118],[.35,.2,.038],.01);box(matt,[.15,.745,.01],[.034,.19,.235],.01)
  for(let i=0;i<7;i++)box(matt,[-.15+.045*i,.79,.0975],[.006,.1,.004],.001)
  b.box(matt,[-.578,.775,-1.49],[.085,.13,.165],.012,[0,.1,0]);b.box(enamel,[-.578,.843,-1.49],[.09,.012,.17],.005,[0,.1,0])
  for(let i=0;i<4;i++)b.box(enamel,[-.578,.85,-1.548+.038*i],[.07,.005,.012],.0015,[0,.1,0])
  b.pipe(lead,[[-.55,.75,-1.42],[-.5,.77,-1.39],[-.46,.8,-1.345],[-.455,.84,-1.26],[-.45,.88,-1.2]],.011,24,9)
  if(cup)box(red,[0,.8485,.02],[.262,.008,.026],.002)
  else box(matt,[0,.842,.052],[.246,.012,.018],.004)
  for(const x of [-.128,.128])b.rod(galvanised,onTray(x,.66,.03),onTray(x,.858,.03),.0032,7)
  for(const x of [-.128,.128])b.bolt(onTray(x,.856,.03),.0062,'y',galvanised,true)
  // Engine computer against the bulkhead.
  b.box(alu,[-.098,.845,-1.236],[.15,.125,.03],.004);b.box(enamel,[-.098,.785,-1.246],[.11,.03,.04],.005)
  for(let i=0;i<5;i++)b.box(alu,[-.098,.81+.018*i,-1.2525],[.13,.005,.004])
}

// Air conditioning of the road car. The rally car leaves it at home.
function climate(b){
  const tube=(pts,r=.0075)=>b.pipe(alu,pts,r,40,9)
  tube([[.612,.79,-1.44],[.56,.812,-1.432],[.5,.815,-1.425],[.468,.818,-1.39],[.468,.83,-1.32],[.47,.852,-1.215],[.471,.856,-1.158]],.0095)
  tube([[.612,.775,-1.63],[.58,.78,-1.665],[.52,.768,-1.68],[.46,.762,-1.685]],.0085)
  b.cyl(galvanised,[.435,.759,-1.6865],.0135,.05,'x',18)
  b.pipe(rubber,[[.41,.757,-1.6875],[.35,.748,-1.695],[.28,.722,-1.735],[.21,.705,-1.79]],.012,28,10)
  tube([[.55,.735,-1.72],[.47,.725,-1.735],[.38,.71,-1.765],[.33,.7,-1.8]],.006)
  b.cyl(enamel,[.602,.822,-1.44],.012,.022,'y',18);b.bolt([.602,.835,-1.44],.0075,'y',enamel)
}

// ---- Engine ----------------------------------------------------------------
// Outline of the air filter box seen from above, clockwise from the oil filler.
const lid=[[.302,-1.408],[.308,-1.372],[.309,-1.32],[.302,-1.274],[.27,-1.245],[.205,-1.232],[.117,-1.228],[.03,-1.24],[-.037,-1.269],[-.074,-1.319],[-.088,-1.383],[-.089,-1.45],[-.077,-1.503],[-.054,-1.538],
  [-.04,-1.57],[-.004,-1.589],[.095,-1.596],[.18,-1.588],[.205,-1.565],[.21,-1.51],[.21,-1.455],[.222,-1.418],[.25,-1.412]]
const heart=[.09,-1.4]
let outline
function filterBox(b){
  outline??=new T.CatmullRomCurve3(lid.map(([x,z])=>new T.Vector3(x,0,z)),true,'centripetal').getSpacedPoints(110).map(p=>[p.x-heart[0],p.z-heart[1]])
  const height=(x,z)=>.8575+.0265*smooth((.128-Math.hypot(x-.088,z+1.366))/.075)-.011*smooth((-z-1.492)/.016)-.0045*smooth((abs(x-.09)-.15)/.08)
  const ring=(k,y)=>([x,z])=>[heart[0]+x*k,y,heart[1]+z*k]
  const wall=[[.94,.772],[.985,.776],[1,.784],[1,.809],[1.014,.8105],[1.014,.817],[1,.8185],[.998,.832]]
  b.grid(matt,outline,wall,(p,[k,y])=>ring(k,y)(p))
  b.grid(matt,outline,[[.998,-.0255],[.994,-.015],[.982,-.006],[.965,-.0015],[.94,0],...seq(13,.88,.001).map(k=>[k,0])],(p,[k,d])=>{const q=ring(k,0)(p);return [q[0],height(q[0],q[2])+d,q[2]]})
  // Screws round the rim and one in the middle of the step.
  for(const [x,z] of [[.262,-1.276],[.028,-1.268],[-.062,-1.42],[.27,-1.392],[.112,-1.489]])b.cyl(cavity,[x,height(x,z)+.0004,z],.0075,.0012,'y',16),b.bolt([x,height(x,z)+.0012,z],.0042,'y',galvanised)
  // Elbow and concertina hose that fetch the air from behind the left lamp.
  b.blob(matt,[-.056,.828,-1.543],[.034,.03,.034],null,20)
  const path=[[-.058,.83,-1.548],[-.076,.827,-1.585],[-.104,.802,-1.65],[-.128,.768,-1.71],[-.165,.735,-1.758],[-.24,.715,-1.785],[-.34,.703,-1.795],[-.45,.69,-1.8]]
  b.pipe(matt,path,.0275,56,16)
  const line=new T.CatmullRomCurve3(path.map(p=>new T.Vector3(...p)))
  for(let i=0;i<20;i++){
    const t=.05+.0215*i,p=line.getPointAt(t),d=line.getTangentAt(t)
    b.add(matt,new T.TorusGeometry(.0285,.0036,6,20).applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,0,1),d)).translate(p.x,p.y,p.z))
  }
}

const cylinders=seq(3,.0485,.2915)
function longBlock(b,cup){
  b.box(block,[.17,.552,-1.545],[.4,.1,.2],.014)
  b.box(casting,[.165,.652,-1.53],[.42,.116,.19],.012);b.ribs(.165,.63,-1.53,.39,.03,.202,11,0,casting)
  b.box(graphite,[.165,.592,-1.535],[.43,.006,.206])
  b.box(alu,[.165,.737,-1.523],[.405,.058,.146],.022);b.box(alu,[.165,.7135,-1.523],[.428,.01,.17],.004)
  for(const s of sides)for(let i=0;i<5;i++)b.bolt([.165+.091*(i-2),.7205,-1.523+s*.076],.0062,'y',galvanised,true)
  // Oil filler in the corner of the filter box.
  b.sleeve(enamel,.288,-1.463,.755,.812,.0275,26);b.cyl(cream,[.288,.821,-1.463],.0345,.02,'y',32);b.box(cream,[.288,.834,-1.463],[.054,.009,.012],.003,[0,.5,0])
  for(let i=0;i<16;i++){const a=tau*i/16;b.box(cream,[.288+.0345*cos(a),.821,-1.463+.0345*sin(a)],[.004,.018,.004])}
  // Timing cover and the bracket that hangs this end on the body.
  b.box(matt,[.398,.62,-1.535],[.046,.28,.19],.018);b.cyl(matt,[.4,.705,-1.525],.079,.05,'x',34)
  for(const [y,z] of [[.74,-1.6],[.77,-1.5],[.6,-1.62],[.56,-1.45]])b.bolt([.4235,y,z],.0065,'x',galvanised,true)
  b.box(pressed,[.5,.768,-1.57],[.098,.034,.15],.012);b.box(pressed,[.432,.762,-1.534],[.07,.03,.048],.008);b.box(pressed,[.432,.755,-1.606],[.07,.028,.04],.008)
  b.cyl(rubber,[.515,.745,-1.57],.044,.03,'y',26);b.cyl(iron,[.515,.787,-1.57],.022,.006,'y',22);b.bolt([.515,.795,-1.57],.011,'y',bright,true)
  for(const [x,z] of [[.418,-1.534],[.418,-1.606],[.475,-1.513],[.475,-1.63]])b.bolt([x,.787*(x>.45)+.778*(x<=.45),z],.0085,'y',galvanised,true)
  // Coil pack and the four leads to the plugs along the front.
  b.box(enamel,[.3,.765,-1.55],[.075,.045,.07],.008);b.box(matt,[.3,.79,-1.55],[.05,.012,.05],.004);b.box(graphite,[.34,.775,-1.575],[.022,.022,.03],.003)
  for(const [i,x] of cylinders.entries()){
    const o=[.28+.036*(i%2),.796,-1.565+.028*(i>1)]
    b.cyl(rubber,[o[0],.8,o[2]],.0085,.024,'y',14)
    b.pipe(lead,[[o[0],.81,o[2]],[o[0]-.004,.826,o[2]-.02],[mix(o[0],x,.35),.81-.006*i,-1.612-.005*i],[mix(o[0],x,.8),.765-.006*i,-1.643-.003*i],[x+.004,.715,-1.644],[x,.675,-1.634]],.0045,34,7)
    b.cyl(rubber,[x,.664,-1.634],.0105,.05,[.35,0,0],14);b.cyl(casting,[x,.643,-1.627],.015,.014,[.35,0,0],12)
  }
  // Dipstick and its tube.
  b.pipe(bright,[[.245,.5,-1.66],[.244,.62,-1.668],[.24,.72,-1.66],[.236,.783,-1.645]],.0042,18,7);b.cyl(yellow,[.2355,.79,-1.6435],.006,.018,'y',12);b.ring(yellow,[.235,.809,-1.6425],.0115,.0032,'z',18)
  // Thermostat housing, hoses to the radiator and through the bulkhead.
  b.box(casting,[-.066,.672,-1.515],[.05,.085,.09],.014);b.cyl(casting,[-.075,.69,-1.575],.021,.04,'z',18)
  b.pipe(rubber,[[-.075,.69,-1.59],[-.08,.7,-1.64],[-.05,.7,-1.7],[.02,.69,-1.75],[.14,.71,-1.77],[.235,.735,-1.8],[.25,.738,-1.83]],.0185,44,12);b.ring(bright,[-.076,.691,-1.6],.0205,.0028,'z',22)
  for(const [i,x] of [-.116,-.148].entries()){
    b.pipe(rubber,[[x,.835,-1.17],[x,.838,-1.215],[x-.004,.815,-1.3],[x-.008+.012*i,.76,-1.42],[-.1,.7-.025*i,-1.495]],.0122,34,10)
    b.ring(bright,[x-.003,.829,-1.262],.0135,.0024,[.35,0,0],18)
  }
  if(cup){
    // Standard engine, sealed by the scrutineers: wire and two lead tags.
    b.pipe(bright,[[.347,.727,-1.599],[.375,.738,-1.632],[.42,.77,-1.62],[.47,.796,-1.63]],.0011,20,5)
    b.cyl(red,[.388,.747,-1.633],.0085,.0035,[1.1,0,.4],16);b.cyl(red,[.47,.795,-1.6305],.0085,.0035,'y',16)
  }
}

function exhaust(b){
  for(const [i,x] of cylinders.entries())b.pipe(baked,[[x,.622,-1.625],[x,.618,-1.665],[mix(x,.12,.5),.575,-1.705],[.12+.012*(i-1.5),.5,-1.7],[.12,.455,-1.69]],.0185,20,12)
  b.box(baked,[.17,.622,-1.632],[.32,.05,.014],.004);b.cyl(baked,[.12,.44,-1.69],.036,.05,'y',22,.03);b.cyl(iron,[.12,.415,-1.69],.043,.012,'y',20)
  b.pipe(baked,[[.12,.41,-1.69],[.11,.33,-1.695],[.06,.25,-1.68],[.0,.19,-1.62],[-.012,.182,-1.48],[-.008,.19,-1.34],[0,.236,-1.22]],.0215,44,12)
  // Pressed shield over the manifold, with beads and three bolts.
  const bead=(u,v)=>.0032*(smooth((.022-abs(v-.42))/.016)+smooth((.022-abs(v-.68))/.016))*smooth((.86-abs(u))/.06)+.0045*smooth((abs(u)-.93)/.04)
  b.grid(alu,seq(48,-1,1),seq(26),(u,v)=>{
    const w=mix(.126,.088,smooth(v*1.15)),a=mix(.12,1.42,v),r=.105+bead(u,v)-.018*u*u*u*u
    return [.126+w*u,.62+r*cos(a)*1.06-.012*u*u,-1.638-r*sin(a)]
  })
  for(const [x,y,z] of [[.218,.727,-1.657],[.034,.727,-1.657],[.126,.655,-1.75]])b.bolt([x,y+.0015,z],.0072,z<-1.7?'z':'y',iron,true)
  b.cyl(bright,[.07,.67,-1.742],.0085,.03,[1.1,0,0],12);b.cyl(iron,[.07,.678,-1.756],.0115,.012,[1.1,0,0],6)
  b.pipe(lead,[[.07,.688,-1.768],[.05,.715,-1.775],[-.01,.735,-1.72],[-.07,.735,-1.64]],.0042,22,6)
}

function ancillaries(b){
  // Alternator, steering pump and the ribbed belt on the car's right.
  const x=.414,wheels=[[.372,-1.55,.064],[.47,-1.715,.03],[.635,-1.725,.056]]
  b.cyl(casting,[.315,.47,-1.715],.064,.12,'x',28);b.ribs(.315,.47,-1.715,.1,.122,.122,8,0,graphite);b.cyl(iron,[.385,.47,-1.715],.02,.03,'x',18)
  b.cyl(casting,[.33,.635,-1.725],.041,.09,'x',24);b.box(casting,[.345,.59,-1.7],[.04,.1,.05],.01)
  for(const [y,z,r] of wheels){
    b.cyl(graphite,[x,y,z],r,.022,'x',32);b.cyl(iron,[x+.009,y,z],r*.72,.008,'x',26);b.bolt([x+.015,y,z],.009,'x',galvanised,true)
  }
  for(let i=0;i<3;i++){
    const [y,z,r]=wheels[i],[p,q,k]=wheels[(i+1)%3],a=atan2(q-z,p-y),d=i===2?-1:1
    b.rod(rubber,[x,y+d*r*sin(a),z-d*r*cos(a)],[x,p+d*k*sin(a),q-d*k*cos(a)],.0055,7)
  }
  // Gearbox end: clutch lever, selector and vent under the battery tray.
  b.box(casting,[-.18,.545,-1.55],[.2,.07,.15],.022);b.cyl(casting,[-.16,.59,-1.6],.03,.05,'y',22);b.rod(iron,[-.16,.612,-1.6],[-.105,.617,-1.67],.0075,7)
  b.pipe(lead,[[-.105,.617,-1.67],[-.2,.63,-1.7],[-.33,.62,-1.64],[-.4,.65,-1.45],[-.33,.72,-1.24]],.0045,30,6)
  b.cyl(graphite,[-.24,.6,-1.52],.02,.04,'y',16);b.pipe(lead,[[-.24,.62,-1.52],[-.2,.66,-1.57],[-.1,.7,-1.6]],.0055,18,7)
  // Wiring over the front of the head, in ribbed conduit.
  const loom=[[-.12,.72,-1.56],[-.075,.738,-1.61],[-.02,.744,-1.622],[.06,.7475,-1.611],[.18,.7475,-1.608],[.25,.752,-1.597],[.284,.764,-1.565]]
  b.pipe(lead,loom,.0075,44,8);for(const x of [.0,.12,.215])b.box(graphite,[x,.7455,-1.6125],[.011,.019,.02],.003);b.box(enamel,[-.1,.727,-1.585],[.03,.02,.034],.004)
  for(const z of [-1.52,-1.47])b.cyl(brass,[-.095,.7,z],.007,.02,'x',10)
}

// ---- Labels ----------------------------------------------------------------
function labels(group,entry){
  if(typeof document==='undefined')return
  const cup=entry?.cup
  const map=texture(1024,640,(c,w)=>{
    const row=(i,paper)=>{c.fillStyle=paper;c.fillRect(0,i*128,w,128)}
    const text=(s,x,y,font,ink,align='center',wide)=>{c.fillStyle=ink;c.font=font;c.textAlign=align;c.fillText(s,x,y,wide)}
    row(0,'#1b1c1e')
    text('RENAULT',40,92,'bold 84px "Arial Narrow", Arial','#c9cccd','left',560);text('1.6 l',700,92,'italic bold 78px Arial','#c9cccd','left',300)
    row(1,'#c8c9c4');c.strokeStyle='#33363a';c.lineWidth=4;c.strokeRect(8,136,1008,112)
    text('AUTOMOBILE DACIA S.A.',512,180,'bold 40px Arial','#1e2124');text(`UU1LSDA${entry?.cup?'CUP10':'AH05'}1300${entry?.number||'16'}`,330,226,'36px "Courier New", monospace','#1e2124');text('1540 kg   ·   K7M 710',760,226,'32px Arial','#1e2124')
    row(2,'#e9e7de');c.fillStyle='#1d3f86';c.fillRect(0,256,330,128);text('DACIA',165,340,'bold 74px Arial','#f4f3ee');text('12 V   50 Ah   420 A',670,338,'bold 54px Arial','#20262b')
    row(3,cup?'#b81f28':'#eebf22')
    if(cup)text('MOTOR SIGILAT  •  CUPA LOGAN',512,464,'bold 56px Arial','#f5f2ea','center',960)
    else{
      for(const x of [110,914]){c.fillStyle='#16181a';c.beginPath();c.moveTo(x,398);c.lineTo(x+58,496);c.lineTo(x-58,496);c.fill();text('!',x,484,'bold 72px Arial','#eebf22')}
      text('ATENȚIE  •  VENTILATOR',512,446,'bold 48px Arial','#16181a','center',640);text('PORNEȘTE AUTOMAT',512,490,'bold 36px Arial','#16181a','center',640)
    }
    row(4,'#e6e8ea');text(cup?'LICHID DE FRÂNĂ  DOT 4':'R134a   0,60 kg      PAG',512,596,'bold 58px Arial','#1b4a8c','center',940)
  })
  const mat=new T.MeshStandardMaterial({name:'Engine bay labels',map,metalness:.12,roughness:.42,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-4}),b=batch('Maintenance plates')
  // Read from in front of the car, so the writing runs from its right to its left.
  const at=(p,w,h,i,{tilt=0,yaw=0,from=0,to=1}={})=>b.grid(mat,[0,1],[0,1],(u,v)=>{
    const x=w*(.5-u),d=h*(v-.5),z=d*cos(tilt)
    return [p[0]+x*cos(yaw)+z*sin(yaw),p[1]+d*sin(tilt),p[2]-x*sin(yaw)+z*cos(yaw)]
  },(u,v)=>[mix(from,to,mix(.004,.996,u)),1-(i+1-mix(.03,.97,v))*.2])
  at([.098,.8478,-1.541],.186,.0245,0)
  at([.285,.7958,-1.856],.15,.026,1);at([-.3,.7958,-1.856],.17,.026,3)
  at(onTray(0,.8386,-.042),.13,.028,2,{yaw:turn});at([.5,.7856,-1.612],.07,.026,4)
  group.add(b.finish())
}

export function loganBay(b,paint,entry){
  shell(b,paint);cooling(b);fluids(b);electrics(b,entry?.cup)
  if(!entry?.cup)climate(b)
}
loganBay.labels=labels
// Light reaches the engine from above and dies towards the floor.
export const bayLight=(x,y,z)=>mix(.26,1,smooth((y-.44)/.36))*(.68+.32*smooth((-z-1.2)/.09))

export function loganMotor(entry){
  const b=foundry('K7M • 1,598 cc')
  longBlock(b,entry?.cup);exhaust(b);ancillaries(b);filterBox(b)
  const assembly=b.finish((x,y)=>mix(.3,1,smooth((y-.42)/.34)),1)
  const blades=foundry('Water pump fan')
  blades.cyl(matt,[0,0,0],.045,.024,'z',26);blades.cyl(matt,[0,0,.013],.034,.006,'z',26)
  for(let i=0;i<7;i++){
    const a=i*tau/7
    blades.grid(matt,seq(5),seq(5),(u,v)=>{
      const r=mix(.04,.15,v),t=a+(u-.5)*mix(.42,.5,v)+.24*v*v,lift=(u-.5)*mix(.03,.018,v)
      return [r*cos(t),r*sin(t),lift]
    })
  }
  const fan=blades.finish(.55),pivot=[.12,.56,-1.54]
  // The electric fan stands on the radiator. Hung on the engine it would rock.
  fan.position.set(.05,.565,-1.802)
  const root=new T.Group();root.name='Engine mounts';root.position.set(...pivot)
  assembly.position.copy(root.position).negate();root.add(assembly)
  return {root,assembly,fan,electric:true,run(view){
    const speed=view.rpm||0,phase=view.crank??(view.time||0)*speed*tau/60,pull=view.throttle||0
    const shake=clamp(speed/790)*(.5+.42*pull)
    // Across the car, the engine leans back against its lower link under power.
    root.rotation.x=shake*(.0028*sin(2*phase)+.0015*cos(phase*.5))+.012*pull
    root.rotation.z=shake*.0012*cos(phase)
    root.position.y=pivot[1]+shake*.0014*cos(2*phase+.61)
    fan.rotation.z=phase*.61
  }}
}

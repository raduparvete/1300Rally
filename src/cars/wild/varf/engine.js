import {mix,tau} from '../../dacia1300/extSurface.js'
import {beltDrive} from '../../dacia1300/belt.js'
import {alloy,brass,bright,casting,galvanised,graphite,iron,red,rubber} from '../../dacia1300/machining.js'
import {loom,twinCam} from '../../raid/k4m.js'
import {intake,turbocharger} from '../maxi/engine.js'

// Two-litre with a turbo, lengthways on the 4×4 gearbox. The stations are those
// of the engine bench in motor.js. Turbo and exhaust are on the right, the cold
// side on the left. The radiator is in the bed, so nothing turns a fan here.
const centres=[-1.68,-1.59,-1.5,-1.41],sides=[-1,1]
const rust=alloy(0x6d5446,.74,.42),tinted=alloy(0x8a6d58,.41,.74),welded=alloy(0xb4b6b3,.42,.78)
const spun=alloy(0xc6c7c3,.33,.84),gold=alloy(0xc79a45,.36,.72),silicone=alloy(0x23262b,.52,.02),gauze=alloy(0x7e2a20,.72,.1)
const pipe=.0265
// Where the boost pipes meet the end tanks of the intercooler behind the bumper.
export const coreTank={x:.378,y:.421,z:-2.0785}

function clip(b,p,axis,r=pipe){
  const k='xyz'.indexOf(axis)
  b.cyl(silicone,p,r+.004,.05,axis,20)
  for(const s of sides){const at=[...p];at[k]+=s*.017;b.cyl(bright,at,r+.0052,.008,axis,22)}
}
function manifold(b){
  // Four short pipes meet under the turbine at the front of the engine.
  for(const z of centres){
    b.box(rust,[.144,.608,z],[.015,.064,.07],.006)
    for(const d of sides)b.bolt([.153,.608+d*.024,z-d*.026],.0052,'x',brass)
    b.pipe(tinted,[[.148,.608,z],[.175,.607,z],[.197,.59,mix(z,-1.651,.34)],[.21,.571,mix(z,-1.651,.72)],[.216,.566,-1.651+.012*Math.sign(z+1.651)]],.0178,20,12)
  }
  b.blob(rust,[.217,.569,-1.651],[.033,.028,.042],null,20)
}
function downpipe(b){
  b.cyl(iron,[.273,.655,-1.722],.047,.012,'z',26);b.ring(bright,[.273,.655,-1.722],.048,.0035,'z',26)
  // Out at the front of the turbine, back underneath it and down to the floor.
  b.pipe(tinted,[[.273,.655,-1.716],[.266,.652,-1.744],[.246,.625,-1.776],[.237,.578,-1.783],[.252,.54,-1.748],[.281,.53,-1.66],
    [.285,.53,-1.56],[.268,.517,-1.48],[.243,.482,-1.435],[.235,.448,-1.42]],.0285,48,16)
  b.cyl(iron,[.235,.452,-1.42],.043,.014,'y',22)
  b.cyl(brass,[.314,.548,-1.55],.009,.04,[0,0,-1.1],8)
  b.pipe(graphite,[[.33,.556,-1.55],[.345,.585,-1.47],[.335,.63,-1.25],[.3,.69,-1.106]],.0033,18,6)
  // Actuator of the relief flap inside the turbine housing.
  b.cyl(gold,[.216,.735,-1.56],.027,.03,'z',22);b.cyl(casting,[.216,.735,-1.54],.02,.02,'z',18)
  b.rod(bright,[.216,.735,-1.575],[.222,.716,-1.665],.0032,8)
}
function boost(b){
  // Hot air climbs from the compressor and runs forward over the turbine.
  b.pipe(welded,[[.3365,.7,-1.553],[.3365,.745,-1.555],[.334,.772,-1.578],[.326,.78,-1.63],[.305,.772,-1.71],[.268,.744,-1.79],
    [.247,.705,-1.845],[.243,.64,-1.864],[.246,.51,-1.868],[.262,.444,-1.888],[.31,.422,-1.935],[.362,.421,-1.985],[coreTank.x,coreTank.y,-2.03]],pipe,80,16)
  clip(b,[.3365,.722,-1.553],'y');clip(b,[.243,.61,-1.8655],'y')
  // The valve that lets the pressure out when the throttle shuts.
  b.cyl(spun,[.284,.784,-1.645],.011,.03,'x',14)
  b.cyl(gold,[.262,.784,-1.645],.02,.027,'x',22);b.cyl(red,[.247,.784,-1.645],.0165,.006,'x',20)
  b.pipe(silicone,[[.243,.784,-1.645],[.2,.787,-1.62],[.06,.79,-1.37],[-.12,.785,-1.31],[-.235,.772,-1.36]],.0038,34,7)
  // Cooled air comes up on the other side to the throttle.
  b.pipe(welded,[[-coreTank.x,coreTank.y,-2.03],[-.362,.421,-1.985],[-.31,.422,-1.935],[-.262,.444,-1.888],[-.246,.51,-1.868],
    [-.244,.62,-1.864],[-.248,.7,-1.852],[-.258,.741,-1.823],[-.2645,.751,-1.785]],pipe,56,16)
  clip(b,[-.2445,.61,-1.8655],'y')
}
function breathing(b){
  // Open cone filter on the compressor with a sheet against the heat.
  const [x,y]=[.273,.655]
  b.cyl(spun,[x,y,-1.49],.039,.03,'z',24)
  b.cyl(rubber,[x,y,-1.472],.05,.014,'z',26)
  b.cyl(gauze,[x,y,-1.41],.0485,.114,'z',30,.036)
  for(let i=0;i<20;i++){const a=tau*i/20,c=Math.cos(a),s=Math.sin(a);b.rod(galvanised,[x+.0492*c,y+.0492*s,-1.465],[x+.0368*c,y+.0368*s,-1.355],.0014,5)}
  b.cyl(rubber,[x,y,-1.349],.038,.012,'z',26)
  b.box(welded,[.196,.67,-1.425],[.003,.13,.15],.001)
}
function accessories(b){
  // Alternator low on the cold side.
  const z=-1.8,ax=-.206,ay=.517
  b.cyl(casting,[0,.626,-1.745],.062,.081,'z',22);b.cyl(iron,[0,.392,-1.745],.071,.074,'z')
  beltDrive(b,[[0,.376,.064],[0,.625,.053],[ax,ay,.035]],z)
  b.cyl(casting,[ax,ay,-1.706],.062,.13,'z',26);b.cyl(iron,[ax,ay,-1.696],.0625,.06,'z',26)
  for(let i=0;i<14;i++){
    const a=tau*i/14,p=r=>[ax+r*Math.cos(a),ay+r*Math.sin(a)]
    b.rod(galvanised,[...p(.062),-1.756],[...p(.062),-1.656],.004)
  }
  b.rod(iron,[-.055,.642,-1.73],[ax,.582,-1.726],.012,7)
  b.pipe(red,[[ax,ay,-1.641],[-.24,.505,-1.584],[-.25,.45,-1.44],[-.21,.434,-1.23]],.0052,14,7)
  // Both water pipes leave at the back, for the radiator behind the cab.
  b.cyl(casting,[-.02,.612,-1.325],.036,.03,'z',20)
  for(let i=0;i<3;i++)b.bolt([-.02+.042*Math.cos(tau*i/3),.612+.028*Math.sin(tau*i/3),-1.307],.0065,'z',galvanised)
  for(const s of sides){
    b.pipe(rubber,[[-.02+s*.017,.612,-1.315],[-.02+s*.034,.61,-1.27],[s*.1,.585,-1.2],[s*.155,.5,-1.11],[s*.18,.36,-1.02],[s*.188,.25,-.93]],.0185,30,12)
    b.ring(bright,[-.02+s*.022,.6115,-1.296],.0195,.0025,'z',18)
  }
}

export function varfEngine(b){
  // Turbo and inlet are the Maxi's castings turned round: its engine is mounted
  // with the other side to the front. The turbo moves in to clear the wheelhouse.
  turbocharger(b)
  b.form(g=>g.translate(.045,0,0))
  intake(b,[[.337,.797,.75],[.344,.784,.55],[.345,.755,.33],[.3,.735,.175]])
  b.form(g=>g.rotateY(Math.PI).translate(0,0,-.751))
  twinCam(b)
  loom(b,false)
  manifold(b)
  downpipe(b)
  boost(b)
  breathing(b)
  accessories(b)
}

// What is bolted to the body around it.
export function varfBay(b){
  for(const s of sides)clip(b,[s*coreTank.x,coreTank.y,-2.045],'z')
  // Catch tank for the oil mist, with a sight glass, on the right wing.
  b.cyl(welded,[.462,.69,-1.6],.05,.17,'y',26)
  for(const y of [.605,.775])b.cyl(spun,[.462,y,-1.6],.052,.006,'y',26)
  b.cyl(red,[.462,.787,-1.6],.021,.018,'y',12)
  b.rod(alloy(0xd9c893,.2,.05),[.41,.64,-1.6],[.41,.74,-1.6],.005,8)
  b.pipe(silicone,[[.445,.782,-1.62],[.42,.8,-1.6],[.33,.79,-1.47],[.2,.75,-1.39],[.1,.72,-1.36]],.0085,30,9)
  // Where the battery was: a sheet with the bulkhead connectors.
  b.box(welded,[0,.7,-1.03],[.36,.15,.005],.002)
  for(const x of [-.13,-.06,.01]){
    b.cyl(graphite,[x,.715,-1.038],.021,.016,'z',18);b.ring(red,[x,.715,-1.046],.0205,.002,'z',18)
    b.pipe(silicone,[[x,.715,-1.045],[x,.72,-1.1],[x+.03,.69,-1.16],[x*.5,.66,-1.25]],.0085,14,8)
  }
  for(const x of [.08,.13]){b.cyl(brass,[x,.705,-1.04],.011,.022,'z',6);b.pipe(bright,[[x,.705,-1.05],[x,.71,-1.1],[.19,.7,-1.2],[.2,.689,-1.29]],.0055,16,8)}
  for(const x of [-.165,.165])for(const y of [.64,.76])b.bolt([x,y,-1.034],.007,'z',galvanised)
}

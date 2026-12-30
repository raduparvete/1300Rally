import {clamp,mix,seq,smooth,tau} from '../../dacia1300/extSurface.js'
import {alloy,brass,bright,casting,cavity,foundry,galvanised,graphite,iron,rubber} from '../../dacia1300/machining.js'
import {pan,feed} from '../../coachworks/floors.js'
import {exhaustLayout} from '../../../exhaustDamage.js'
import {maxiShift} from '../stance.js'

const sides=[-1,1]
const plate=alloy(0xa9aaa5,.5,.72),welded=alloy(0xb4b6b3,.42,.78),tinted=alloy(0x84695a,.43,.72),wrap=alloy(0xb9b0a0,.86,.03)
const line=alloy(0x8c765f,.443,.571)

// The gears sit behind the differential in the 1410's box as well. This one has
// a shorter tail, so the exhaust can cross behind it.
const diff=-1.22
const shorten=z=>z>diff?diff+(z-diff)*.54:z

function guards(b){
  // Plates bolted under the engine and across the nose. Folded edges, drain
  // holes and countersunk bolts.
  const under=[[.462,.246],[.512,.182],[.585,.141],[.99,.141],[1.055,.17],[1.075,.2]]
  b.grid(plate,seq(10,-1,1),under,(u,[z,y])=>[u*(.33-.05*smooth((z-.98)/.1)),y+.026*Math.abs(u)**9,z])
  for(let i=0;i<5;i++)for(const s of sides)b.box(cavity,[s*(.07+.045*i),.1405,.8],[.012,.003,.17],.001)
  for(const s of sides)for(const z of [.53,.62,.96])b.bolt([s*.29,z<.6?.17:.142,z],.0095,'y',galvanised,true)
  const nose=[[-1.79,.336],[-1.75,.268],[-1.68,.243],[-.9,.243],[-.83,.256]]
  b.grid(plate,seq(12,-1,1),nose,(u,[z,y])=>[u*.392,y+.018*Math.abs(u)**9+.0022*Math.cos(u*tau*4),z])
  for(const s of sides)for(const z of [-1.7,-1.42,-.95])b.bolt([s*.35,.243,z],.0095,'y',galvanised,true)
  b.box(cavity,[0,.2415,-1.3],[.2,.003,.09],.001)
}

function subframe(b,p,paint){
  for(const s of sides){
    // The floor goes on behind the seats as far as the wheel opening.
    const end=p.axle-p.rearArch[0]
    b.box(paint,[s*.631,.268,(.5+end)*.5],[.107,.085,end-.5+.02],.015)
    b.grid(paint,s>0?seq(5,.34,.7):seq(5,.7,.34),2,(x,t)=>[s*x,.262+.004*Math.cos(x*40),mix(.49,end+.012,t)])
    // Boxes for the four wishbone eyes hang from the frame rails.
    for(const d of sides){
      const z=p.axle+d*.17
      b.box(iron,[s*.352,.3,z],[.052,.24,.05],.006)
      b.cyl(graphite,[s*.33,.205,z],.026,.062,'z',14);b.bolt([s*.33,.205,z+d*.036],.0105,'z',bright,true)
      b.cyl(graphite,[s*.36,.4,p.axle+d*.12],.021,.05,'z',14);b.bolt([s*.36,.4,p.axle+d*.149],.009,'z',bright,true)
    }
    b.box(iron,[s*.352,.262,p.axle],[.04,.03,.36],.005)
    b.rod(iron,[s*.352,.262,p.axle+.18],[s*.352,.41,1.42],.014)
    // Fuel and brake lines clipped along the tank.
    for(let i=0;i<2;i++)b.pipe(i?line:galvanised,[[s*(.418+.014*i),.245,-.82],[s*(.418+.014*i),.224,-.6],[s*(.418+.014*i),.224,.4],[s*(.41+.014*i),.25,.5]],.0036,20,6)
    b.pipe(welded,[[s*.31,.285,-.94],[s*.345,.236,-.8],[s*.356,.212,-.62],[s*.356,.212,.32],[s*.31,.24,.45],[s*.25,.305,.533]],.0175,46,14)
    for(const z of [-.52,-.1,.28])b.box(iron,[s*.38,.215,z],[.1,.026,.022],.004)
  }
  b.box(iron,[0,.262,.485],[1.2,.05,.05],.01)
  b.box(iron,[0,.238,p.axle-.17],[.66,.03,.036],.005)
}

function pipe(b,form){
  // From the turbine down past the drive shaft and round the end of the box.
  const path=[[-.318,.655,.961],[-.318,.652,.99],[-.317,.618,1.03],[-.309,.53,1.085],[-.291,.455,1.165],[-.262,.402,1.27],[-.198,.362,1.385],[-.112,.339,1.468],[-.045,.331,1.508],form.hinge]
  b.pipe(tinted,path,.032,64,16)
  b.pipe(wrap,path.slice(2,6),.0345,30,16)
  b.cyl(iron,[-.318,.655,.966],.047,.009,'z',26)
  for(const [x,y,z] of [[-.316,.61,1.034],[-.266,.408,1.258]])b.ring(bright,[x,y,z],.0355,.0028,[.9,0,0],20)
  b.blob(iron,form.hinge,[.042,.042,.044]);b.ring(galvanised,form.hinge,.043,.003,'z')
  b.bolt([-.225,.41,1.36],.009,'y',brass,true)
}

export function maxiFloor(entry,p,transaxle){
  const b=foundry('1410 Maxi floor, tank and transaxle',.103),paint=alloy(entry.colour,.67,.21)
  // No gear lever rod runs back from this box, so take the 4×4's.
  transaxle(b,'51C')
  b.form(g=>{
    const a=g.attributes.position
    for(let i=0;i<a.count;i++)a.setZ(i,shorten(a.getZ(i))+maxiShift)
  })
  b.rod(graphite,[.03,.44,1.28],[.06,.452,1.0],.009);b.rod(graphite,[.06,.452,1.0],[.155,.33,.5],.009)
  pan(b,p,paint,.5)
  feed(b,0,.214,.03,.6,.112,.62)
  guards(b)
  subframe(b,p,paint)
  pipe(b,exhaustLayout(entry))
  return b.finish((x,y,z)=>mix(.96,.35,smooth((y-.17)/.24))*(.88+.12*clamp(Math.abs(x)*2.1))*mix(1,.9,smooth((z-.5)/.1)),-1)
}

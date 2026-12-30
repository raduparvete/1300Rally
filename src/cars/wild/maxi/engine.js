import {mix,seq,tau} from '../../dacia1300/extSurface.js'
import {beltDrive} from '../../dacia1300/belt.js'
import {alloy,baked,brass,bright,casting,cavity,enamel,galvanised,graphite,iron,red,rubber} from '../../dacia1300/machining.js'

// The hot and the cold side of the 1.4 turbo, in car coordinates. The block and
// its rocker cover come from motor.js, already in their place behind the seats.
const cylinders=[.653,.747,.841,.935],mid=.794,sides=[-1,1]
const rust=alloy(0x6d5446,.74,.42),tinted=alloy(0x8a6d58,.41,.74),spun=alloy(0xc6c7c3,.33,.84)
const welded=alloy(0xb4b6b3,.42,.78),gold=alloy(0xc79a45,.36,.72),silicone=alloy(0x23262b,.52,.02),lead=alloy(0x1d1d1f,.78,.03)
const turbo=[-.318,.655]

// Snail shell. The tube narrows from the mouth round the wheel inside it.
function scroll(b,mat,z,ring,wide,slim,start,dir){
  const at=(u,v)=>{
    const a=start+dir*tau*u,t=mix(wide,slim,u),r=ring+.55*t+t*Math.cos(tau*v)
    return [turbo[0]+r*Math.cos(a),turbo[1]+r*Math.sin(a),z+1.08*t*Math.sin(tau*v)]
  }
  b.grid(mat,30,dir>0?14:seq(14,1,0),at)
  b.cyl(mat,[...turbo,z],ring+.004,1.5*slim,'z',30)
}

function manifold(b){
  // Four short pipes meet under the turbine. The outer pair is bent tighter.
  for(const z of cylinders){
    const s=Math.sign(z-.86),near=mix(z,.9,.72)
    b.box(rust,[-.139,.578,z],[.013,.064,.071],.006)
    for(const d of sides)b.bolt([-.147,.578+d*.024,z-d*.026],.0052,'x',brass)
    b.pipe(tinted,[[-.139,.578,z],[-.171,.586,z],[-.206,.583,mix(z,.9,.28)],[-.234,.569,near],[-.257,.565,.9+s*.014]],.0178,20,12)
    b.cyl(rust,[-.15,.578,z],.0225,.012,'x',14)
  }
  b.blob(rust,[-.26,.569,.9],[.034,.029,.043],null,20)
  b.box(rust,[-.262,.598,.905],[.074,.012,.076],.004)
  b.box(iron,[-.262,.61,.905],[.076,.009,.078],.003)
  for(const x of sides)for(const z of sides)b.bolt([-.262+x*.031,.618,.905+z*.031],.0055,'y',brass)
}

export function turbocharger(b){
  const [x,y]=turbo
  // Turbine, cooled bearing housing, compressor: from the hot to the cold end.
  scroll(b,rust,.913,.041,.031,.015,0,1)
  b.pipe(rust,[[-.262,.606,.905],[-.262,.628,.908],[-.26,.652,.913]],.03,8,14)
  b.cyl(rust,[x,y,.94],.043,.026,'z',26)
  b.cyl(iron,[x,y,.957],.049,.009,'z',26)
  for(let i=0;i<5;i++)b.bolt([x+.042*Math.cos(tau*i/5),y+.042*Math.sin(tau*i/5),.964],.0048,'z',brass)
  b.cyl(casting,[x,y,.862],.031,.066,'z',22)
  b.cyl(iron,[x,y,.884],.052,.007,'z',26)
  b.cyl(iron,[x,y,.832],.054,.006,'z',26)
  b.box(casting,[x,y+.035,.86],[.03,.018,.032],.004);b.box(casting,[x,y-.034,.86],[.034,.018,.036],.004)
  scroll(b,spun,.802,.043,.025,.012,3*Math.PI,-1)
  b.cyl(spun,[x,y,.776],.0375,.038,'z',28)
  b.ring(bright,[x,y,.757],.0355,.0032,'z',28)
  for(let i=0;i<6;i++)b.bolt([x+.049*Math.cos(tau*(i+.3)/6),y+.049*Math.sin(tau*(i+.3)/6),.826],.004,'z',galvanised)
  b.box(alloy(0xd4d2c8,.4,.7),[x-.018,y+.062,.862],[.03,.001,.018])
  // Braided oil feed over the top, fat return hose below, two water pipes.
  b.pipe(bright,[[-.118,.548,.86],[-.158,.63,.848],[-.226,.722,.85],[-.29,.732,.858],[-.318,.703,.86]],.0052,26,8)
  for(const p of [[-.318,.7,.86],[-.122,.55,.86]])b.cyl(red,p,.0085,.014,'y',6)
  b.pipe(rubber,[[-.318,.617,.86],[-.314,.56,.852],[-.262,.476,.832],[-.17,.436,.83],[-.128,.432,.83]],.0105,20,9)
  b.pipe(welded,[[-.345,.66,.868],[-.372,.63,.88],[-.366,.5,.9],[-.3,.4,.92],[-.142,.39,.95]],.006,22,8)
}

function wastegate(b){
  b.pipe(tinted,[[-.262,.56,.87],[-.29,.545,.82],[-.33,.535,.768],[-.336,.536,.735]],.0135,14,10)
  b.cyl(casting,[-.336,.538,.728],.024,.048,'y',18)
  b.ribs(-.336,.545,.728,.052,.038,.052,5,1,casting)
  b.cyl(spun,[-.336,.572,.728],.041,.013,'y',26);b.cyl(galvanised,[-.336,.579,.728],.043,.004,'y',26)
  for(let i=0;i<8;i++)b.bolt([-.336+.037*Math.cos(tau*i/8),.583,.728+.037*Math.sin(tau*i/8)],.0035,'y',galvanised)
  b.cyl(spun,[-.336,.592,.728],.022,.02,'y',18)
  b.pipe(silicone,[[-.336,.604,.728],[-.352,.628,.74],[-.372,.7,.772],[-.378,.73,.79]],.0042,16,7)
  b.pipe(tinted,[[-.336,.516,.728],[-.336,.47,.732],[-.33,.4,.79],[-.32,.31,.9]],.0125,16,10)
}

// Silicone joint with a worm-drive clip at each end, along z.
function joint(b,x,y,z,r,length=.05,axis='z'){
  b.cyl(silicone,[x,y,z],r+.004,length,axis,20)
  for(const s of sides){
    const at=[x,y,z];at[axis==='z'?2:axis==='y'?1:0]+=s*length*.36
    b.cyl(bright,at,r+.0052,.008,axis,22)
    b.box(bright,[at[0]+.004,at[1]+r+.006,at[2]],[.014,.009,.009],.002)
  }
}

function boostPipes(b){
  // Hot air: straight up from the compressor and back over the tower.
  b.pipe(welded,[[-.381,.655,.802],[-.3815,.70,.802],[-.3815,.755,.804],[-.379,.808,.827],[-.376,.84,.878],[-.374,.846,.95],
    [-.373,.844,1.05],[-.372,.832,1.13],[-.369,.804,1.182],[-.367,.783,1.21]],.0265,46,16)
  joint(b,-.3815,.712,.802,.0265,.044,'y');joint(b,-.374,.8455,1.0,.0265)
  for(const z of [.92,1.075])b.ring(spun,[-.374,.8455-.0016*(z>1),z],.0265,.0022,'z',22)
  // Relief valve, open when the throttle snaps shut.
  b.cyl(spun,[-.366,.876,.93],.011,.028,'y',14)
  b.cyl(gold,[-.366,.899,.93],.021,.028,'y',22);b.cyl(enamel,[-.366,.915,.93],.0175,.006,'y',22)
  b.cyl(casting,[-.342,.892,.93],.0115,.03,'x',14)
  b.pipe(silicone,[[-.366,.917,.93],[-.33,.936,.915],[-.14,.872,.99],[.12,.838,1.02],[.255,.806,.965]],.0038,34,7)
  // Cooled air comes back on the other side to the throttle.
  b.pipe(welded,[[.367,.783,1.21],[.366,.79,1.165],[.352,.789,1.118],[.315,.77,1.08],[.284,.757,1.058],[.268,.752,1.034]],.0275,30,16)
  joint(b,.366,.79,1.168,.0275,.04)
}

// `cable` is the way of the throttle cable from the pulley to the cabin.
export function intake(b,cable=[[.337,.8,.75],[.342,.84,.6],[.347,.86,.563]]){
  const x=.262,y=.748
  b.box(welded,[x,y,.79],[.108,.094,.402],.036)
  for(const z of [.59,.99]){b.box(casting,[x,y,z],[.101,.087,.012],.01);b.ring(spun,[x,y,z],.034,.002,'z',20)}
  b.line(spun,seq(2,.6,.98).map(z=>[x+.0545,y-.003,z]),.0022,6,8)
  for(const z of cylinders){
    b.box(casting,[.138,.614,z],[.015,.058,.069],.006)
    b.pipe(welded,[[.138,.614,z],[.172,.62,z],[.206,.643,z],[.228,.681,z],[.238,.718,z]],.0205,20,14)
    b.ring(spun,[.237,.704,z],.0225,.0022,'y',18)
    // Injector, its clip and its wire. The rail holds all four down.
    const lean=-.72
    b.cyl(iron,[.171,.654,z],.0095,.034,[0,0,lean],12)
    b.cyl(gold,[.187,.672,z],.0105,.021,[0,0,lean],12)
    b.box(enamel,[.169,.681,z+.012],[.016,.019,.015],.003)
    b.pipe(lead,[[.166,.69,z+.013],[.152,.703,z+.03],[.158,.7,z+.055]],.0032,8,6)
  }
  b.cyl(gold,[.2,.689,mid],.0105,.385,'z',16)
  for(const z of [.612,.976])b.cyl(red,[.2,.689,z],.0125,.018,'z',6)
  b.cyl(spun,[.2,.689,.583],.0215,.024,'z',20);b.cyl(gold,[.2,.689,.566],.017,.012,'z',20)
  b.pipe(bright,[[.2,.689,.99],[.2,.676,1.02],[.172,.6,1.05],[.16,.5,1.04],[.2,.38,1.0]],.0055,22,8)
  b.pipe(lead,[[.158,.7,.62],[.157,.702,.8],[.158,.7,.99],[.196,.69,1.04],[.3,.64,1.06],[.392,.62,1.04]],.0065,34,8)
  // Throttle: one butterfly, its return spring and the cable.
  b.cyl(casting,[x+.003,.751,1.016],.0365,.044,'z',24)
  b.cyl(iron,[x+.003,.751,1.016],.0072,.1,'x',12)
  b.cyl(galvanised,[x+.052,.751,1.016],.021,.004,'x',18);b.rod(brass,[x+.054,.751,1.016],[x+.054,.773,1.004],.0032)
  b.box(enamel,[x-.049,.751,1.016],[.025,.034,.038],.004)
  b.pipe(graphite,[[x+.054,.773,1.004],[x+.062,.79,.93],...cable],.0036,26,6)
}

// Alternator low on the cold side, water pump and pipes at the seat back.
function accessories(b){
  const z=.545,ax=.206,ay=.517
  b.cyl(casting,[0,.626,.599],.062,.081,'z',22);b.cyl(iron,[0,.392,.599],.071,.074,'z')
  beltDrive(b,[[0,.376,.064],[0,.625,.053],[ax,ay,.035]],z)
  b.cyl(casting,[ax,ay,.638],.062,.13,'z',26);b.cyl(iron,[ax,ay,.648],.0625,.06,'z',26)
  for(let i=0;i<14;i++){
    const a=tau*i/14,p=r=>[ax+r*Math.cos(a),ay+r*Math.sin(a)]
    b.rod(galvanised,[...p(.062),.588],[...p(.062),.688],.004)
  }
  b.rod(iron,[.055,.642,.614],[ax,.582,.618],.012,7)
  b.pipe(red,[[ax,ay,.703],[ax*1.12,.505,.76],[ax*1.1,.44,.9],[.17,.42,1.1]],.0052,14,7)
  // Aluminium water pipes to the radiator in the nose go down behind the seats.
  b.cyl(casting,[-.012,.684,.576],.03,.034,'z',20)
  b.pipe(rubber,[[-.012,.69,.572],[-.05,.704,.552],[-.13,.688,.547],[-.196,.6,.546],[-.226,.47,.543]],.0195,22,12)
  b.pipe(welded,[[-.224,.482,.543],[-.234,.39,.54],[-.25,.318,.533]],.0175,10,12)
  b.pipe(rubber,[[.058,.43,.583],[.13,.41,.552],[.196,.375,.545],[.236,.35,.54]],.0195,14,12)
  b.pipe(welded,[[.23,.355,.54],[.246,.33,.537],[.25,.305,.533]],.0175,8,12)
  for(const p of [[-.226,.474,.543],[.234,.351,.54]])b.ring(bright,p,.0205,.0025,'y',18)
}

// Cold air through the scoop ahead of the left wheel, a boxed filter, a hose.
// Bolted to the car, not to the engine.
export function airbox(b){
  const [x,y,z]=[-.6,.6,.625],w=[.2,.2,.13]
  b.box(welded,[x,y,z],w,.014)
  b.box(graphite,[x,y+.052,z],[w[0]+.008,.008,w[2]+.008],.002)
  for(const d of sides){
    b.box(bright,[x+d*.055,y+.05,z+.069],[.014,.045,.007],.002)
    b.rod(bright,[x+d*.062,y+.072,z+.07],[x+d*.048,y+.072,z+.07],.0025)
  }
  b.ribs(x,y-.03,z,w[0]+.004,.06,w[2]+.004,6,0,welded)
  b.pipe(rubber,[[-.5,.635,.625],[-.45,.644,.625],[-.39,.652,.632],[-.34,.655,.665],[-.3185,.655,.72],[-.318,.655,.764]],.0375,26,16)
  for(let i=0;i<9;i++)b.ring(silicone,[-.485+.0125*i,.637+.0018*i,.625],.0375,.0034,'x',18)
  b.cyl(bright,[-.318,.655,.752],.0405,.009,'z',24);b.cyl(cavity,[-.692,.545,.625],.045,.012,'x',22)
  b.pipe(silicone,[[-.69,.545,.625],[-.73,.53,.62]],.044,6,16)
}

export function maxiEngine(b){
  manifold(b)
  turbocharger(b)
  wastegate(b)
  boostPipes(b)
  intake(b)
  accessories(b)
}

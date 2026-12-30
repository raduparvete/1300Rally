import {foundry,alloy,iron,galvanised,graphite,rubber,cavity} from '../dacia1300/machining.js'
import {spare,serviceTools} from './luggage.js'
import {pressSamples} from '../../sheetMetal.js'
import {recovery} from '../raid/load.js'

const sides=[-1,1]

// The Fierar keeps a second, accessible spare on a removable tray.
// Allow room for the tub bulges, cage feet and tailgate hardware. All of
// the gear is tied to the floor, independently of the detachable gate.
function pack(b,m,compact,entry){
  const x=0,z=1.433
  const pad=.709
  for(const s of sides)b.box(m.steel,[s*.34,.696,1.437],[.037,.039,1.398],.005)
  b.box(m.rubber,[x,pad,z],[.954,.016,.844],.006)
  spare(b,m,x,pad+.014,z,.315,compact,entry)
  serviceTools(b,m,-.405,pad+.019,z,true)
  for(const s of sides){
    b.box(m.slats,[s*.399,.718,z],[.158,.02,.517],.009)
    b.box(m.steel,[s*.476,.726,z],[.021,.036,.773],.005)
    for(const d of sides)b.cyl(m.trim,[s*.476,.747,z+d*.33],.009,.008,'y',6)
  }

  // A low cantilever toolbox. The lid's folding handle clears the rear
  // window even at full suspension bump. Contrasting clips show its scale.
  const c=.879
  b.box(m.rubber,[0,.724,c],[.951,.037,.303],.012)
  b.box(m.stripe,[0,.839,c],[.93,.222,.313],.028)
  b.box(m.slats,[0,.931,c],[.939,.024,.319],.009)
  b.box(m.stripe,[0,.969,c],[.951,.067,.331],.018)
  for(const d of sides){
    const l=d*.323
    b.box(m.steel,[l,.924,c+.163],[.095,.148,.014],.004)
    b.box(m.trim,[l,.951,c+.178],[.073,.043,.018],.004)
    b.box(m.trim,[l,.903,c+.186],[.046,.072,.018],.006,[-.11,0,0])
    b.cyl(m.slats,[l,.934,c+.192],.009,.074,'x',9)
    b.box(m.trim,[d*.129,1.008,c],[.048,.013,.067],.004)
    b.box(m.stripe,[0,1.004,c+d*.119],[.853,.011,.021],.005)
    b.box(m.slats,[d*.385,1.004,c],[.048,.012,.311],.004)
    b.box(m.slats,[d*.385,.858,c+.167],[.048,.293,.016],.004)
  }
  b.line(m.trim,[[-.128,1.014,c],[-.103,1.051,c],[0,1.054,c],[.103,1.051,c],[.128,1.014,c]],.009,7,18)
  b.cyl(m.rubber,[0,1.055,c],.016,.164,'x',11)
  b.box(m.red,[0,.843,c+.158],[.263,.059,.006],.003)
  b.box(m.trim,[0,.843,c+.162],[.224,.022,.005],.002)

  // A steel high-lift jack locked crosswise behind the tyre. Keep the
  // ratchet, saddle and holes legible from a low trailing camera.
  b.box(m.rubber,[0,.71,2.033],[1.139,.015,.235],.006)
  for(const s of sides){
    b.box(m.steel,[s*.385,.748,2.02],[.079,.088,.184],.009)
    b.box(m.trim,[s*.385,.798,2.02],[.039,.021,.185],.004)
  }
  b.box(m.steel,[0,.809,1.994],[1.013,.044,.063],.005)
  for(const s of sides)b.box(m.trim,[0,.821,1.994+s*.031],[1.034,.03,.008],.002)
  if(!compact)for(let i=-8;i<14;i++)b.cyl(m.grille,[i*.035,.832,1.994],.0105,.003,'y',8)
  b.box(m.red,[-.502,.822,2.015],[.03,.187,.219],.009)
  b.box(m.red,[-.343,.815,2.015],[.121,.122,.144],.018)
  b.box(m.red,[-.309,.861,1.948],[.125,.036,.122],.006)
  b.cyl(m.steel,[-.313,.832,2.093],.025,.036,'z',9)
  b.cyl(m.red,[.057,.828,2.084],.017,.787,'x',12)
  b.cyl(m.rubber,[.343,.828,2.084],.023,.184,'x',11)
  for(const v of [-.208,.241])b.box(m.slats,[v,.831,2.035],[.034,.076,.163],.008)
}

// Mount the service gear as one stiff tray. Sample the crushed ribs in
// rest coordinates, just like the detached panels. Let the tray ride up
// the folds and slip towards the cab until it hits its forward stops.
function seatTray(tray,raid){
  const pivot=raid?1.778:.704,deck=.705,frontStop=raid?.061:.119
  const rails=[]
  for(let z=pivot;z<=2.44;z+=.07){
    for(let i=-7;i<=7;i++)rails.push(.072*i,deck,z)
  }
  let history
  return condition=>{
    const hits=condition?.strikes
    if(history===hits)return
    history=hits
    tray.rotation.x=0
    tray.position.set(0,0,0)
    if(!hits?.length)return
    const floor=pressSamples(rails,hits,1)
    let compression=0
    for(let i=2;i<floor.length;i+=3)compression=Math.max(compression,rails[i]-floor[i])
    const slide=Math.min(frontStop,Math.max(0,compression-(raid?.066:.091)))
    let slope=0,lift=0
    for(let i=0;i<floor.length;i+=3){
      const z=floor[i+2]+slide
      if(z<pivot-.08||z>2.19)continue
      const rise=floor[i+1]-deck
      slope=Math.min(.18,Math.max(slope,rise/Math.max(.26,z-pivot)))
    }
    for(let i=0;i<floor.length;i+=3){
      const z=floor[i+2]+slide
      if(z<pivot-.08||z>2.19)continue
      lift=Math.max(lift,floor[i+1]-deck-slope*(z-pivot))
    }
    const a=tray.rotation.x=-Math.atan(slope)
    tray.position.set(0,deck*(1-Math.cos(a))+pivot*Math.sin(a)+lift,
      pivot*(1-Math.cos(a))-deck*Math.sin(a)-slide)
  }
}

export function serviceBed(shell,m,compactBatch,entry){
  const name=m.raid?'Vulcan recovery tray':'Fierar service tray'
  const gear=compactBatch?compactBatch(name,m):foundry(name)
  const finish=compactBatch?m:{
    rim:alloy(m.rim.color,.38,.38),steel:iron,trim:galvanised,rubber,slats:graphite,
    grille:cavity,stripe:alloy(m.stripe.color,.34,.19),red:alloy(m.red.color,.52,.06)
  }
  if(m.raid)recovery(gear,finish,!!compactBatch)
  else pack(gear,finish,!!compactBatch,entry)
  const tray=compactBatch?gear.finish():gear.finish(.94,1)
  shell.add(tray)
  return seatTray(tray,m.raid)
}

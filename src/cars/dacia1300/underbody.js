import {tank} from '../../mass.js'
import {runningChassis} from '../coachworks/floors.js'
import {shellFor} from '../coachworks/profiles.js'
import {exhaustLayout} from '../../exhaustDamage.js'
import {seq,clamp,smooth,mix,tau} from './extSurface.js'
import {loganFloor} from '../logan/under.js'
import {maxiFloor} from '../wild/maxi/floor.js'
import {lupExhaust,lupTunnel,shaftHump,shaftTunnel} from '../wild/lup/floor.js'
import {foundry,alloy,iron,bright,rubber,galvanised,casting,graphite,brass,baked,enamel,cavity} from './machining.js'

// Looking forwards from behind, the exhaust passes to the left of the tank.
// All coordinates are body metres. The journals and spring cups are the
// inboard attachment points used by the articulated suspension.
const pressed=alloy(0x45403a,.64,.28),shellac=alloy(0x211e1a,.72,.07)
const fuelLine=alloy(0x937961,.45,.52)
const sides=[-1,1]
const bump=(x,w)=>1-smooth(Math.abs(x)/w)

function stampFloor(b,paint,shafts){
  // Continuous corrugations between the sills with shallow swages around
  // the seat bases and a narrow, deep arch over the shift rod and pipe.
  const profile=(x,z)=>{
    const a=Math.abs(x)
    const tunnel=shafts?shaftTunnel(a,z):smooth((.154-a)/.080)
    const reach=smooth((.80-Math.abs(z))/.15)
    const pan=smooth((a-.176)/.035)*smooth((.588-a)/.038)
    const stiffener=Math.cos((a-.238)*61)
    const depth=reach*pan*(1-.83*bump(z-.09,.082))
    const ribs=depth*(.012+.012*smooth((stiffener+.42)/1.12))
    return .246+.092*tunnel+.014*pan-ribs+.062*smooth((-z-.58)/.28)+.098*smooth((z-.58)/.32)
  }
  // The wheelhouse returns at ±.8715 m. Tuck both outboard corners
  // behind it, keeping the tunnel and pedal well at full length. The
  // bulkhead used to stick into the arch above the flap on a side hit.
  const relieve=(x,z)=>{
    const out=smooth((Math.abs(x)-.322)/.099)
    return z+out*(.081*smooth((-z-.68)/.228)-.079*smooth((z-.68)/.232))
  }
  const ends=seq(66,-.899,.912)
  b.grid(paint,140,ends,(u,z)=>{
    const x=(u-.5)*1.414
    return [x,profile(x,z),relieve(x,z)]
  })
  b.grid(paint,22,[[-.91,.307],[-.834,.326],[-.798,.406],[-.681,.528],[-.659,.701]],(u,[z,y])=>{
    const x=(u-.5)*1.15
    return [x,y,relieve(x,z)]
  })
  const boot=shafts?.463:.456
  b.grid(paint,shafts?46:22,[[.878,.334],[.943,.408],[1.013,boot],[1.338,boot],[1.453,.416],
    [1.667,.402],[1.812,.392],[1.913,.386],[1.973,.383],[2.035,.382],[2.068,.43]],
    (u,[z,y])=>{
      const x=(u-.5)*(.824+.196*smooth((z-1.597)/.21))
      return [x,shafts?shaftHump(x,y,z):y,z]
    })
  for(const s of sides){
    // Outriggers and welded flange on the sill.
    b.box(shellac,[s*.669,.294,.004],[.136,.098,1.683],.012)
    b.box(paint,[s*.676,.244,.004],[.084,.018,1.686],.006)
    b.box(pressed,[s*.709,.234,.007],[.005,.028,1.665])
    for(const z of [-.657,.652]){
      b.box(pressed,[s*.666,.226,z],[.092,.027,.063],.005)
      b.cyl(cavity,[s*.666,.212,z],.016,.002)
    }
    const railPath=[[-1.913,.363],[-1.866,.281],[-1.81,.247],[-1.642,.241],[-1.414,.232],[-.853,.232],
      [-.68,.207],[-.49,.207],[.556,.208],[.671,.225],[.917,.326],[1.02,shafts?.382:.37],[1.158,shafts?.41:.398],
      [1.341,shafts?.403:.388],[1.489,.334],[1.796,.315],[1.935,.333],[2.064,.355]]
    const section=[[-.064,.072],[-.048,.072],[-.042,.059],[-.039,.012],[-.033,.001],
      [.033,.001],[.039,.012],[.042,.059],[.048,.072],[.064,.072]]
    const railX=z=>.388+.041*smooth((z+.87)/.22)-.047*smooth((z-.7)/.235)
    b.grid(pressed,section,railPath,([x,y],[z,h])=>[s*(railX(z)+x),h+y,z])
    for(const z of [-1.65,-1.03,-.33,.061,.428,1.668,1.858]){
      const y=z>1.3?.316+.037*smooth((z-1.796)/.36):z<-.91?.232:.207
      b.cyl(cavity,[s*railX(z),y,z],.012,.003,'y',10)
    }
    // Rear arm brackets, floor plugs and brake pipe clips.
    b.box(iron,[s*.432,.24,.658],[.123,.094,.153],.009)
    b.cyl(graphite,[s*.432,.225,.651],.038,.133,'x',16)
    b.bolt([s*.501,.225,.651],.014,'x',bright,true)
    for(const [x,z] of [[.263,-.338],[.554,.259],[.219,.411]]){
      const y=profile(x,z)
      b.cyl(shellac,[s*x,y,z],.032,.016,'y',18)
      b.cyl(rubber,[s*x,y-.008,z],.025,.004,'y',16)
    }
    for(const z of [-.531,.079,.541]){
      b.box(paint,[s*.284,z<-.52?.244:.241,z],[.273,.043,.049],.008)
      for(const x of [.186,.362])b.bolt([s*x,.218,z],.008,'y',iron,true)
    }
    // Spring seats are circular stampings underneath the boot floor.
    b.cyl(graphite,[s*.454,.465,1.21],.101,.073,'y',21,.086)
    b.cyl(iron,[s*.454,.432,1.21],.09,.018,'y',21)
    b.sleeve(rubber,s*.454,1.21,.364,.43,.031,10)
    b.box(graphite,[s*.382,.27,-1.23],[.087,.078,.412],.018)
    b.cyl(rubber,[s*.347,.246,-1.22],.025,.328,'z')
  }
  for(const [z,y,w] of [[-.837,.258,.882],[.765,.287,.825],[1.435,.36,.83],[-1.786,.259,.84]]){
    // The propeller shaft of a 4×4 needs the middle of the one behind the seats.
    if(shafts&&z===.765)for(const s of sides)b.box(pressed,[s*(w*.25+.065),y,z],[w*.5-.13,.078,.074],.012)
    else b.box(pressed,[0,y,z],[w,.078,.074],.012)
    for(const s of sides)b.bolt([.363*s,y-.04,z],.009,'y',galvanised,true)
  }
  for(const h of [-1,0,1]){
    const x=.539+.016*h
    b.pipe(h===-1?fuelLine:galvanised,[[.307,.415,-1.48],[.34,.283,-.906],[x,.237,-.638],
      [x,.219,-.505],[x,.216,.512],[x,.246,.701],[.379,.319,.814],[.29,.392,1.098],[.294,.405,1.48]],.0033,32,5)
  }
  for(const z of [-.453,-.013,.378])b.box(iron,[.539,.213,z],[.066,.008,.021],.003)
  if(shafts)return lupTunnel(b)
  // Handbrake equaliser and Bowden sheaths.
  b.box(iron,[0,.299,.396],[.224,.022,.035],.005)
  b.rod(galvanised,[0,.299,.096],[0,.299,.457],.006)
  for(const s of sides)b.pipe(rubber,[[s*.089,.299,.408],[s*.14,.249,.55],[s*.271,.226,.656],
    [s*.336,.261,.759],[s*.557,.306,1.22]],.006,18,6)
}

function fuelSystem(b,entry){
  const {y,z}=tank
  const tankPaint=alloy(0x282728,.412,.45)
  const d=.583,w=.69
  b.box(tankPaint,[0,y,z],[w,.193,d],.057)
  b.box(iron,[0,y+.031,z],[w+.025,.014,d+.023],.007)
  for(let i=0;i<5;i++){
    const x=(i-2)*.116
    b.box(tankPaint,[x,y-.091,z],[.045,.031,d-.099],.014)
    for(const k of sides)b.bolt([x,y+.029,z+(d*.5+.005)*k],.006,'y',iron)
  }
  for(const s of sides){
    const x=.182*s
    const strap=[[-.338,.041],[-.312,.041],[-.278,-.055],[-.244,-.092],[-.216,-.102],[.216,-.102],
      [.244,-.092],[.278,-.055],[.312,.041],[.338,.041]]
    b.grid(galvanised,1,strap,(u,[dz,dy])=>[x+(u-.5)*.032,y+dy,z+dz])
    for(const k of sides)b.bolt([x,y+.037,z+.321*k],.009,'y',galvanised,true)
  }
  b.cyl(graphite,[.054,.211,1.843],.026,.018)
  b.bolt([.054,.202,1.843],.011,'y',brass)
  // The estate's filler runs up behind the left-hand trim, clear of the hatch.
  if(entry?.estate){
    b.pipe(galvanised,[[-.309,.343,1.825],[-.387,.383,1.835],[-.592,.429,1.836],
      [-.666,.477,1.838],[-.69,.662,1.852],[-.748,.764,1.858]],.026,21,12)
    b.pipe(rubber,[[-.308,.342,1.825],[-.388,.383,1.835],[-.404,.391,1.835]],.031,8,12)
    return
  }
  // The neck meets the inside of the filler cup, behind the swept outer
  // panel. The Sport's shorter boot also moves the cap closer to centre.
  const coupe=entry?.family==='sport',x=coupe?.247:.289
  b.pipe(rubber,[[.256,.317,1.934],[x,.363,2.014],[x,.498,2.05],
    [x,.554,2.078],[x,coupe?.567:.584,coupe?2.105:2.127]],.027,19,12)
}

function exhaust(b,sport){
  const tail=alloy(0xb2aba1,.43,.81),r=sport?.024:.019
  // Match the front collector to the exhaust manifold in the open bay.
  const x=sport?-.231:.235
  b.pipe(baked,[[x,.451,-1.42],[x,.371,-1.308],[x,.286,-1.208],
    [x,.205,-1.082],[x*.86,.212,-.865],[x*.55,.248,-.714],[.032,.26,-.565],[.022,.259,-.072]],r,36)
  b.cyl(casting,[.022,.255,-.31],.055,.43,'z',24)
  for(const z of [-.531,-.086]){
    b.cyl(galvanised,[.022,.255,z],.058,.01,'z',24)
    b.cyl(casting,[.022,.255,z],.03,.026,'z')
  }
  b.pipe(tail,[[.022,.254,-.09],[.023,.246,.104],[.024,.237,.371],[-.087,.223,.585],[-.224,.211,.794],
    [-.283,.304,1.01],[-.329,.366,1.213],[-.303,.314,1.409]],r,41,12)
  // Fixed end of the ball joint and rubber isolators. The entire outlet
  // and silencer are suspended from here by fitExhaust.
  b.blob(iron,[-.303,.314,1.409],[r+.008,r+.008,r+.01])
  b.ring(galvanised,[-.303,.314,1.409],r+.009,.003,'z')
  for(const z of [1.684,2.015]){
    b.box(rubber,[-.578,.369,z],[.028,.084,.03],.013)
    b.cyl(iron,[-.578,.394,z],.007,.054,'x',10)
  }
}

function transaxle(b,sport){
  // The box extends behind the longitudinal motor. Ribs run down from the
  // bellhousing into the differential at the front axle line.
  const section=[[-1.39,.13],[-1.369,.154],[-1.355,.155],[-1.35,.151],[-1.285,.136],
    [-1.23,.131],[-1.179,.122],[-1.154,.093],[-1.01,.087],[-.82,.076],[-.774,.056],[-.71,.045]]
  const gearbox=(u,[z,r])=>[Math.cos(tau*u)*r,.32+Math.sin(tau*u)*r,z+(sport?.07*smooth((z+1.179)/.32):0)]
  b.grid(casting,26,section,gearbox)
  for(const [z,r] of section.slice(1,-1))b.cyl(casting,[0,.32,gearbox(0,[z,r])[2]],r+.004,.008,'z',22)
  for(let i=0;i<13;i++)b.line(casting,section.map(k=>gearbox(i/13,k)),.005,5,16)
  const long=sport&&sport!=='shafts'
  b.box(casting,[0,.32,long?-1.003:-1.042],[.021,.17,long?.92:.76],.01)
  b.cyl(iron,[0,.32,sport?-.639:-.71],.056,.054,'z',12)
  if(sport!=='51C'&&sport!=='shafts'){
    b.rod(graphite,[0,.312,-.727],[-.028,.303,.094],.013)
    // A leather gaiter protects the rod as it enters the transmission tunnel.
    for(let n=0;n<6;n++)b.cyl(graphite,[-.025,.302,-.019+n*.021],.024+n*.003,.017,'z',14)
  }
  b.cyl(iron,[0,.297,-1.22],.104,.303,'x',18)
  b.cyl(casting,[0,.297,-1.22],.086,.329,'x',18)
  for(const s of sides){
    for(let i=0;i<6;i++)b.bolt([s*.166,.297+.067*Math.sin(tau*i/6),-1.22+.067*Math.cos(tau*i/6)],.008,'x',iron)
    b.cyl(graphite,[.173*s,.297,-1.22],.052,.048,'x',18)
    for(const z of [-1.329,-1.275,-1.114,-1.021,-.927,-.836])b.bolt([.015*s,z< -1.26?.195:.237,z],.007,'y',iron)
  }
  // Sump and flange under the engine, below the cast-iron block.
  b.box(iron,[0,.377,-1.568],[.276,.216,.409],.019)
  b.box(enamel,[0,.265,-1.572],[.305,.026,.419],.011)
  b.box(enamel,[0,.225,-1.57],[.252,.135,.38],.035)
  for(const s of sides)for(let i=0;i<7;i++)b.bolt([s*.14,.248,-1.736+i*.055],.007,'y',galvanised)
  b.bolt([.065,.158,-1.505],.014,'y',brass,true)
  for(let i=0;i<4;i++)b.box(graphite,[(i-1.5)*.04,.159,-1.606],[.012,.01,.217],.005)
  // Bolt-on ventilated sump guard on the gravel car.
  if(sport==='r100'){
    const guard=[[-1.858,.25],[-1.734,.153],[-1.611,.143],[-1.244,.146],[-1.144,.202]]
    b.grid(galvanised,8,guard,(u,[z,h])=>[(u-.5)*.653,h+.024*((u-.5)*2)**8,z])
    for(let i=0;i<8;i++){
      const x=.071*(i-3.5)
      b.box(iron,[x,.211,-1.812],[.041,.006,.071],.002,[.665,0,0])
      b.box(iron,[x,.142,-1.482],[.007,.006,.246])
    }
    for(const s of sides)for(const z of [-1.684,-1.264])b.bolt([.27*s,.147,z],.012,'y',bright,true)
  }
}

export function runningFloor(entry){
  const p=shellFor(entry)
  if(p?.logan)return loganFloor(entry)
  if(p?.wild==='maxi')return maxiFloor(entry,p,transaxle)
  if(p?.ims){
    const b=foundry('M461 ladder chassis and transfer case',.093)
    for(const s of sides){
      b.box(iron,[s*.338,.427,0],[.098,.135,3.32],.015)
      for(const z of [-1.54,-.445,.477,1.626]){
        b.box(graphite,[s*.345,.451,z],[.126,.148,.083],.007)
        b.bolt([s*.41,.435,z],.015,'x')
      }
      b.box(rubber,[s*.655,.369,1.613],[.306,.331,.032],.009)
    }
    for(const z of [-1.654,-.613,.013,.539,1.684])
      b.box(iron,[0,.422,z],[.696,.096,.098],.014)
    b.box(graphite,[0,.476,-1.118],[.473,.302,.726],.033)
    b.box(casting,[0,.388,-.431],[.342,.207,.459],.044)
    b.cyl(iron,[0,.385,-.81],.074,.716,'z')
    b.box(pressed,[0,.44,.681],[.546,.202,.542],.034)
    b.pipe(iron,[[-.207,.609,-1.29],[-.26,.344,-.728],[-.258,.323,.284],[-.303,.431,.818],[-.303,.431,1.095]],.025)
    return b.finish(.76,-1)
  }
  if(p?.pickup||p?.eleven)return runningChassis(entry,p,transaxle)
  const lup=entry?.wild==='lup'
  const b=foundry(lup?'Lup floor, tank, exhaust and transaxle':'Pressed floor, tank, exhaust and transaxle',.103)
  const colour=alloy(entry?.colour||'#efe2ce',.65,.21)
  const sport=entry?.works&&(entry.gordini?'gordini':'r100')
  stampFloor(b,colour,lup)
  fuelSystem(b,entry)
  if(lup)lupExhaust(b,exhaustLayout(entry))
  else exhaust(b,sport)
  transaxle(b,lup?'shafts':sport)
  const floor=b.finish((x,y,z)=>mix(.96,.35,smooth((y-.18)/.21))*(.88+.12*clamp(Math.abs(x)*2.1)),-1)
  if(entry?.family==='sport'){
    const a=floor.geometry.attributes.position
    for(let i=0;i<a.count;i++){
      // Hubs move in by 100 mm at each end. Take the 200 mm out of the
      // straight floor and the last few millimetres out of the boot.
      const z=a.getZ(i),tail=Math.max(0,z-1.31)
      a.setZ(i,z-.1005*clamp(z/.82)+.1005*clamp(-z/.82)-.046*tail)
      // The boot floor of the shorter body kicks up behind the axle.
      a.setY(i,a.getY(i)+.062*smooth((z-1.27)/.21))
    }
    floor.geometry.computeVertexNormals()
    floor.geometry.computeBoundingBox()
    floor.geometry.computeBoundingSphere()
  }
  return floor
}

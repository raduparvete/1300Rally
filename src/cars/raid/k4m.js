import {tau,mix} from '../dacia1300/extSurface.js'
import {alloy,casting,iron,bright,rubber,graphite,galvanised,brass,enamel,red,baked,cavity} from '../dacia1300/machining.js'

// Longitudinal installation designed for the rally conversion. The
// crank centre stays on the 1304 gearbox input shaft. All stations here
// use the engine bench datum in motor.js, ahead of the cab transform.
const centres=[-1.68,-1.59,-1.5,-1.41]
const mid=-1.545
const ox=alloy(0x474947,.592,.51),yellow=alloy(0xf4b514,.369,.05)
const al=alloy(0xb8b7b2,.441,.687),hose=alloy(0x15296d,.42,.019)
const moly=alloy(0x999995,.579,.615),steel=alloy(0x9e8776,.436,.71)
const gold=alloy(0xd0a76e,.41,.69),lead=alloy(0x202021,.8,.036)

export function twinCam(b){
  b.box(ox,[0,.466,mid],[.214,.22,.388],.017)
  for(const z of centres)b.cyl(iron,[0,.49,z],.081,.19,'y',14)
  b.box(iron,[0,.565,mid],[.243,.016,.41],.004)
  b.box(casting,[0,.613,mid],[.275,.091,.41],.014)
  b.ribs(0,.616,mid,.282,.052,.377,9,2,al)
  b.box(graphite,[0,.665,mid],[.277,.011,.414],.004)
  b.box(moly,[0,.678,mid],[.291,.021,.416],.006)
  b.box(casting,[0,.694,mid],[.262,.036,.401],.016)
  b.box(cavity,[0,.705,mid],[.083,.014,.386],.008)
  for(const s of [-1,1]){
    b.box(moly,[s*.077,.707,mid],[.099,.044,.409],.019)
    b.cyl(moly,[s*.076,.69,-1.338],.037,.028,'z',22)
    b.cyl(graphite,[s*.076,.69,-1.323],.029,.005,'z',18)
    b.box(iron,[s*.165,.451,-1.564],[.151,.049,.12],.011,[0,0,-s*.226])
    b.cyl(rubber,[s*.219,.425,-1.559],.035,.056,'y',12)
    b.bolt([s*.219,.47,-1.56],.012,'y',galvanised,true)
    for(let i=0;i<5;i++){
      const z=mid+(i-2)*.091
      b.bolt([s*.137,.693,z],.007,'y',bright,true)
      b.bolt([s*.115,.54,z],.009,'x',galvanised)
      b.box(al,[s*.071,.73,z],[.079,.004,.004])
    }
    // Backplate, scalloped upper belt cover and twin cam end caps.
    const cx=s*.071
    b.cyl(moly,[cx,.683,-1.752],.072,.053,'z',24)
    b.cyl(iron,[cx,.683,-1.781],.063,.008,'z',24)
    b.ring(moly,[cx,.683,-1.784],.034,.006,'z')
    b.bolt([cx,.683,-1.792],.014,'z',bright,true)
  }
  b.box(graphite,[0,.588,-1.756],[.194,.244,.056],.021)
  b.box(al,[0,.687,-1.748],[.124,.116,.048],.012)
  b.bolt([0,.751,-1.742],.007,'y',galvanised)
  b.cyl(graphite,[-.144,.49,-1.537],.041,.081,'x',20)
  b.cyl(casting,[-.118,.49,-1.537],.049,.021,'x',18)
  b.cyl(iron,[-.146,.421,-1.272],.051,.222,'z',18)
  b.cyl(casting,[-.146,.421,-1.189],.056,.042,'z')
  b.cyl(graphite,[-.174,.472,-1.273],.027,.149,'z')
  b.bolt([-.174,.464,-1.193],.009,'z',brass)
}

export function loom(b,dipstick=true){
  // One pencil coil and plug per cylinder. The harness returns to a
  // sealed multipin connector on the scuttle, beside the battery.
  for(const z of centres){
    b.cyl(rubber,[0,.715,z],.023,.035,'y',14)
    b.box(enamel,[.008,.734,z],[.061,.024,.036],.008)
    b.box(graphite,[.046,.737,z],[.022,.019,.027],.004)
    b.pipe(lead,[[.048,.736,z],[.075,.74,z],[.106,.738,z+.023]],.005,9,6)
    b.bolt([.027,.749,z+.011],.0045)
  }
  b.pipe(rubber,[[.101,.738,-1.676],[.111,.735,-1.504],[.103,.74,-1.324],
    [.148,.644,-1.216],[.189,.604,-1.069],[.282,.708,-1.045]],.009,35,7)
  b.box(graphite,[.273,.714,-1.088],[.071,.056,.084],.004)
  b.box(iron,[.273,.735,-1.099],[.063,.028,.019],.003)
  for(const z of [-1.593,-1.433,-1.337])b.cyl(graphite,[.105,.736,z],.013,.018,'z',10)
  const x=.094,z=-1.71
  b.sleeve(graphite,x,z,.717,.754,.033)
  b.sleeve(yellow,x,z,.751,.77,.033,24)
  b.box(yellow,[x,.771,z],[.062,.013,.022],.005,[0,.36,0])
  for(let i=0;i<12;i++){
    const a=tau*i/12
    b.cyl(yellow,[x+.032*Math.sin(a),.76,z+.032*Math.cos(a)],.003,.015,'y',6)
  }
  if(!dipstick)return
  b.pipe(bright,[[-.128,.448,-1.454],[-.165,.558,-1.447],[-.25,.643,-1.506],[-.25,.745,-1.56]],.006,16,6)
  b.cyl(yellow,[-.25,.746,-1.56],.008,.025,'y',9)
  b.ring(yellow,[-.25,.773,-1.56],.019,.005,'z',16)
}

// Cast runners and their thinner parting seams use the same path. The
// gallery underneath runs along the injectors on the inlet side.
function manifold(b){
  b.box(al,[-.144,.624,mid],[.023,.074,.377],.009)
  b.cyl(gold,[-.183,.689,mid],.012,.394,'z',14)
  for(const z of centres){
    const path=[[-.141,.621,z],[-.186,.635,z],[-.202,.68,z],[-.189,.744,z],
      [-.147,.776,z],[-.083,.785,z],[-.031,.784,z],[.017,.781,z]]
    b.pipe(al,path,.029,22,14)
    b.pipe(moly,path.map(([x,y,d],i)=>[x-.021*(i<4),y+.029*(i>=4),d]),.0028,19,6)
    b.cyl(iron,[-.168,.676,z],.011,.053,[0,0,.737],10)
    b.cyl(hose,[-.191,.694,z],.012,.021,[0,0,.737],10)
    b.pipe(lead,[[-.19,.695,z],[-.197,.712,z+.023],[-.218,.703,z+.026]],.0033,10,5)
    b.bolt([-.149,.662,z+.028],.006)
  }
  b.pipe(lead,[[-.217,.699,-1.657],[-.222,.702,-1.461],[-.216,.661,-1.315],[-.19,.573,-1.15]],.0054,13,6)
  // The shortened common collector leaves the oil filler accessible.
  b.box(al,[.048,.784,-1.529],[.129,.071,.29],.024)
  b.box(casting,[.011,.785,-1.66],[.061,.059,.127],.017)
  for(const z of [-1.635,-1.575,-1.52,-1.472,-1.427]){
    b.box(al,[.107,.781,z],[.018,.06,.008],.004)
  }
  b.cyl(moly,[.061,.783,-1.371],.042,.059,'z',22)
  b.ring(bright,[.061,.783,-1.351],.043,.003,'z',16)
  b.box(graphite,[.114,.781,-1.369],[.052,.049,.079],.009)
  b.box(rubber,[.144,.781,-1.354],[.016,.031,.042],.004)
  b.pipe(lead,[[.146,.791,-1.352],[.18,.79,-1.34],[.176,.686,-1.195],[.26,.734,-1.107]],.005)
  b.box(graphite,[.05,.82,-1.524],[.082,.006,.202],.003)
  // Relief characters on a dark insert, seen from the driver's side.
  const strokes=[
    [[-.3,-.93],[-.53,-.76],[.54,-.76]],[[.5,-.88],[.5,-.62]],
    [[-.51,-.153],[-.53,-.41],[-.41,-.49],[.402,-.49],[.53,-.42],[.53,-.188],[.406,-.135],
      [.079,-.135],[-.02,-.209],[-.02,-.485]],
    [[-.52,.075],[.53,.32],[-.52,.564]]
  ]
  for(const pts of strokes)for(let i=1;i<pts.length;i++){
    const at=([u,v])=>[.049-.047*u,.824,-1.51+.083*v]
    b.rod(bright,at(pts[i-1]),at(pts[i]),.00275,6)
  }
  for(const h of [-.018,-.003,.012])b.box(red,[.049,.825,-1.449+h],[.05,.003,.008])
}

export function induction(b){
  // Reinforced intake elbow behind the cylinder head and two sprung
  // clips on the service side of the panel filter.
  b.pipe(rubber,[[.061,.783,-1.349],[.061,.783,-1.313],[.015,.782,-1.27],
    [-.057,.778,-1.267],[-.159,.77,-1.269],[-.211,.765,-1.288],[-.225,.758,-1.319]],.038,22,12)
  for(const x of [-.142,-.039])b.cyl(bright,[x,.774,-1.268],.04,.011,'x',15)
  for(let i=0;i<8;i++){
    const x=-.053-.011*i
    b.ring(graphite,[x,.781+.079*x,-1.268],.038,.0027,'x',14)
  }
  b.cyl(hose,[.061,.783,-1.336],.041,.029,'z',17)
  b.box(rubber,[-.299,.668,-1.37],[.184,.149,.209],.023)
  b.box(iron,[-.299,.725,-1.37],[.194,.01,.217],.005)
  b.box(enamel,[-.299,.751,-1.37],[.19,.05,.214],.015)
  for(let i=0;i<8;i++){
    const x=-.376+.021*i
    b.box(graphite,[x,.778,-1.37],[.011,.008,.176],.003)
  }
  for(const z of [-1.433,-1.317]){
    b.box(galvanised,[-.397,.729,z],[.008,.052,.021],.003)
    b.bolt([-.384,.769,z],.005,'y',bright)
  }
  const snorkel=[[-.31,.688,-1.45],[-.325,.675,-1.517],[-.331,.671,-1.627],
    [-.345,.668,-1.731],[-.373,.644,-1.815],[-.38,.643,-1.873]]
  b.pipe(lead,snorkel,.043,28,12)
  for(let i=0;i<=12;i++){
    const z=-1.52-.014*i
    b.ring(graphite,[-.325-.0012*i,.675-.0005*i,z],.043,.0034,'z',14)
  }
  b.box(rubber,[-.38,.644,-1.863],[.125,.079,.062],.015)
}

export function primaries(b){
  // Separate primaries join 1+4 and 2+3 before the second collector.
  // Its outlet matches the kick over the crossmember under the 1304.
  b.box(baked,[.144,.608,mid],[.019,.067,.368],.005)
  for(const [i,z] of centres.entries()){
    const out=i===0||i===3,side=i<2?-1:1
    const x=out?.273:.216
    const halfway=out?-1.507:-1.491
    const bend=[x,.487,halfway+.018*side]
    b.cyl(steel,[.157,.611,z],.024,.027,'x',13)
    b.bolt([.158,.587,z-.024],.006,'x',brass)
    const path=[[.158,.61,z],[.186,.622,z],[x,.601,z],[x+.009,.55,mix(z,halfway,.62)],bend]
    b.pipe(steel,path,.018,21,11)
    if(i===2||i===3){
      b.cyl(baked,[x,.487,halfway],.035,.037,'y',14,.027)
      b.pipe(baked,[[x,.487,halfway],[x,.474,-1.47],[x,.457,-1.451],[.24+side*(out?.014:-.014),.449,-1.43]],.022,10,9)
    }
  }
  b.box(iron,[.235,.451,-1.421],[.086,.034,.06],.014)
  b.cyl(bright,[.233,.438,-1.418],.033,.018,'y',18)
  b.cyl(brass,[.306,.516,-1.546],.01,.047,[0,0,-1.23],8)
  b.pipe(lead,[[.322,.521,-1.546],[.344,.553,-1.462],[.331,.616,-1.25],[.298,.693,-1.106]],.0033,18,6)
}

function oilCooler(b){
  // Remote oil cooler feed and return.
  for(const side of [-1,1]){
    const x=-.177+side*.019
    b.cyl(red,[x,.45,-1.54],.012,.025,'y',6)
    b.pipe(graphite,[[x,.45,-1.54],[x,.391,-1.564],[-.171+side*.031,.38,-1.76],
      [-.135+side*.098,.329,-1.83],[-.134+side*.108,.334,-1.906]],.0072,19,7)
  }
  b.box(graphite,[-.134,.361,-1.906],[.258,.085,.037],.006)
  b.ribs(-.134,.361,-1.906,.247,.078,.042,10,1,galvanised)
}

export function k4m(b){
  twinCam(b)
  loom(b)
  manifold(b)
  induction(b)
  primaries(b)
  oilCooler(b)
}

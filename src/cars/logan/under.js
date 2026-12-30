import {foundry,alloy,iron,bright,rubber,galvanised,casting,graphite,baked,enamel,cavity} from '../dacia1300/machining.js'
import {seq,smooth,mix,clamp,tau} from '../dacia1300/extSurface.js'

// The Logan from below: a flat pressed floor with the exhaust in its tunnel, a
// plastic tank ahead of the rear beam, the well of the spare wheel and the
// engine and gearbox side by side across the front.
const {abs,cos,sin,sqrt,max,min}=Math
const sides=[-1,1]
const waxed=alloy(0x24221f,.72,.12),plastic=alloy(0x141516,.62,.02),shield=alloy(0xb4b5b0,.42,.86)
const sealer=alloy(0x4a4742,.86,.02),pressed=alloy(0x3b3835,.62,.34),pipe=alloy(0x8d8579,.5,.72),can=alloy(0x9c988e,.47,.76)
const curve=rows=>v=>{
  let i=0
  while(i<rows.length-2&&v>rows[i+1][0])i++
  const [a,p]=rows[i],[b,q]=rows[i+1]
  return mix(p,q,smooth(clamp((v-a)/(b-a))))
}
const along=curve([[-1.0,.62],[-.9,.5],[-.79,.335],[-.68,.291],[.33,.291],[.43,.338],[.95,.35],[1.08,.452],[1.4,.452],[1.5,.36],[2.0,.352],[2.05,.42]])
const wide=curve([[-1.0,.444],[-.9,.444],[-.78,.7],[.88,.7],[.905,.52],[1.725,.52],[1.8,.63],[2.05,.6]])
const well={x:.075,z:1.65,r:.305,y:.262}
export const floorHeight=(x,z)=>{
  const a=abs(x+.008),deep=mix(.19,.085,smooth((z+.12)/.4)),half=mix(.15,.115,smooth((z+.2)/.5))
  const open=smooth((z+.92)/.1)*(1-smooth((z-.36)/.1))
  let y=along(z)+deep*smooth((half-a)/.05)*open
  // Long swages stiffen the flat parts.
  const flat=smooth((z+.7)/.08)*(1-smooth((z-.3)/.06))*smooth((a-half-.03)/.03)*smooth((wide(z)-.05-abs(x))/.05)
  return y-.009*flat*smooth((cos((abs(x)-.262)*tau/.118)+.35)/.7)
}

function floor(b,paint){
  const half=seq(96,-1,1)
  // Its back edge turns up against the end panel and bows with it.
  const back=(x,z)=>z<1.9?z:1.9+(z-1.9)*(.055-.17*x*x)/.15
  b.grid(paint,half,[...seq(58,-1.0,1.3),...seq(46,1.32,2.05)],(u,z)=>{const x=u*wide(z);return [x,floorHeight(x,z),back(x,z)]})
  // Round well of the spare wheel, with ribs and a drain plug in its bottom.
  const dish=[[1.09,null,.004],[1.045,null,-.004],[1.012,null,-.02],[1,.31],[.985,.282],[.955,well.y+.004],[.9,well.y],[.3,well.y],[.002,well.y]]
  b.grid(paint,72,dish,(u,[k,y,d])=>{
    const x=well.x+well.r*k*cos(tau*u),z=well.z+well.r*k*sin(tau*u)
    return [x,y??floorHeight(x,min(z,1.95))+d,z]
  })
  for(const r of [.1,.19,.26])b.ring(paint,[well.x,well.y-.001,well.z],r,.005,'y',44)
  b.cyl(rubber,[well.x+.05,well.y-.004,well.z-.05],.018,.006,'y',14)
  for(const s of sides){
    // Flange under the sill where the jack goes, with its spot welds.
    b.box(sealer,[s*.704,.247,.02],[.012,.052,1.6],.003)
    b.box(paint,[s*.704,.223,.02],[.004,.03,1.58])
    for(const z of [-.62,.66])b.box(paint,[s*.704,.223,z],[.012,.03,.07],.002)
    // Box members along the car.
    const rail=[[-1.96,.36,.43],[-1.7,.36,.425],[-1.42,.365,.4],[-1.05,.37,.35],[-.86,.375,.275],[-.7,.375,.254],[.28,.372,.254],[.42,.38,.29],[.86,.425,.315],[1.02,.435,.4],[1.36,.435,.405],[1.52,.45,.33],[2.03,.455,.33]]
    b.grid(pressed,[[-.045,.055],[-.04,.006],[-.034,0],[.034,0],[.04,.006],[.045,.055]],seq(44,-1.96,2.03),([x,y],z)=>{
      let i=0;while(i<rail.length-2&&z>rail[i+1][0])i++
      const [p,q]=[rail[i],rail[i+1]],t=smooth((z-p[0])/(q[0]-p[0]))
      return [s*(mix(p[1],q[1],t)+x),mix(p[2],q[2],t)+y,z]
    })
    for(const z of [-.61,-.31,.02,.24])b.cyl(cavity,[s*.373,.2535,z],.011,.002,'y',12)
    for(const [x,z] of [[.24,-.52],[.52,-.5],[.24,.16],[.55,.12],[.6,-.18]])b.cyl(rubber,[s*x,floorHeight(s*x,z)-.003,z],.021,.006,'y',14)
    // Socket of the rear beam and the seat of its spring.
    b.box(pressed,[s*.575,.335,.9],[.088,.11,.125],.014)
    b.bolt([s*.627,.292,.9],.013,'x',bright,true)
    b.cyl(pressed,[s*.456,.445,1.115],.064,.03,'y',24,.052)
    b.box(pressed,[s*.53,.62,1.3],[.12,.14,.13],.02)
  }
  for(const [z,w,y] of [[-.42,.33,.282],[.2,.33,.282]])for(const s of sides)b.box(pressed,[s*(.16+w/2),y,z],[w,.022,.085],.007)
  b.box(pressed,[0,.346,1.875],[.95,.05,.05],.012)
}

function subframe(b){
  // Cradle for the lower arms, bolted up in four places.
  const path=[[-.545,.262],[-.46,.232],[-.3,.214],[0,.21],[.3,.214],[.46,.232],[.545,.262]]
  b.grid(pressed,[[-.085,.03],[-.078,-.018],[-.066,-.026],[.066,-.026],[.078,-.018],[.085,.03]],seq(26,-.545,.545),([z,y],x)=>{
    let i=0;while(i<path.length-2&&x>path[i+1][0])i++
    const t=smooth((x-path[i][0])/(path[i+1][0]-path[i][0]));return [x,mix(path[i][1],path[i+1][1],t)+y,-1.19+z]
  })
  for(const s of sides){
    b.pipe(pressed,[[s*.41,.232,-1.24],[s*.4,.222,-1.46],[s*.385,.25,-1.72],[s*.36,.33,-1.85]],.03,24,12)
    for(const z of [-1.4,-1.23]){b.box(pressed,[s*.418,.232,z],[.05,.075,.06],.01);b.bolt([s*.449,.225,z],.01,'x',bright,true)}
    b.bolt([s*.5,.216,-1.17],.013,'y',galvanised,true)
  }
  b.box(pressed,[0,.312,-1.9],[.92,.065,.045],.012)
  // Rubber gearbox link between the engine and the cradle.
  b.box(casting,[.04,.265,-1.33],[.05,.04,.17],.012);b.cyl(rubber,[.04,.262,-1.24],.032,.045,'x',18)
  // Steering rack across the back of the cradle.
  b.cyl(iron,[0,.318,-1.17],.024,.62,'x',18)
  for(const s of sides)for(let i=0;i<7;i++)b.cyl(rubber,[s*(.315+i*.017),.318,-1.17],.031-i*.0012,.011,'x',14)
}

function power(b){
  // Oil pan and block on the car's right, gearbox and differential beside them.
  b.box(enamel,[.17,.262,-1.55],[.37,.13,.24],.028)
  b.box(iron,[.17,.335,-1.55],[.395,.02,.27],.006)
  b.box(casting,[.17,.43,-1.55],[.41,.18,.22],.02)
  for(let i=0;i<8;i++)for(const z of [-1.672,-1.428])b.bolt([-.005+i*.05,.32,z],.006,'y')
  b.bolt([.31,.196,-1.51],.012,'y',bright,true)
  b.cyl(alloy(0x26406f,.34,.2),[.2,.33,-1.735],.038,.09,'z',22)
  const housing=[[-.03,.175],[-.05,.18],[-.07,.165],[-.11,.135],[-.3,.12],[-.4,.112],[-.43,.09],[-.44,.02]]
  b.grid(casting,30,housing,(u,[x,r])=>[x,.385+r*cos(tau*u)*1.02,-1.55+r*sin(tau*u)])
  for(let i=0;i<14;i++){const a=tau*i/14;b.rod(casting,[-.075,.385+.158*cos(a),-1.55+.158*sin(a)],[-.31,.385+.122*cos(a),-1.55+.122*sin(a)],.005,5)}
  for(let i=0;i<12;i++){const a=tau*i/12+.1;b.bolt([-.032,.385+.182*cos(a),-1.55+.182*sin(a)],.008,'x')}
  b.cyl(casting,[-.13,.315,-1.36],.092,.17,'x',26)
  b.cyl(casting,[-.13,.315,-1.36],.052,.27,'x',22)
  for(let i=0;i<10;i++){const a=tau*i/10;b.bolt([-.043,.315+.079*cos(a),-1.36+.079*sin(a)],.007,'x')}
  // Fan cowl and radiator just behind the lower grille.
  b.box(plastic,[0,.52,-1.83],[.62,.42,.06],.02)
  b.box(graphite,[0,.52,-1.87],[.64,.4,.03],.004)
}

function tank(b){
  const z=.685,rows=[[.318,.94],[.312,1],[.262,1],[.214,.965],[.198,.88],[.193,.7]]
  // Blow-moulded, with a waist where the straps sit.
  const ring=(k,y)=>u=>{
    const a=tau*u,c=cos(a),s=sin(a),p=.32,x=.115+(.455*k)*Math.sign(c)*abs(c)**p,w=(.262*k)*Math.sign(s)*abs(s)**p
    return [x,y,z+w]
  }
  b.grid(plastic,seq(80),rows,(u,[y,k])=>ring(k,y)(u))
  b.grid(plastic,seq(80),[0,1],(u,t)=>{const p=ring(.7,.193)(u);return [mix(p[0],.115,t),mix(.193,.19,t),mix(p[2],z,t)]})
  for(const x of [-.12,.34]){
    b.grid(galvanised,[-.014,.014],[[-.285,.33],[-.268,.25],[-.252,.2],[-.2,.189],[.2,.189],[.252,.2],[.268,.25],[.285,.33]],(d,[dz,y])=>[x+d,y,z+dz])
    for(const k of sides)b.bolt([x,.326,z+k*.3],.008,'y',galvanised,true)
  }
  for(const x of [-.02,.11,.24])b.box(plastic,[x,.19,z],[.05,.008,.34],.004)
  // Filler hose, up behind the arch liner towards the flap in the right wing.
  b.pipe(rubber,[[.54,.29,.8],[.535,.33,.85],[.5,.42,.9],[.47,.55,.96],[.47,.69,1.06]],.026,26,12)
  // Lines to the front in clips along the floor.
  for(const i of [0,1,2])b.pipe(i?galvanised:plastic,[[.3+i*.016,.285,.44],[.315+i*.016,.264,.3],[.315+i*.016,.268,-.62],[.3+i*.016,.36,-.86]],.0042,24,6)
  for(const y of [-.5,-.1,.22])b.box(plastic,[.331,.266,y],[.062,.012,.02],.003)
}

// Everything ahead of the joint over the rear beam. The rest hangs in rubbers
// and is drawn by the shared exhaust code, so it can shake and fall off.
export const joint=[-.4,.29,1.3]
function exhaust(b){
  b.pipe(baked,[[.1,.52,-1.36],[.07,.4,-1.31],[.02,.3,-1.27],[0,.252,-1.22]],.024,20,14)
  b.cyl(shield,[0,.236,-1.12],.047,.1,'z',26)
  b.cyl(iron,[0,.246,-1.185],.034,.034,'z',18);b.cyl(iron,[0,.238,-1.055],.034,.022,'z',18)
  b.pipe(pipe,[[0,.245,-1.2],[0,.236,-1.1],[.006,.236,-1.0],[.014,.236,-.84]],.0225,16,14)
  // Middle silencer, a slightly flattened can with rolled ends.
  const box=[[-.862,.28],[-.848,.8],[-.832,.97],[-.82,1],[-.46,1],[-.448,.97],[-.432,.8],[-.418,.28]]
  b.grid(can,28,box,(u,[z,r])=>[mix(.016,-.007,(z+.84)/.4)+.058*r*cos(tau*u),mix(.238,.252,(z+.84)/.4)+.054*r*sin(tau*u),z])
  for(const z of [-.826,-.454])b.ring(iron,[mix(.016,-.007,(z+.84)/.4),mix(.238,.252,(z+.84)/.4),z],.0565,.0026,'z',28)
  b.pipe(pipe,[[-.007,.252,-.43],[-.014,.258,-.24],[-.03,.274,.02],[-.042,.288,.26],[-.055,.29,.36],[-.13,.288,.42],[-.3,.287,.49],
    [-.44,.287,.56],[-.488,.288,.64],[-.487,.29,.78],[-.468,.312,.89],[-.42,.385,.985],[-.375,.402,1.06],[-.367,.39,1.13],[-.382,.33,1.22],joint],.0225,96,14)
  b.ring(iron,joint,.026,.004,'z',18)
  for(const z of [-.36,.2]){b.rod(iron,[-.012,.27,z],[-.075,.325,z],.004);b.box(rubber,[-.082,.335,z],[.022,.04,.026],.008)}
  // Aluminium shields keep the heat off the floor and the tank.
  b.grid(shield,seq(10,-1,1),seq(22,-.86,.3),(u,z)=>[-.01+.118*u,floorHeight(-.01,z)-.02-.075*u*u*u*u+.002*sin(z*62),z])
  b.grid(shield,[[-.36,.335],[-.366,.31],[-.37,.215]],seq(10,.5,.9),([x,y],z)=>[x-.004,y,z])
}

export function loganFloor(entry){
  const b=foundry('Pressed floor, tank, exhaust and transaxle',.103)
  floor(b,mixTone(entry?.colour))
  subframe(b)
  power(b)
  tank(b)
  exhaust(b)
  return b.finish((x,y,z)=>mix(.94,.34,smooth((y-.2)/.24))*(.86+.14*clamp(abs(x)*1.8)),-1)
}
// Paint dulled by underseal.
const mixTone=colour=>{const a=alloy(colour||'#a3121c',.74,.06);a.colour.lerp(waxed.colour,.86);return a}

// ---- Suspension -----------------------------------------------------------
// Trailing arm of the rear beam. Its bush sits in the origin, the hub at z=1.
export function trailingArm(length){
  const b=foundry('Rear trailing arm')
  const rows=[[0,.034,.03],[.12,.036,.032],[.5,.03,.036],[.82,.034,.04],[1,.05,.05]]
  b.grid(waxed,14,rows,(u,[t,w,h])=>[w*Math.sign(cos(tau*u))*sqrt(abs(cos(tau*u))),h*Math.sign(sin(tau*u))*sqrt(abs(sin(tau*u))),t*length])
  b.cyl(rubber,[0,0,0],.033,.068,'x',20);b.cyl(iron,[0,0,0],.012,.084,'x',12)
  b.box(waxed,[.012,0,length],[.05,.104,.104],.012)
  return b.finish(.82)
}
// V-shaped section between the arms that twists when one wheel rises.
export function twistBeam(){
  const b=foundry('Rear beam')
  b.grid(waxed,[[-.052,-.03],[-.047,-.036],[-.008,.036],[.008,.036],[.047,-.036],[.052,-.03],[.012,.044],[-.012,.044],[-.052,-.03]],seq(14),([z,y],t)=>{
    const k=1+.2*(2*t-1)**8;return [t,y*k,z*k]
  })
  return b.finish(.8)
}
export function springPan(){
  const b=foundry('Rear spring seat')
  b.cyl(waxed,[0,-.012,0],.07,.02,'y',26);b.ring(waxed,[0,-.004,0],.068,.005,'y',26)
  return b.finish(.85)
}

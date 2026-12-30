import {Matrix4} from 'three'
import {mix,seq,tau} from '../../dacia1300/extSurface.js'
import {alloy,brass,bright,casting,cavity,foundry,galvanised,graphite,iron,red,rubber} from '../../dacia1300/machining.js'

// The 1.8 of the hills, in car coordinates behind the rear axle. Block, rocker
// cover and both Webers come from motor.js. The bank is tilted up here, so the
// trumpets breathe the air under the propped cover.
const cylinders=[1.359,1.444,1.53,1.615],sides=[-1,1]
const tinted=alloy(0x8a6d58,.41,.74),blued=alloy(0x5d5f6b,.38,.78),welded=alloy(0xb4b6b3,.42,.78),spun=alloy(0xdcdcd8,.16,.92)
export const tilt=.735
const port=[.13,.625]
// Moves the level carburettors of the rally cars onto the upswept manifold.
export const upswept=new Matrix4().makeTranslation(...port,0)
  .multiply(new Matrix4().makeRotationZ(tilt)).multiply(new Matrix4().makeTranslation(-port[0],-port[1],0))

const c=Math.cos(tilt),q=Math.sin(tilt)
const start=[-(port[0]+.17*c-.028*q),port[1]+.004+.17*q+.028*c]
// Middle of a trumpet from the carburettor to its mouth. All four bend towards
// the tail alike, where the fresh air comes in.
const along=(z,t)=>[start[0]-c*.15*t+.045*t*t,start[1]+q*.128*t+.004*t*t,z+.1*t*t]
export const mouths=cylinders.map(z=>along(z,1)),roots=cylinders.map(z=>along(z,0))
export function trumpets(){
  const b=foundry('Intake trumpets')
  for(const z of cylinders){
    const flare=t=>t<.5?mix(.0295,.0275,t/.5):.0275+.0135*((t-.5)/.5)**2.6
    const ring=(t,r,a)=>{
      const p=along(z,t),e=along(z,t+.01),d=[0,1,2].map(i=>e[i]-p[i]),n=Math.hypot(...d)
      const [x,y,k]=d.map(v=>v/n),h=Math.hypot(x,y)
      // Two directions across the pipe.
      const u=[y/h,-x/h,0],w=[-k*x/h,-k*y/h,h]
      return [0,1,2].map(i=>p[i]+r*(Math.cos(a)*u[i]+Math.sin(a)*w[i]))
    }
    const wall=[...seq(14).map(t=>[t,flare(t)]),[1.012,.0428],[1.018,.0424],[1.012,.0408],...seq(8,1,.42).map(t=>[t,flare(t)-.0022])]
    b.grid(spun,seq(30),wall,(a,[t,r])=>ring(t,r,-a*tau))
    b.grid(cavity,seq(20),[0,1],(a,v)=>ring(.42,.026*v,a*tau))
    b.grid(galvanised,seq(24),[[-.03,.034],[.03,.034],[.03,.029]],(a,[t,r])=>ring(t,r,-a*tau))
  }
  return b.finish((x,y)=>.62+.38*Math.min(1,Math.max(0,(y-.75)/.1)),1)
}

export function coastaEngine(b){
  // Four long primaries sweep back to one collector ahead of the megaphone.
  cylinders.forEach((z,i)=>{
    const x=.236+(i%2?.018:-.016),y=.372+(i>1?.022:-.016)
    b.box(tinted,[.139,.584,z],[.013,.062,.068],.006)
    for(const d of sides)b.bolt([.147,.584+d*.023,z-d*.024],.0052,'x',brass)
    const drop=.545-.018*i
    b.pipe(i%2?tinted:blued,[[.137,.584,z],[.178,.583,z+.004],[.224,drop,mix(z,1.7,.12)],[x+.003,mix(drop,y,.55),mix(z,1.7,.52)],[x,y+.012,1.69],[x,y,1.715]],.0185,26,11)
  })
  // Electric pump on the wall, filter and a hose to each float chamber.
  b.cyl(graphite,[-.36,.79,1.225],.027,.1,'x',20);b.cyl(red,[-.29,.79,1.225],.02,.03,'x',16)
  b.pipe(rubber,[[-.275,.79,1.225],[-.24,.8,1.25],[-.19,.79,1.3],[-.196,.782,1.36]],.0055,22,7)
  b.pipe(rubber,[[-.196,.782,1.36],[-.168,.8,1.42],[-.165,.8,1.5],[-.196,.782,1.56]],.0055,22,7)
  // Water leaves the head at the front and runs forward under the floor.
  b.cyl(casting,[.03,.655,1.292],.03,.05,'z',18)
  b.pipe(rubber,[[.03,.655,1.275],[.034,.655,1.235],[.06,.6,1.21],[.09,.5,1.2]],.0185,22,12)
  // Oil catch tank on the right with the breather of the rocker cover.
  b.cyl(welded,[.43,.8,1.36],.042,.12,'y',24);b.cyl(red,[.43,.866,1.36],.014,.014,'y',14)
  b.pipe(rubber,[[.05,.795,1.4],[.12,.828,1.4],[.26,.834,1.38],[.392,.828,1.362]],.0095,26,9)
  b.rod(iron,[.43,.74,1.36],[.48,.74,1.36],.007)
  // Bracing between the engine and the side of the body.
  for(const s of sides)b.box(galvanised,[s*.052,.45,1.735],[.03,.05,.006],.002)
  b.pipe(bright,[[-.12,.5,1.33],[-.17,.56,1.29],[-.2,.62,1.24],[-.21,.7,1.2]],.006,18,8)
}

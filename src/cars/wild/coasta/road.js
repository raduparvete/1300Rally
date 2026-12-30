import {mix,seq,smooth,tau} from '../../dacia1300/extSurface.js'
import {alloy,baked,bright,cavity,galvanised,iron,rubber} from '../../dacia1300/machining.js'

const sides=[-1,1]
const crackle=alloy(0x272726,.742,.191),braid=alloy(0x8f8f8b,.5,.7),pipe=alloy(0xb9bab6,.4,.8),blued=alloy(0x5d5f6b,.38,.78)
// What the bare floor of the 1100 carries between radiator and engine, now that
// spare wheel, luggage and silencer are gone. `tank` draws the donor's own.
export function coastaFloor(b,p,paint,tank){
  const front=p.nose+.054,back=p.tail-.112
  b.grid(paint,20,[[front,.522],[front,.345],[-1.661,.3],[-1.502,.292],[-1.258,.292],[-1.057,.338],[-.771,.328]],
    (u,[z,y])=>[(u-.5)*(.996-.264*smooth((z+1.67)/.168)),y+.012*Math.cos(8*tau*u),z])
  b.box(paint,[0,.597,-.771],[1.107,.58,.051],.014)
  for(const s of sides){
    b.box(paint,[s*.29,.47,-1.346],[.161,.081,.668],.023)
    b.box(paint,[s*.328,.442,-1.324],[.092,.178,.878],.024)
    // Rails that carry the engine, open towards the tail.
    b.box(paint,[s*.315,.421,1.301],[.115,.154,.849],.025)
    b.box(crackle,[s*.339,.332,1.199],[.062,.037,1.035],.013)
    b.box(paint,[s*.368,.669,1.116],[.149,.141,.373],.027)
    b.cyl(iron,[s*.439,.61,1.113],.083,.021,'y',18)
    b.bolt([s*.439,.591,1.113],.012,'y',bright,true)
    b.rod(crackle,[s*.414,.379,1.005],[s*.414,.282,.627],.028)
    b.box(iron,[s*.382,.286,.647],[.172,.092,.096],.017)
    for(const z of [.647,1.334,1.694])b.bolt([s*.385,z<.7?.242:.314,z],.011,'y',bright,true)
    // Water runs under the sills of the tunnel to the nose and back.
    const x=s*.215
    b.pipe(pipe,[[s*.33,s>0?.36:.215,-1.79],[s*.3,.27,-1.68],[s*.22,.262,-1.5],[x,.2,-1.0],[x,.193,-.72],[x,.193,.5],[x,.2,.74],[s*.17,.27,.98],[s*.12,.4,1.16],[s*.09,.5,1.2]],.0175,60,12)
    for(const z of [-.6,-.05,.42])b.box(rubber,[x,.209,z],[.05,.014,.024],.004)
  }
  b.box(iron,[0,.332,back-.032],[.62,.06,.05],.012)
  for(const x of [-.217,.217]){
    b.box(rubber,[x,.395,1.486],[.072,.09,.16],.016)
    b.box(iron,[x,.344,1.48],[.258,.039,.127],.007)
    b.bolt([x,.32,1.483],.014,'y',galvanised,true)
  }
  b.box(paint,[0,.627,.76],[1.085,.508,.074],.023)
  b.box(crackle,[0,.634,1.038],[.736,.491,.017],.012)
  tank()
  b.pipe(braid,[[.033,.732,.884],[.283,.725,.947],[.3,.76,1.1],[.1,.79,1.17],[-.2,.795,1.2],[-.31,.79,1.225]],.0055,30,7)
  for(let i=0;i<2;i++){
    const x=-.137-.021*i
    b.pipe(baked,[[x,.421,-1.052],[x,.287,-.758],[x,.247,-.428],[x,.243,.437],[x,.312,.768],[x,.332,.96]],.004,21,6)
    for(const z of [-.421,-.025,.393])b.box(iron,[x,.238,z],[.022,.008,.015])
  }
  // The collector under the four primaries, with the joint of the megaphone.
  b.pipe(blued,[[.236,.4,1.655],[.238,.366,1.71],[.244,.33,1.765],[.25,.318,1.8]],.029,20,16)
  b.cyl(galvanised,[.25,.318,1.8],.034,.02,'z',18)
}

// Straight pipe that opens into a megaphone, with a short turned-in lip.
export function megaphone(b,m,{hinge,tip,radius:r}){
  const [x0,y0,z0]=hinge,[x,y,z]=tip,n=m?14:36,tube=m?.steel||blued,dark=m?.grille||cavity
  const at=(t,k,a)=>{const zz=mix(z0,z,t);return [mix(x0,x,t)+k*Math.cos(a*tau),mix(y0,y,t)+k*Math.sin(a*tau),zz]}
  const wall=[[0,.028],[.16,.028],[.2,.0295],[.86,r+.007],[.9,r+.007],[.985,r+.0015],[1,r]]
  b.grid(tube,seq(n,1,0),wall,(a,[t,k])=>at(t,k,a))
  b.grid(dark,seq(n),[[1,r-.0015],[.9,r+.004],[.72,r-.006],[.45,.036]],(a,[t,k])=>at(t,k,a))
  b.grid(dark,seq(n),[0,1],(a,v)=>at(.45,.037*v,a))
  if(m)return
  b.ring(bright,[x,y,z],r-.0006,.0022,'z',n)
  for(const t of [.18,.86]){const [a,c,d]=at(t,0,0);b.ring(galvanised,[a,c,d],t<.5?.029:r+.0065,.0026,'z',n)}
  // Two springs keep it on the collector, a strap hangs it from the body.
  for(const s of sides)b.pipe(galvanised,[[x0+s*.034,y0,z0-.012],[x0+s*.038,y0+.004,z0+.02],[x0+s*.032,y0,z0+.05]],.0045,10,6)
  const [a,c,d]=at(.52,0,0)
  b.box(iron,[a,c+.054,d],[.012,.03,.022],.002);b.box(rubber,[a,c+.079,d],[.02,.024,.026],.004)
}

// In front of the driver's feet: battery, header tank and brake fluid where the
// spare wheel was.
export function noseLoad(b,m,x,y,z){
  b.box(m.slats,[x,y+.09,z+.05],[.27,.165,.17],.012)
  b.box(m.trim,[x,y+.178,z+.05],[.274,.012,.174],.004)
  for(const s of sides){
    b.cyl(m.steel,[x+s*.1,y+.192,z+.02],.011,.02,'y',12)
    b.cyl(s>0?m.red:m.slats,[x+s*.1,y+.206,z+.02],.017,.014,'y',14)
    b.rod(m.trim,[x+s*.145,y+.02,z+.05],[x+s*.145,y+.19,z+.05],.004,6)
  }
  b.box(m.trim,[x,y+.188,z+.05],[.3,.008,.02],.002)
  b.cyl(m.trim,[x-.03,y+.12,z-.17],.062,.24,'x',26)
  for(const s of sides)b.blob(m.trim,[x-.03+s*.12,y+.12,z-.17],[.02,.062,.062],null,18)
  b.cyl(m.steel,[x+.03,y+.186,z-.17],.022,.022,'y',18)
  b.line(m.rubber,[[x-.15,y+.1,z-.17],[x-.23,y+.09,z-.2],[x-.26,y+.05,z-.28]],.013,8,14)
  b.line(m.red,[[x+.1,y+.21,z+.02],[x+.18,y+.2,z+.08],[x+.22,y+.1,z+.2]],.007,7,16)
}

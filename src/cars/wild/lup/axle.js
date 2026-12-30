import {alloy,bright,foundry,galvanised,graphite,iron} from '../../dacia1300/machining.js'
import {tau} from '../../dacia1300/extSurface.js'

// Live rear axle on the coil springs and trailing arms of the Break. The slim
// casing leaves room for the exhaust between the tube and the boot floor.
const cover=alloy(0x383633,.564,.488),pressed=alloy(0x474440,.5,.5)
export function coilAxle(track){
  const b=foundry('Lup rear axle and final drive'),end=track*.5-.092
  b.cyl(graphite,[0,0,0],.034,2*end,'x',22)
  b.blob(iron,[0,-.004,0],[.128,.094,.098],null,24)
  b.cyl(cover,[0,-.002,.03],.092,.016,'z',24)
  b.blob(cover,[0,-.002,.036],[.08,.08,.062],null,20)
  b.cyl(cover,[0,0,-.072],.089,.14,'z',24,.056)
  b.cyl(iron,[0,0,-.15],.047,.062,'z',20)
  b.cyl(galvanised,[0,0,-.184],.052,.012,'z',20)
  b.bolt([0,-.099,0],.012,'y',bright,true)
  b.bolt([.022,.02,.098],.009,'z',galvanised,true)
  for(let i=0;i<10;i++){
    const a=tau*i/10
    b.bolt([.083*Math.cos(a),-.002+.083*Math.sin(a),.041],.0075,'z',bright)
  }
  for(const s of [-1,1]){
    b.cyl(iron,[s*.155,0,0],.052,.12,'x',18,.037)
    b.cyl(iron,[s*(end-.01),0,0],.047,.05,'x',18)
    b.cyl(galvanised,[s*(end+.014),0,0],.058,.01,'x',20)
    // Spring pan, arm bracket and damper pin where the dead beam has them.
    b.box(pressed,[s*.446,-.034,0],[.12,.03,.11],.008)
    b.cyl(graphite,[s*.454,-.047,-.01],.09,.026,'y',23,.07)
    b.ring(iron,[s*.454,-.034,-.01],.078,.005)
    b.cyl(graphite,[s*.433,-.047,0],.032,.119,'x')
    b.bolt([s*.497,-.047,0],.011,'x',galvanised,true)
    // Ears for the two upper links that hold it sideways.
    b.box(pressed,[s*.061,.03,-.06],[.03,.07,.034],.006)
    b.pipe(galvanised,[[s*.05,.06,-.05],[s*.17,.041,-.018],[s*.38,.04,-.012],[s*(end-.02),.044,-.01],[s*(end+.005),.02,.045]],.003,20,5)
  }
  return b.finish(.86)
}

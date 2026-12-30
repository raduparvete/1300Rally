import {tau} from '../dacia1300/extSurface.js'
import {alloy,brass,bright,casting,foundry,galvanised,graphite,iron,rubber} from '../dacia1300/machining.js'

const turned=alloy(0xa9a7a1,.36,.62),worn=alloy(0x6b5d52,.55,.5),caliper=alloy(0xb3261a,.4,.16),forged=alloy(0x8f918d,.47,.7)
// Seen through ten open spokes: ventilated discs and calipers with four pistons.
// The same frame as the other uprights: x points outwards, +z to the back.
export const discRadius={front:.142,rear:.135}

// `solid` leaves the upright away: the disc sits at the end of a solid axle.
export function wildBrake(front,solid){
  const b=foundry(front?'Front upright and caliper':solid?'Rear axle caliper':'Rear upright and caliper')
  const r=front?discRadius.front:discRadius.rear,wide=front?.024:.02,mid=-.058
  for(const s of [-1,1]){
    const x=mid+s*(wide*.5-.0035)
    b.cyl(turned,[x,0,0],r,.007,'x',48)
    b.cyl(worn,[x+s*.0036,0,0],r-.048,.0008,'x',40)
    // Curved slots wipe the pads.
    for(let i=0;i<8;i++){
      const at=k=>{const a=tau*i/8+.42*k,q=r-.045+.04*k;return [x+s*.0036,q*Math.cos(a),q*Math.sin(a)]}
      b.line(graphite,[0,.5,1].map(at),.0011,4,6)
    }
  }
  for(let i=0;i<30;i++){const a=tau*i/30,q=r-.022;b.box(iron,[mid,q*Math.cos(a),q*Math.sin(a)],[wide-.013,.036,.0035],0,[a,0,0])}
  // Alloy bell, bolted to the disc.
  b.cyl(forged,[mid+.012,0,0],.076,.05,'x',36,.066)
  for(let i=0;i<10;i++){const a=tau*i/10;b.bolt([mid+wide*.5+.005,.083*Math.cos(a),.083*Math.sin(a)],.0045,'x',galvanised)}
  b.cyl(iron,[-.012,0,0],.055,.05,'x',26)
  // The front calipers trail the axle, the rear ones lead it.
  const side=front?1:-1,lean=.28,cy=(r-.014)*Math.sin(lean),cz=side*(r-.014)*Math.cos(lean),turn=[-side*lean,0,0]
  for(const s of [-1,1]){
    b.box(caliper,[mid+s*(wide*.5+.0165),cy,cz],[.026,.128,.05],.009,turn)
    b.box(graphite,[mid+s*(wide*.5+.0025),cy,cz-side*.004],[.005,.09,.044],.001,turn)
    for(const d of [-.031,.031]){
      const y=cy+d*Math.cos(lean),z=cz-side*d*Math.sin(lean)
      b.cyl(caliper,[mid+s*(wide*.5+.028),y,z],.0205,.012,'x',22);b.cyl(casting,[mid+s*(wide*.5+.0345),y,z],.0135,.0015,'x',18)
    }
  }
  for(const d of [-.057,0,.057]){
    const y=cy+d*Math.cos(lean)+.022*Math.sin(lean),z=cz-side*d*Math.sin(lean)+side*.022
    b.box(caliper,[mid,y,z],[wide+.03,.024,.018],.004,turn)
  }
  b.cyl(brass,[mid-wide*.5-.022,cy+.07,cz-side*.02],.005,.014,'y',6)
  b.pipe(rubber,[[mid-.03,cy+.075,cz-side*.02],[-.1,cy+.1,cz*.7],[-.13,.13,cz*.3],[-.15,.15,0]],.005,16,7)
  if(solid){
    // Flange at the end of the axle tube with the bracket of the caliper.
    b.cyl(iron,[-.1,0,0],.052,.03,'x',26);b.cyl(casting,[-.122,0,0],.062,.012,'x',28)
    for(let i=0;i<6;i++)b.bolt([-.13,.05*Math.cos(tau*i/6),.05*Math.sin(tau*i/6)],.0065,'x',galvanised)
    for(const d of [-.05,.05])b.rod(graphite,[-.108,d*.6,side*.03],[mid-.034,cy+d*Math.cos(lean),cz-side*.03],.012,8)
    return b.finish(.86)
  }
  // Fabricated upright with both ball joints and the arm for the steering or
  // toe link.
  b.box(graphite,[-.094,0,0],[.046,.222,.05],.012,[front?.096:0,0,0])
  b.cyl(iron,[-.09,0,0],.05,.05,'x',26)
  for(const s of [-1,1]){
    b.cyl(iron,[-.099,s*.11,front?s*.007:0],.024,.05,'y',14)
    b.bolt([-.099,s*.139,front?s*.007:0],.01,'y',bright)
  }
  b.rod(iron,[-.083,0,.026],[-.103,-.022,.127],.017)
  b.bolt([-.103,-.008,.127],.011,'y',galvanised,true)
  for(let i=0;i<4;i++)b.bolt([-.12,.036*Math.cos(tau*i/4),.036*Math.sin(tau*i/4)],.007,'x')
  return b.finish(.86)
}

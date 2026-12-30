import {clamp,mix,noise,smooth} from '../core.js'

// Where things stand around the dam. Plan positions come from the map
// (OpenStreetMap), in the frame of the stage. Levels are metres above the
// crest, measured on photographs and checked against the radar survey.
export const crestOver=4.5

// The monument to the power workers, on the ridge above the east bank.
export const summit={x:263.4,z:-416,top:51,ridge:[272,-385],half:[10.5,5.2]}
// It looks down at the crest.
summit.heading=Math.atan2(20-summit.x,-(-428-summit.z))

// The concrete terrace on the rock spur beside the east end of the dam. The
// fence and the edge of the roof give its outline.
export const terrace={top:14.5,edge:[
  [147.8,-402.6],[140,-399.3],[132.1,-391.1],[126.1,-385.9],[119.1,-383.7],[112.9,-383.8],[109.1,-381.1],
  [101.7,-378.2],[101.4,-376],[103.2,-371.5],[109.4,-369.6],[119.5,-370.6],[127.8,-373.8],[139.3,-377.5],
  [172,-385.7],[173.5,-404],[168,-415.4],[151.3,-407.3]]}
terrace.fenced=14
// The stair tower between the road and the terrace, and its flat roofs.
export const tower={x:147.6,z:-415.5,heading:-.418}
// Stepped retaining walls between the road and the terrace.
export const steps={from:2957.5,to:2969.5,first:5.4,tread:2.2,rise:3.05,count:3}

// The platform along the west bank, straight on from the mouth of the tunnel.
export const quay={edge:-86.5,rock:-111.5,from:-462,solid:-528,to:-577,top:0}

function signedDistance(ring,x,z){
  let best=Infinity,inside=false
  for(let i=0,j=ring.length-1;i<ring.length;j=i++){
    const [ax,az]=ring[j],[bx,bz]=ring[i],dx=bx-ax,dz=bz-az
    const t=clamp(((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz))
    best=Math.min(best,Math.hypot(x-ax-t*dx,z-az-t*dz))
    if((az>z)!==(bz>z)&&x<ax+(z-az)/(bz-az)*(bx-ax))inside=!inside
  }
  return inside?-best:best
}
export const terraceEdge=(x,z)=>signedDistance(terrace.edge,x,z)
export function alongSummit(x,z){
  const [bx,bz]=summit.ridge,dx=bx-summit.x,dz=bz-summit.z
  const t=clamp(((x-summit.x)*dx+(z-summit.z)*dz)/(dx*dx+dz*dz))
  return Math.hypot(x-summit.x-t*dx,z-summit.z-t*dz)
}
// Position in the frame of the monument: to its right, and ahead of it.
export function atSummit(x,z){
  const co=Math.cos(summit.heading),si=Math.sin(summit.heading),u=x-summit.x,v=z-summit.z
  return [u*co+v*si,u*si-v*co]
}
const higher=(a,b,k)=>{const t=clamp(.5+.5*(a-b)/k);return mix(b,a,t)+k*t*(1-t)}

// The survey is a radar model with the height of the forest taken off. On
// bare rock there was no forest to take off, which cost the summit, the spur
// and the west wall up to twenty metres.
export function bareRock(crest){
  const near=(x,z)=>x>30&&x<345&&z>-470&&z<-320
  const west=(x,z)=>x<-60&&x>-190&&z>-625&&z<-452
  return function raise(x,z,h){
    if(near(x,z)){
      const knob=noise(x*.13,z*.13)-.5,rib=1-Math.abs(2*noise(x*.052+.6*knob,z*.047)-1)
      const a=alongSummit(x,z)
      if(a<62){
        const [side,ahead]=atSummit(x,z),bare=smooth(-4,14,ahead),drop=.3*Math.max(0,-side-14)
        const out=Math.max(0,a-6.5-2.5*bare)+2.6*(rib-.5)*smooth(5,15,a)
        h=higher(h,crest+summit.top-.5-drop-(.92+.62*bare)*Math.max(0,out)+1.7*knob*smooth(7,14,a),5)
      }
      const d=terraceEdge(x,z)
      if(d<46){
        const out=Math.max(0,d-1.2)+4.6*(rib-.55)*smooth(1.5,8,d)
        const fall=out<10?2.6*out:26+2*(out-10)
        h=higher(h,crest+terrace.top-.3-Math.max(0,fall)+1.2*knob*smooth(1,5,d),2.5)
      }
    }else if(west(x,z)){
      // One face behind the platform, a ledge with trees, then the big wall.
      const fold=noise(z*.043,x*.02)-.5,chip=noise(x*.17,z*.17)-.5
      const e=quay.rock-x+5*fold+1.6*chip
      if(e>0){
        const ends=smooth(-458,-489,z)*(1-smooth(-592,-615,z))
        const face=e<3.6?4.4*e:e<9.5?15.8+.16*(e-3.6):16.8+2.7*(e-9.5)
        h=Math.max(h,mix(h,Math.min(crest+face,Math.max(h,crest+16.5)+19),ends))
      }
      // Room under the platform.
      if(x>quay.rock-1&&x<quay.edge+5&&z<-489&&z>quay.to+.4)h=Math.min(h,crest-.7)
    }
    return h
  }
}
// Level ground under the floors. Applied last, after banks and loose stones.
export function levelled(crest){
  return function floor(x,z,h){
    if(x<96||x>290||z<-440||z>-360)return h
    const d=terraceEdge(x,z)
    if(d<1.6)h=mix(crest+terrace.top-.14,h,smooth(.1,1.6,d))
    const [u,v]=atSummit(x,z),out=Math.max(Math.abs(u)-summit.half[0],Math.abs(v)-summit.half[1])
    if(out<2)h=mix(crest+summit.top-.6,h,smooth(-.2,2,out))
    return h
  }
}
// Below the stepped walls, as a height above the road at a distance from it.
export const underSteps=(s,d)=>s>steps.from-1.2&&s<steps.to+1.2&&d>4.6?Math.max(-.4,1.32*(d-steps.first)-.55):Infinity

// Nothing tall grows on the built places, nor where it would hide the
// monument from the road over the dam. The height of the ground is optional.
export function clearings(crest){
  return function kept(x,z,h,y){
    if(x<-60)return x>quay.rock-.6&&x<quay.edge+4&&z<quay.from+6&&z>quay.to-4
    if(x<92||x>330||z<-470||z>-330)return false
    if(terraceEdge(x,z)<(h>2.5?4.2:.7))return true
    const a=Math.cos(tower.heading),b=Math.sin(tower.heading),u=(x-tower.x)*a+(z-tower.z)*b,v=(x-tower.x)*b-(z-tower.z)*a
    if(u>-13.5&&u<5.2&&v>-11&&v<5)return true
    if(x>148&&x<176&&z<-402)return h>1.2
    const [,ahead]=atSummit(x,z),r=Math.hypot(x-summit.x,z-summit.z)
    if(r<9||h>1.6&&r<(ahead>0?19+.42*h:11+.4*h))return true
    // Beside and behind it the crowns stay below its feet.
    return y!==undefined&&r<75&&y+h>crest+summit.top+3+.12*Math.max(0,r-30)
  }
}
// Squares of ground that need a finer mesh than their distance gives them.
export const fine=[[summit.x,summit.z],[122,-384],[150,-404],[quay.rock-2,-500],[quay.rock-2,-545],[quay.rock-2,-580]]

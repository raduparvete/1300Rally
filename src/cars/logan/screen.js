import {perch} from '../../drivingViews.js'

// The Logan's windscreen and wipers. Its glass is flatter and wider than the
// saloon's, the spindles sit under the scuttle and both 55 cm blades park flat
// along its foot, pointing to the car's right.
//
// [u, t]: u from -1 at the left pillar to 1, t from the foot of the glass to the
// roof. A polynomial in u² and t follows the measured surface closely enough for
// the drops and the rubber to touch it: 1, t, t² for each power of u².
const half=[.7245,-.0216,-.0804]
const Y=[1.00164,.41431,-.00276,-.05964,.05593,-.04755,.11793,-.22686,.21302,-.08478,.20829,-.19099]
const Z=[-1.09116,.67695,0,.02669,-.0392,0,.08727,.13621,0,.02664,-.15976,0]
const poly=(c,q,t)=>{
  let v=0
  for(let i=3;i>=0;i--)v=v*q+c[3*i]+t*(c[3*i+1]+t*c[3*i+2])
  return v
}
const [ox,oy,oz]=perch('logan').origin
const point=(u,t)=>[u*(half[0]+t*(half[1]+t*half[2]))-ox,poly(Y,u*u,t)-oy,poly(Z,u*u,t)-oz]

// Positions relative to the driver's head, d towards the open air.
export function screenPoint(u,t,d=0){
  const p=point(u,t)
  if(!d)return p
  const e=.004,a=point(u+e,t),b=point(u-e,t),c=point(u,t+e),f=point(u,t-e)
  const [ax,ay,az]=a.map((v,k)=>v-b[k]),[bx,by,bz]=c.map((v,k)=>v-f[k])
  const n=[ay*bz-az*by,az*bx-ax*bz,ax*by-ay*bx],l=Math.hypot(...n)
  return p.map((v,k)=>v+n[k]/l*d)
}

const height=.783,halfSpan=.753,taper=.115
const row=(c,i)=>`(${c[3*i]}+h*(${c[3*i+1]}+h*${c[3*i+2].toFixed(5)}))`
const glsl=c=>`${row(c,0)}+q*(${row(c,1)}+q*(${row(c,2)}+q*${row(c,3)}))`
export const loganLinkage={
  pivots:[-.276,.322],pivotY:-.07,bladeStart:.13,bladeEnd:.69,lead:.107,rest:0,swing:.707,
  halfSpan,taper,height,scatter:1.43,
  pane:(x,y,d=0)=>{const t=y/height;return screenPoint((x-.34)/(halfSpan-taper*t),t,d)},
  onScreen:screenPoint,
  // The same place on the finished body, whose glass follows the panels exactly.
  onBody:shape=>(x,y,d)=>{const t=y/height;return shape.windscreen(-1,(x-.34)/(halfSpan-taper*t),t,d)},
  // From the texture coordinates of the pane outside to metres on the glass.
  outside:`vec2(.34+(.5-paneUV.x)*1.89*(${halfSpan}-${taper}*(.052+paneUV.y*.898)),(.052+paneUV.y*.898)*${height})`,
  bead:/* glsl */ `
    float h=at.y/${height};
    float side=(at.x-.34)/(${halfSpan}-${taper}*h),q=side*side;
    vec3 surface=vec3(side*(${half[0]}+h*(${half[1]}+h*${half[2]}))-(${ox}),
      ${glsl(Y)}-(${oy})-.0009,${glsl(Z)}-(${oz})+.0012);
  `
}

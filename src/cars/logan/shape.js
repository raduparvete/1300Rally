import {tables} from './surfaces.js'

// One smooth skin for the whole Logan. Fitted spline sheets describe the wings,
// doors, quarters and lamps as a distance from a spine down the middle of the
// car, and the bonnet, glass, roof and boot as heights. They are joined with
// rounded edges into a single field, so neighbouring panels are cuts of the same
// surface and reflections run on across every shut line. Metres, -Z forward.
const {hypot,atan2,sin,cos,min,max,abs,PI}=Math
const quarter=PI/2
export const clamp=(n,a=0,b=1)=>n<a?a:n>b?b:n
export const mix=(a,b,t)=>a+(b-a)*t
export const smooth=t=>(t=clamp(t))*t*(3-2*t)
export const ramp=(x,a,b)=>smooth((x-a)/(b-a))

// Cubic B-spline sheet. Past its edges it carries on straight.
function sheet({x:[x0,hx,nx],y:[y0,hy,ny],c}){
  const data=Float64Array.from(c,v=>v*1e-4),a=new Float64Array(4),b=new Float64Array(4)
  x0*=.001;hx*=.001;y0*=.001;hy*=.001
  const weigh=(w,t,n)=>{
    const i=clamp(Math.floor(t),0,n-4),f=clamp(t-i),e=t-i-f,g=1-f
    w[0]=(g*g*g-3*e*g*g)/6
    w[1]=(3*f*f*f-6*f*f+4+e*(9*f*f-12*f))/6
    w[2]=(-3*f*f*f+3*f*f+3*f+1+e*(-9*f*f+6*f+3))/6
    w[3]=(f*f*f+3*e*f*f)/6
    return i
  }
  return (x,y)=>{
    const i=weigh(a,(x-x0)/hx,nx),j=weigh(b,(y-y0)/hy,ny)
    let v=0
    for(let p=0,k=i*ny+j;p<4;p++,k+=ny)v+=a[p]*(b[0]*data[k]+b[1]*data[k+1]+b[2]*data[k+2]+b[3]*data[k+3])
    return v
  }
}
const fit=Object.fromEntries(Object.entries(tables).map(([name,table])=>[name,sheet(table)]))

// Rounded joins of two fields that are positive outside the body. The third
// power keeps the curvature of the rounding continuous with both sheets.
export const inter=(a,b,k)=>{const h=k>0?max(k-abs(a-b),0)/k:0;return max(a,b)+h*h*h*k/6}
export const union=(a,b,k)=>-inter(-a,-b,k)

// Chart round the car: s runs from the middle of the nose (0) along the flank to
// the middle of the tail, r is the distance from the spine.
export const spine={front:-1.15,rear:1.2,turn:1.4}
export const around=2*spine.turn+spine.rear-spine.front
export function chart(x,z){
  x=abs(x)
  if(z<spine.front)return [atan2(x,spine.front-z)/quarter*spine.turn,hypot(x,z-spine.front)]
  if(z>spine.rear)return [around-atan2(x,z-spine.rear)/quarter*spine.turn,hypot(x,z-spine.rear)]
  return [spine.turn+z-spine.front,x]
}
// Direction and foot of the ray that belongs to a station.
export function station(s){
  const {front,rear,turn}=spine
  if(s<turn){const a=s/turn*quarter;return [0,front,sin(a),-cos(a)]}
  if(s>around-turn){const a=(around-s)/turn*quarter;return [0,rear,sin(a),cos(a)]}
  return [0,front+s-turn,1,0]
}

// Wheel openings, as radius from the hub by angle. Zero points backwards and
// a quarter turn is straight up.
const polar=points=>{
  const rows=points.map(([a,r])=>[a*PI/180,r]),n=rows.length-1
  const slope=rows.map((p,i)=>i&&i<n?(rows[i+1][1]-rows[i-1][1])/(rows[i+1][0]-rows[i-1][0]):0)
  return a=>{
    a=clamp(a,rows[0][0],rows[n][0])
    let i=0
    while(i<n-1&&a>rows[i+1][0])i++
    const [u,p]=rows[i],[v,q]=rows[i+1],h=v-u,t=(a-u)/h,w=1-t
    return p*w*w*(1+2*t)+q*t*t*(1+2*w)+h*t*w*(w*slope[i]-t*slope[i+1])
  }
}
export const hubs={front:-1.315,rear:1.315,height:.308}
const openings={
  front:polar([[-14,.352],[0,.348],[16,.354],[34,.362],[54,.375],[72,.383],[90,.383],[108,.379],[122,.375],[141,.363],[162,.343],[180,.324],[196,.308]]),
  rear:polar([[-14,.35],[0,.349],[9,.351],[29,.367],[49,.383],[70,.383],[90,.373],[113,.372],[132,.361],[153,.34],[170,.316],[188,.309]])
}
export const archAngle=(end,z,y)=>{
  const a=atan2(y-hubs.height,z-(end<0?hubs.front:hubs.rear))
  return a<-quarter?a+2*PI:a
}
export const archRadius=(end,a)=>(end<0?openings.front:openings.rear)(a)
export const archPoint=(end,a,d=0)=>{
  const r=archRadius(end,a)+d
  return [(end<0?hubs.front:hubs.rear)+r*cos(a),hubs.height+r*sin(a)]
}
const beyond=(end,z,y)=>{
  const dz=z-(end<0?hubs.front:hubs.rear),dy=y-hubs.height
  return hypot(dz,dy)-archRadius(end,archAngle(end,z,y))
}
// The pressed lip round each wheel: a raised band with a crisp shoulder.
const flare=(z,y)=>{
  const end=z<0?-1:1
  if(abs(z-(end<0?hubs.front:hubs.rear))>.58||y>.92)return 0
  const d=beyond(end,z,y)
  if(d>.14)return 0
  const low=ramp(y,.24,.36)
  return low*((end<0?.0125:.0135)*(1-ramp(d,.058,.112))+.0018*(1-ramp(d,.004,.02)))
}

const waist=z=>.958+.04*clamp((z+.6)/1.6)
export const doorFoot=.317
// Rocker below the doors: a rounded sill with its flange tucked under the floor.
const rocker=(z,y)=>{
  if(y>.33||z<-1.02||z>1.04)return 0
  const t=doorFoot-.006-y
  return t<0?0:.0105*ramp(t,0,.016)-.052*ramp(t,.052,.098)**2
}

const flank=(x,y,z)=>{
  const [s,r]=chart(x,z)
  let w=fit.shell(s,y)+flare(z,y)+rocker(z,y)
  // Inside the doors the skin folds away behind the glass.
  if(z<1.12&&z>-.95){
    const up=y-waist(z)
    if(up>0)w-=2.6*up*up*(1-ramp(z,.99,1.06))*ramp(z,-.95,-.86)
  }
  // The wing stays square-shouldered until it meets the windscreen pillar.
  if(z<-.84&&z>-1.3&&y>.9)w+=.012*ramp(y,.9,.985)*ramp(z,-1.3,-1.02)*(1-ramp(z,-.92,-.84))
  // Drawn 6 mm in over the front wheel, to the width that Dacia published.
  if(z<-.92&&z>-1.5&&y<.95)w-=.0066*ramp(z,-1.5,-1.2)*(1-ramp(z,-1.15,-.92))*(1-ramp(y,.75,.95))
  return r-w
}
export const glassAt=(z,y)=>fit.side(z,y)
const cabin=(x,y,z)=>abs(x)-fit.side(z,y)+.12*(1-ramp(z,-1.02,-.86))
const steps=rows=>z=>{
  let i=0
  while(i<rows.length-2&&z>rows[i+1][0])i++
  return mix(rows[i][1],rows[i+1][1],ramp(z,rows[i][0],rows[i+1][0]))
}
// Size of the rounding between the flank and the upper surfaces.
const rounding=steps([[-1.75,.098],[-1.55,.07],[-1.12,.068],[-.96,.046],[-.4,.046],[-.1,.07],[.95,.07],[1.25,.058],[1.7,.074]])

export const heights={
  bonnet:(x,z)=>fit.bonnet(min(z,-1.07),abs(x)),
  // The glass wraps round and down at its lower corners.
  screen:(x,z)=>fit.screen(z,abs(x))-.026*ramp(abs(x),.6,.73)*ramp(-z,.62,.9),roof:(x,z)=>fit.roof(z,abs(x)),
  back:(x,z)=>fit.back(z,abs(x)),deck:(x,z)=>fit.deck(z,abs(x))
}
// Height of the upper surfaces, positive outside.
const lid=(x,y,z)=>{
  if(z<.2){
    const glass=y-heights.screen(x,z)
    const shell=z<-.6?glass:inter(glass,y-heights.roof(x,z),.11)
    return z<-.7?union(shell,y-heights.bonnet(x,z),mix(.02,.1,ramp(abs(x),.62,.72))):shell
  }
  const roof=y-heights.roof(x,z)
  if(z<.8)return roof
  const shell=z<1.2?inter(roof,y-heights.back(x,z),.09):y-heights.back(x,z)
  return z>1.45?union(shell,y-heights.deck(x,z),.03):shell
}
export function field(x,y,z){
  let side=flank(x,y,z)
  if(z>-1.02&&z<1.64&&y>.8){
    const glass=cabin(x,y,z)
    const open=z<1.06?union(side,glass,.02):0
    // Behind the rear door the pillar runs into the wing without a break.
    const solid=z>.97?mix(side,glass,ramp(y,.99,1.09)*(1-ramp(z,1.48,1.63))):0
    side=z<.97?open:mix(open,solid,ramp(z,.97,1.06))
  }
  if(y<.6)return side
  // The shoulder rounding dies out towards the crisp trailing edge of the boot.
  let k=rounding(z)
  if(z>1.5){
    const [s]=chart(x,z)
    k=mix(k,.032,ramp(s,around-1.16,around-.82))
  }else if(z<-1.6){
    // Over the grille the bonnet ends in a tight fold. By the lamps it is soft.
    const [s]=chart(x,z)
    k=mix(mix(.022,.075,ramp(s,.38,.6)),k,ramp(s,.6,.8))
  }
  return inter(side,lid(x,y,z),k)
}

// Bumpers are mouldings of their own, clipped on below the lamps.
// The front one stands proud of the wing until it tucks in at the wheel opening.
const tuck=(z,y)=>{
  if(y<.575||z<-1.74||z>-1.3)return 0
  const near=1-ramp(beyond(-1,z,y),.004,.1)
  return near>0?near*.0255*min(1.6,((y-.575)/.071)**2.6):0
}
export const nose=(x,y,z)=>{const [s,r]=chart(x,z);return r-fit.fore(s,y)+tuck(z,y)}
// Beside the wheel the rear one is drawn as half widths: the painted part as a
// small net, the band as a straight face that leans in to the wing at its top.
const lowSide=sheet({x:[1620,40,8],y:[315,45,8],c:[
  7800,8090,8290,8410,8480,8510,8510,8480, 7780,8080,8280,8390,8450,8470,8460,8430,
  7740,8040,8240,8340,8400,8430,8390,8340, 7660,7970,8180,8290,8330,8320,8260,8225,
  7590,7880,8080,8170,8200,8180,8150,8130, 7450,7740,7940,8040,8080,8080,8070,8050,
  7310,7610,7810,7920,7980,7980,7980,7970, 7170,7480,7690,7820,7870,7890,7890,7890]})
const lowHip=(x,y,z)=>abs(x)-lowSide(z,y)
const hipTop=steps([[1.42,.672],[1.475,.685],[1.55,.7015],[1.613,.7138],[1.78,.7222],[1.94,.7305]])
// The band folds out along a crisp line 100 mm from the wheel opening.
const bandHip=(x,y,z)=>{
  const w=mix(.6435,.6235,ramp(z,1.95,1.72)),u=y-w,up=u<-.012?0:u>.012?u:(u+.012)**2/.048
  const d=.1-beyond(1,z,y),out=d<-.005?0:d>.005?d:(d+.005)**2/.02
  const face=abs(x)-.8265+(z-1.7)*(z>1.7?.1:.075)-.0125*smooth(min(1,.5+.5*out/.085)*2-1)
  return up?mix(face,field(x,y,z)-.003,min(1.06,up/(hipTop(z)-w))):face
}
const aft=(fore,blend,beside)=>(x,y,z)=>{
  const [s,r]=chart(x,z),k=blend(z),own=k>0?r-fore(around-s,y):0
  return k<1?mix(beside(x,y,z),own,k):own
}
// The corners are folded tighter than the net of the surface can draw them.
const corner=s=>inter(union((s-.53)/.135,1-(s-.665)/.15,.9),0,.4)
// The band drops straight from a crease half way up. Above it, it leans in to
// the foot of the lamps, and stands off a little where the shelf begins.
const bandFoot=steps([[.497,.7365],[.716,.7305],[.766,.728],[.84,.7222],[.99,.7138]])
export const bandCrease=s=>.6435-.003*ramp(s,.5,.66)-.017*ramp(s,.66,.92)
const bandFace=(s,y)=>{
  const w=bandCrease(s),k=mix(.014,.05,ramp(s,.6,.8)),u=y-w
  const up=u<-k/2?0:u>k/2?u:(u+k/2)**2/(2*k)
  const face=fit.band(s,.602+.3*(min(y,w)-.602))+.0025*(1-ramp(s,.4,.5))+.026*corner(s)
  if(!up)return face
  const top=bandFoot(s)
  return face-(face-fit.shell(around-s,top)-.0015-.019*(1-ramp(s,.495,.59)))*min(1.05,up/(top-w))
}
export const tailBand=aft(bandFace,z=>ramp(z,1.72,1.85),bandHip)
// Below the crease the painted part curves under the car, faster than the
// coarse net of the surface can follow.
const under=y=>{const t=max(0,min(1,(y-.262)/.278));return (1-t)**2*(.01633-t*(.10593+t*(.18707-t*.27045)))}
const lower=aft((s,y)=>{
  // Above the groove it stands almost straight and only just turns in.
  const u=y-.47,up=u<-.02?0:u>.02?u:(u+.02)**2/.08
  return fit.aft(s,y-up)-under(y)-up*up*mix(.1,.62,ramp(s,.36,.5)*(1-ramp(s,.68,.8)))+.0085*ramp(y,.4,.52)*ramp(s,.29,.35)*(1-ramp(s,.385,.47))+.027*corner(s)-.0028*ramp(s,.42,.5)*(1-ramp(s,.6,.68))+.012*ramp(s,.72,.8)*(1-ramp(y,.53,.6))*ramp(y,.32,.48)
},z=>ramp(z,1.7,1.84),lowHip)
// Its upper edge runs up behind the band, which overhangs it by 5 mm.
export const tailSkirt=(x,y,z)=>{
  const own=lower(x,y,z)
  return y<.5?own:inter(own,tailBand(x,y,z)+.0052-.06*(1-ramp(y,.5,.556)),.008)
}

// Outward unit normal of any of the fields.
export function slope(f,[x,y,z],d=.0012){
  const n=[f(x+d,y,z)-f(x-d,y,z),f(x,y+d,z)-f(x,y-d,z),f(x,y,z+d)-f(x,y,z-d)]
  const l=hypot(...n)||1
  return n.map(v=>v/l)
}
// First point where a ray from inside the body leaves the field.
export function cast(f,[ox,oy,oz],[dx,dy,dz],near=0,far=2.4){
  const at=t=>f(ox+dx*t,oy+dy*t,oz+dz*t)
  let a=near,b=far,fa=at(a)
  if(fa>0)return [ox+dx*a,oy+dy*a,oz+dz*a]
  const step=(far-near)/24
  for(let t=near+step;t<=far+1e-9;t+=step){
    const v=at(t)
    if(v>0){b=t;break}
    a=t;fa=v
  }
  let fb=at(b)
  for(let i=0;i<40&&b-a>1e-7;i++){
    let t=i%3===2?(a+b)/2:a-fa*(b-a)/(fb-fa)
    if(!(t>a&&t<b))t=(a+b)/2
    const v=at(t)
    if(abs(v)<1e-7){a=b=t;break}
    if(v>0){b=t;fb=v}else{a=t;fa=v}
  }
  const t=(a+b)/2
  return [ox+dx*t,oy+dy*t,oz+dz*t]
}

// Half width of the painted side at a height, and height of the upper surfaces.
export const sideAt=(z,y)=>cast(field,[.3,y,z],[1,0,0],0,.75)[0]
export const topAt=(x,z)=>cast(field,[x,.55,z],[0,1,0],0,1.1)[1]
export const wrap=(u,y)=>{
  const [x,z,dx,dz]=station(u/3*around)
  return cast(field,[x,y,z],[dx,0,dz],.3,1.3)
}

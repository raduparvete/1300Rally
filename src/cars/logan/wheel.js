import {cut,lattice,lay,spread,raw} from './cut.js'
import {loft,fan,count} from './fit.js'
import {write} from './letters.js'
import {cupWheel} from './cup.js'
import {seq,tau} from '../dacia1300/extSurface.js'

// A 185/65 road tyre on a 15-inch steel wheel, with the silver six-spoke cover
// of the better equipped cars. Real sizes in metres, x pointing away from the car.
const {cos,sin,PI,hypot,sqrt,abs,min,max}=Math
const ramp=(v,a,b)=>{const t=max(0,min(1,(v-a)/(b-a)));return t*t*(3-2*t)}

// Surface turned round the axle. A run is a smooth stretch of the section, given
// as [outwards, radius]. Creases separate one run from the next.
export function turned(b,mat,runs,n=72){
  for(const run of runs)
    lay(b,mat,loft(run.map(([x,r])=>seq(n,0,tau).map(a=>[x,r*cos(a),-r*sin(a)]))),null)
}
// The same with a texture that runs round the wheel: along counts repeats, v(x,r)
// goes across.
function wrapped(b,mat,run,n,along,across){
  const rows=run.map(([x,r])=>seq(n,0,tau).map(a=>[x,r*cos(a),-r*sin(a)])),mesh=loft(rows)
  let i=0
  lay(b,mat,mesh,()=>{const j=Math.floor(i/(n+1)),k=i%(n+1);i++;return [along*k/n,across(...run[j])]})
}

const wall=[[.0792,.2035],[.0832,.208],[.0878,.216],[.0918,.2275],[.094,.2405],[.0945,.2515],[.0934,.2635],[.0905,.2755],[.0862,.2855],[.0815,.2925]]
const shoulder=[[.0815,.2925],[.0765,.2975],[.0705,.3012],[.0645,.3031],[.056,.3047],[.041,.3062]]
const crown=x=>.308-1.07*x*x
// The rubber the ribs stand on. It shows between the blocks of the other tyres.
const casing=[[.0815,.2925],[.0764,.2949],[.0657,.298],[0,.2985]]
export const wallSpan=[.2035,.2925],treadSpan=.0885
export function roadTyre(b,m){
  const across=(x,r)=>(r-wallSpan[0])/(wallSpan[1]-wallSpan[0])
  const reach=(x,r)=>.5+.5*Math.sign(x)*(abs(x)<.056?abs(x):.056+hypot(abs(x)-.056,r-.3047))/treadSpan
  for(const s of [-1,1]){
    const flip=run=>s<0?run.map(([x,r])=>[-x,r]).reverse():run
    wrapped(b,m.tire,flip(wall),96,2,across)
    wrapped(b,m.tire,flip(casing),96,2,across)
    wrapped(b,m.tread,flip(shoulder),96,16,reach)
    // Two ribs a side, with a deep groove on either side of the inner one.
    wrapped(b,m.tread,flip([[.033,crown(.033)],[.02,crown(.02)],[.0045,crown(.0045)]]),96,16,reach)
    for(const [p,q] of [[.041,.033]])turned(b,m.grille,[flip([[p,crown(p)-.0008],[p-.0008,.2995]]),flip([[p-.0008,.2995],[q+.0008,.2995]]),flip([[q+.0008,.2995],[q,crown(q)]])],64)
    turned(b,m.grille,[flip([[.0045,crown(.0045)],[.0038,.3]]),flip([[.0038,.3],[0,.3]])],64)
  }
}

// Outline of one window between two spokes, as [along its middle line, across].
// It is drawn from the tip out one side and back down the other.
function window(half,outer,corner=.0075,tip=.0055){
  const c30=cos(PI/6),s30=.5,at=(t,w)=>[t*c30+w*s30,t*s30-w*c30]
  const a=at(.06,half),q=at(.185,half+.0062),l=hypot(q[0]-a[0],q[1]-a[1]),d=[(q[0]-a[0])/l,(q[1]-a[1])/l],n=[d[1],-d[0]]
  // Middle of the rounding at the tip, on the middle line of the window.
  const t0=-(a[1]+n[1]*tip)/d[1],p0=a[0]+d[0]*t0+n[0]*tip
  // Middle of the rounding at the outer corner.
  const o=[a[0]+n[0]*corner,a[1]+n[1]*corner],B=o[0]*d[0]+o[1]*d[1],C=o[0]**2+o[1]**2-(outer-corner)**2,t1=-B+sqrt(B*B-C)
  const e=[o[0]+d[0]*t1,o[1]+d[1]*t1],out=Math.atan2(e[1],e[0]),side=Math.atan2(-n[1],-n[0])
  const one=[]
  for(let i=0;i<=6;i++){const g=PI+(side-PI)*i/6;one.push([p0+tip*cos(g),tip*sin(g)])}
  for(let i=0;i<=6;i++){const g=side+(out-side)*i/6;one.push([e[0]+corner*cos(g),e[1]+corner*sin(g)])}
  for(let i=1;i<=5;i++){const g=out*(1-i/5);one.push([outer*cos(g),outer*sin(g)])}
  return [...one,...one.slice(1,-1).reverse().map(([p,q])=>[p,-q])]
}
// Rounded slot across a spoke.
const slot=(p0,p1,half,r)=>{
  const out=[]
  for(const [p,q,from] of [[p1-r,half-r,0],[p0+r,half-r,1],[p0+r,r-half,2],[p1-r,r-half,3]])
    for(let i=0;i<=3;i++){const a=(from+i/3)*PI/2;out.push([p+r*cos(a),q+r*sin(a)])}
  return out
}
const turn=(a,list)=>list.map(([p,q])=>[p*cos(a)-q*sin(a),p*sin(a)+q*cos(a)])

const face=r=>.0866+.0034*(1-(r/.2)**2)+.0024*(1-ramp(r,.0595,.0655))
const skin=(x,y,z)=>x-face(hypot(y,z))
const flat={to:([,y,z])=>[z,y],at:(u,v)=>[face(hypot(u,v)),v,u]}
const on=(list,d=0)=>list.map(([y,z])=>[face(hypot(y,z))-d,y,z])

export function wheelCover(b,m){
  const windows=[],pockets=[],nubs=[]
  for(let k=0;k<6;k++){
    windows.push(PI/6+k*PI/3)
    pockets.push([k*PI/3,slot(.0675,.0925,.0105,.0045),.0095],[k*PI/3,slot(.1725,.1845,.0062,.002),.0035])
  }
  const edge={inset:0,roll:.0022,depth:.0035}
  const levels=[[0,0,0],[.0057,.0006,.0012],[.0135,.004,.006],[.026,.0088,.0155]]
  const rounds=levels.map(([d,w,o])=>[d,count(window(.0315+w,.1868-o,.0075-.12*w,.0055-.2*w),44,true)])
  const pierced=windows.map(a=>[[edge,on(turn(a,rounds[0][1]))]])
  const dimple=pockets.map(([a,list,d])=>[[{inset:0,roll:.0015,depth:d},on(turn(a,spread(list,.0048,true)))]])
  const rim=seq(84,0,tau).slice(0,-1).map(a=>[.1928*cos(a),.1928*sin(a)])
  lay(b,m.rim,cut(skin,flat,[[[raw,on(rim)]],...pierced,...dimple],lattice(-.19,.19,-.19,.19,.0118)),null)
  // Sloping walls of the windows, and the floors of the small recesses.
  for(const a of windows)lay(b,m.rim,loft(rounds.slice(1).map(([d,list])=>on(turn(a,list),d)),{loop:true}),null)
  for(const [a,list,d] of pockets){
    const ring=on(turn(a,list),d+.0012),mid=[0,1,2].map(k=>ring.reduce((s,p)=>s+p[k],0)/ring.length)
    lay(b,m.rim,fan(ring,mid,[1,0,0]),null)
  }
  // Rolled outer ring that covers the edge of the steel wheel.
  turned(b,m.rim,[[[.0866,.1928],[.0885,.1938],[.0896,.1962],[.0894,.1992],[.0878,.202],[.0848,.2037],[.079,.2042]]],96)
  // DACIA stands proud on the hub and turns with it.
  write(b,m.rim,skin,(u,v)=>{const w=v-3*u*u;return [face(hypot(u,w)),w,-u]},'DACIA',{x0:-.051,x1:.049,y0:-.0085,tall:.0225,slant:.1,w:.0026,h:.0024,step:.007})
}

// What shows through the openings: a black steel wheel, deep and dark.
export function steelWheel(b,m){
  turned(b,m.grille,[[[.046,.186],[.05,.165],[.044,.14],[.046,.1],[.06,.075],[.061,.0]],[[-.082,.2035],[-.0835,.198],[-.076,.1915],[-.06,.189],[-.03,.18],[.046,.186]]],48)
  // Its hub, out of sight until the wheel comes off the car.
  turned(b,m.steel,[[[.0565,.055],[.0575,.03],[.0575,.0002]]],24)
}

// The template of the game is turned up to size later on, so hand the parts over
// in its own measure.
export function loganWheel(batch,m,entry,wide,tall){
  const b={add:(mat,g)=>batch.add(mat,g.scale(1/wide,1/tall,1/tall))}
  roadTyre(b,m)
  if(m.cup)return cupWheel(b,m)
  steelWheel(b,m)
  wheelCover(b,m)
}

import {mix,seq,pi,smooth,clamp} from '../dacia1300/extSurface.js'

export const sideUV=s=>(_u,_t,[,y,z])=>[.5-s*z/4.8,y/1.132]
// Flat outer face, a tight shoulder, then a slope down to the wing.
const rows=[0,.03,.2,.42,.475,.52,.565,.62,.7,.8,.89,.95,1]
const box=t=>t<.44?1:t<.56?1-1.6*(t-.44)**2/.12*.9:mix(1-1.6*.12*.9,.045,Math.min(1,(t-.56)/.4)**.92)

// Riveted box over a wheel, in the colour of the flank it sits on. It starts at
// the cut-out in the wing and runs down in front of and behind the wheel as far
// as the skirts. Widths are measured outwards from the edge of the opening.
// `long` stretches the lower part along the flank until it meets the bumper.
export function boxArch(b,m,p,s,rear,{top=.12,fore=.075,aft=.075,long=[0,0],legs=[.17,.17],scoop}){
  const z0=(rear?1:-1)*p.axle,[w,start,rise,power]=p.arch(rear),reach=p.reach[rear?1:0]
  const skin=m.side[(s+1)/2],uv=sideUV(s)
  // Down one side, over the wheel and down the other. The nose is at -z.
  const drop=(y,dir)=>({dir,leg:true,y})
  // A leg that ends above the sill cuts the curve short instead.
  const cut=y=>y>start?Math.asin(((y-start)/rise)**(power/2)):0
  const path=[...(legs[0]<start?seq(5,legs[0],start).slice(0,-1).map(y=>drop(y,-1)):[]),
    ...seq(46,pi-cut(legs[0]),cut(legs[1])).map(a=>({a})),
    ...(legs[1]<start?seq(5,start,legs[1]).slice(1).map(y=>drop(y,1)):[])]
  const stretch=(y,dir)=>long[dir<0?0:1]*smooth((.55-y)/.1)
  const mouth=z0-w-fore,open=y=>scoop?smooth((y-scoop[0]+.02)/.04)*(1-smooth((y-scoop[1])/.05)):0
  const edge=q=>{
    if(q.leg)return {z:z0+q.dir*w,y:q.y,nz:q.dir,ny:0,wide:q.dir<0?fore:aft,far:stretch(q.y,q.dir)}
    const c=Math.cos(q.a),nz=Math.sign(c)*Math.abs(c)**(2/power),ny=Math.max(0,Math.sin(q.a))**(2/power)
    const y=start+ny*rise
    return {z:z0+nz*w,y,nz,ny,wide:mix(top,c<0?fore:aft,smooth(Math.abs(c)**1.5)),far:stretch(y,nz)}
  }
  const at=(q,t,lift=0)=>{
    const {z,y,nz,ny,wide,far}=edge(q),gape=nz<0?open(y)*smooth((-nz-.35)/.3):0
    const zz=mix(z+nz*(wide+far)*t,mix(z,mouth,t),gape),yy=y+ny*wide*t*(1-gape)
    const side=p.sideWidth(zz,Math.max(yy,p.floor(zz))),out=reach-.03*smooth((yy-.56)/.26)
    const fall=mix(box(t),Math.sqrt(1-t*t),clamp(far*6))
    return [s*(mix(side,out,mix(fall,1,gape))+lift),yy,zz]
  }
  const order=s<0?path:path.slice().reverse()
  // The edge is folded in. Behind it the inside is black as far as the wheelhouse.
  b.grid(skin,order,[-1,-.5,-.15,...rows],(q,t)=>{
    if(t>=0)return at(q,t)
    const [x,y,z]=at(q,0),{ny,nz}=edge(q)
    return [x+s*.02*t,y+ny*.003*Math.sqrt(-t),z+nz*.003*Math.sqrt(-t)]
  },uv)
  b.grid(m.grille,order,[0,1],(q,v)=>{
    const [x,y,z]=at(q,0),deep=s*(p.sideWidth(z,Math.max(y,p.floor(z)))-.03)
    return [mix(x-s*.018,deep,v),y+.004,z]
  })
  b.line(m.seals,path.map(q=>at(q,1,.0008)),.0022,5,96)
  // Flush rivets along the flange.
  for(const q of path.filter((q,i)=>i%4===2)){
    if(edge(q).nz<0&&open(edge(q).y)>.2)continue
    const [x,y,z]=at(q,.965,.0014)
    b.cyl(m.steel,[x,y,z],.0052,.0034,'x',9)
  }
  if(scoop){
    // Air for the engine goes in ahead of the rear wheel.
    const [low,high]=scoop,face=y=>p.sideWidth(mouth,y)
    b.grid(m.grille,s>0?[1,0]:[0,1],seq(4,low+.018,high+.006),(u,y)=>[s*mix(face(y)-.004,reach-.006,u),y,mouth+.075])
    b.grid(m.grille,[0,1],seq(4,low+.018,high+.006),(u,y)=>[s*(face(y)+.0015),y,mouth+.075*u])
    b.grid(m.grille,[0,1],seq(4,low+.018,high+.006),(u,y)=>[s*(reach-.007),y,mouth+.003+.072*u])
    for(let i=1;i<6;i++){
      const y=mix(low,high,i/6)
      b.box(m.slats,[s*(face(y)+reach)*.5,y,mouth+.03],[reach-face(y)-.006,.006,.034],.002,[-.22,0,0])
    }
  }
}

// Broad flaps hang behind all four wheels.
export function mudflap(b,m,p,s,rear,half=rear?.142:.122,off=.012){
  const z=(rear?1:-1)*p.axle+p.arch(rear)[0]+.012,x=s*(p.track*.5+off)
  b.grid(m.rubber,[1,.9,.3,-.3,-.9,-1],[0,.12,.5,.86,1],(u,v)=>[x+half*u,mix(.36,.098,v)+.012*v**8*u**6,z+.05*v*v+.01*u*u])
  b.box(m.steel,[x,.342,z+.006],[2*half,.026,.008],.002)
  for(const u of [-.8,-.27,.27,.8])b.cyl(m.trim,[x+half*u,.342,z+.012],.0055,.006,'z',8)
}

// Called for each wheel opening while the wings are pressed.
export function dressMaxi(b,m,p,s,rear){
  boxArch(b,m,p,s,rear,rear?{top:.135,fore:.155,aft:.1,long:[0,.36],legs:[.34,.39],scoop:[.375,.61]}:
    {top:.125,fore:.08,aft:.034,long:[.245,0],legs:[.41,.3]})
  mudflap(b,m,p,s,rear)
}

export function dressVarf(b,m,p,s,rear){
  boxArch(b,m,p,s,rear,rear?{top:.12,fore:.09,aft:.13,long:[0,.2],legs:[.39,.4]}:
    {top:.12,fore:.1,aft:.07,long:[.12,0],legs:[.4,.36]})
  mudflap(b,m,p,s,rear,.125,0)
}

export function dressCoasta(b,m,p,s,rear){
  boxArch(b,m,p,s,rear,rear?{top:.092,fore:.016,aft:.1,long:[0,.05],legs:[.27,.3]}:
    {top:.092,fore:.075,aft:.062,long:[.05,0],legs:[.15,.25]})
}

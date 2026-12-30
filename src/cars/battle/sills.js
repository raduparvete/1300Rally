import {mix,seq,pi,smooth} from '../dacia1300/extSurface.js'
import {loganRail} from '../logan/armour.js'

// Four pickup points for jacking and recovery, tucked under the door
// shuts. The pressed rails can shear from their own side of the floor.
function rocker(b,m,p,s){
  const coupe=p?.sport,compact=p?.eleven,deep=coupe||m.gordini
  const w=compact?.736:coupe?.804:.805
  const low=compact?.191:deep?.205:.234,high=coupe?.35:compact?.248:.325
  const half=compact?.756:coupe?.729:.839
  const foot=deep?.038:.013
  const at=(u,t,d=0)=>{
    const tip=smooth((Math.abs(u)-.734)/.266)
    const x=w+t*.009-.017*u*u+foot*tip+d
    return [s*x,mix(low,high,t)+.008*tip,u*half]
  }
  const span=seq(32,-1,1)
  const wall=[[1.03,-.103],[1.031,-.018],[.99,.001],[.956,.004],
    [.24,.006],[.17,foot*.65],[.104,foot],[.012,foot],[-.021,foot-.009],
    [-.026,-.058],[.39,-.093],[1.03,-.103]]
  const face=deep?m.ivory:m.slats
  b.grid(face,span,wall,(u,[t,d])=>at(u,t,d))
  for(const z of [-1,1]){
    b.grid(m.slats,1,wall,(k,[t,d])=>at(z,mix(t,.5,k),mix(d,-.029,k)))
    // Welded lifting socket and the painted arrow above it.
    const u=z*.774
    b.box(m.steel,at(u,.418,.003),[.019,.044,.085],.004)
    b.box(m.grille,at(u,.419,.015),[.008,.026,.067],.002)
    b.grid(deep?m.stripe:m.red,1,1,(v,t)=>at(u+.028*t*(2*v-1),.688+.252*t,.01))
    for(const a of [.08,.44,.89])b.cyl(m.trim,at(a*z,.766,.007),.0045,.006,'x',7)
    b.rod(m.steel,at(.72*z,.332,-.174),at(.72*z,.321,-.03),.023)
  }
  if(deep||m.works)b.grid(m.stripe,span,1,(u,t)=>at(u,.048+.067*t,foot+.0012))
  else b.grid(m.trim,span,1,(u,t)=>at(u,.129+.103*t,foot+.001))
}

// Rock sliders bear on the load-bearing rails, with a folded tread on
// the work truck and bare round tube and triangulated stays on the Raid.
function slider(b,m,p,s){
  const raid=p.raid,x=raid?.87:.842,h=raid?.332:.301
  const a=raid?.838:.893
  const pos=(u,d=0,dy=0)=>[s*(x+d),h+dy,u*a]
  const line=[pos(-1,-.138,.062),pos(-.932,-.016,.031),pos(-.841),pos(0),
    pos(.838),pos(.91,-.007,.014),pos(1,-.129,.085)]
  b.line(m.slats,line,.031,9,38)
  b.rod(m.steel,pos(-.934,-.089),pos(.934,-.089),.029,8)
  for(const i of [-.786,-.296,.334,.786]){
    b.rod(m.slats,pos(i,-.243,.054),pos(i,-.012),.026,7)
    b.box(m.steel,pos(i,-.071,.015),[.082,.041,.067],.004)
    if(raid)b.rod(m.steel,pos(i,-.002),pos(i-.125,-.109,.046),.014)
  }
  if(raid){
    for(const a of [-.714,.711]){
      b.rod(m.red,pos(a-.031),pos(a+.031),.032,10)
      b.rod(m.slats,pos(a+.031),pos(a+.083),.032,10)
    }
  }else{
    b.grid(m.slats,seq(20,-.865,.865),[[-.071,.026],[.006,.037],[.036,.026],[.036,.003]],
      (u,[d,y])=>pos(u,d,y))
    for(let i=-13;i<=13;i++)b.box(m.steel,pos(i*.06,-.009,.036),[.062,.009,.017],0,[0,.26*s,0])
    for(const a of [-.79,.79]){
      b.box(m.stripe,pos(a,.006),[.072,.075,.09],.007)
      b.cyl(m.trim,pos(a,.042),.011,.006,'x',6)
    }
  }
}

export function rubRail(b,m,p,s){
  if(p?.logan)loganRail(b,m,s)
  else if(p?.pickup)slider(b,m,p,s)
  else rocker(b,m,p,s)
}

// The four families have different superellipses and the saloon's rear
// arch covers more of the tyre than the front. Pull a rolled return out
// of the actual sheet instead of fitting a circular outline to the car.
export function wheelTrim(b,m,s,axle,arch,width,floor,track){
  const [radius,base,height,n]=arch
  const sport=m.family==='sport',small=m.family==='eleven',truck=m.family==='pickup'
  const fast=sport||m.gordini||m.works
  const steel=truck||small||m.estate||m.gordini
  const reach=truck?.029:sport?.048:small?.012:m.works?.035:m.estate?.018:.009
  const roll=truck?.059:sport?.068:small?.03:m.works?.053:m.estate?.044:.021
  const skin=steel?m.slats:m.arch
  const rows=seq(44,0,pi)
  function point(a,t,d=0){
    const c=Math.cos(a),r=Math.max(0,Math.sin(a))**(2/n)
    const h=t*roll*(1-.38*c*c)
    const z=axle+Math.sign(c)*Math.abs(c)**(2/n)*(radius+h)
    const y=base+r*(height+h)
    const x=width(z,y)
    const offset=.002+reach*(.45+.55*r)*(1-smooth((t-.155)/.78))
    return [s*(x+offset+d),y,z]
  }
  const lip=[0,.036,.089,.161,.237,.41,.69,.856,.926,.977,1]
  b.grid(skin,rows,lip,(a,t)=>point(a,t,.003*(1-smooth((t-.043)/.16))-.0037*smooth((t-.972)/.028)))
  b.grid(m.rubber,rows,[0,.084,.87,1],(a,v)=>{
    const [x,y,z]=point(a,0,.002)
    return [mix(x,s*(width(z,y)-.018),v),y-.006*smooth(v*8),z]
  })
  for(const a of [0,pi])b.grid(skin,lip,[0,1],(u,v)=>{
    const [x,y,z]=point(a,u)
    const h=mix(y,floor(z),v)
    return [mix(x,s*width(z,h),v),h,z]
  })
  if(fast||truck){
    for(const a of seq(6,.154,pi-.154)){
      const [x,y,z]=point(a,.79,.002)
      b.cyl(m.rubber,[x,y,z],.0075,.005,'x',8)
      b.cyl(m.trim,[x+.003*s,y,z],.0048,.006,'x',6)
    }
  }
  // A clamped flexible sheet with a sprung-back lower edge. The outer
  // corners are rounded and the mounting screws go through the clamp.
  const leading=axle<0,high=truck?.415:.337
  const centre=track/2+.011,half=truck?.121:small?.094:.107
  const z=axle+radius+.019
  const flap=(u,v,d=0)=>[s*(centre+u*half+.004*v),
    mix(high,truck?.124:small?.116:.088,v)+.021*u**8*v**8,
    z+v*v*(leading?.058:.074)+.012*u*u*v+d]
  const across=[-1,-.968,-.826,-.55,0,.55,.826,.968,1]
  const down=[0,.108,.237,.66,.821,.933,.969,1]
  const red=!m.family&&!m.estate&&!m.works
  const sheet=red?m.red:m.rubber
  b.grid(sheet,across,down,flap)
  b.grid(sheet,across,1,(u,t)=>flap(u,1,-t*.008))
  for(const a of [-1,1])b.grid(sheet,down,1,(v,t)=>flap(a,v,-t*.008))
  b.grid(steel?m.ivory:red?m.slats:m.trim,across,1,(u,v)=>flap(u*.904,.776+v*.083,.002))
  b.box(m.slats,flap(0,.124),[half*2,.036,.024],.005)
  for(const i of [-1,0,1])b.cyl(m.trim,flap(i*.82,.124,.012),.006,.009,'z',6)
}

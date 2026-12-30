import {RepeatWrapping} from 'three'
import {batch,mix,outline,seq,smooth,tau} from './extSurface.js'
import {windscreen,sideGlass,rearEdge} from './extBody.js'
import {luggageFinish} from './cargoSurfaces.js'
import {pressParts} from './deformation.js'

// Visible over the front seats. Follow the top of the tilted rear squab
// around its rolled edge. Form the pleats in section so they catch the sun
// at glancing angles and the piping stays seated under suspension travel.
function bench(b,m,vinyl){
  const sections=[
    [.762,.754],[.834,.777],[.901,.799],[.928,.816],[.944,.828],
    [.953,.841],[.959,.861],[.962,.891],[.958,.928],[.95,.951],[.923,.97]
  ]
  const cross=(x,i)=>{
    const [y,z]=sections[i]
    const u=Math.abs(x)
    const inset=smooth((u-.114)/.027)*smooth((.564-u)/.021)
    const wrap=smooth((.962-z)/.1)
    const seam=(.5+.5*Math.cos(tau*(u-.132)/.035))**4
    const press=wrap*(.0036*seam*inset+.0033*smooth((.018-Math.abs(u-.119))/.014))
    return [x,y+.006*(1-Math.cos(14*x))-.014*smooth((u-.62)/.055)-press,
      z+.005*Math.cos(11.4*x)+.0045*Math.sin(33*x)*(.962-z)+press]
  }
  b.grid(vinyl,seq(336,-.674,.674),sections.map((_,i)=>i),cross,
    (x,i,[_,y,z])=>[x*4.15,(z+y*.75)*4.15])
  b.line(m.seat,seq(48,-.666,.666).map(x=>cross(x,7)),.0033,7,70)
  for(const s of [-1,1]){
    for(const x of [.119,.565])b.line(m.seat,sections.slice(0,8).map((_,i)=>cross(x*s,i)),.0027,6,25)
  }
}

function parcelShelf(b,m,cloth){
  const deck=(u,v)=>{
    const x=u*(.681-.043*v)
    return [x,.953+.012*v-.006*x*x-.003*Math.sin(v*3.14),.949+v*(.561-.034*u*u)]
  }
  b.grid(cloth,seq(44,-1,1),16,deck,(u,v,[x,_,z])=>[x*3.6,z*4])
  b.line(m.rubber,seq(25,-1,1).map(u=>deck(u,.962)),.0056,7,38)
  for(const s of [-1,1]){
    b.line(m.seat,seq(18).map(v=>deck(s*.979,v)),.0074,7,24)
    for(const v of [.141,.893]){
      const [x,y,z]=deck(s*.813,v)
      b.cyl(m.rubber,[x,y,z],.011,.003,'y',14)
      b.blob(m.steel,[x,y+.002,z],[.008,.0026,.008])
    }
  }
  // Inner return of the rubber frame and the moulding around the curved
  // C-pillars. The glass itself moves with each recorded impact.
  const rear=(u,v,d)=>{
    const t=.038+v*(.897-.038)
    return windscreen(1,(2*u-1)*rearEdge(t),t,d)
  }
  b.line(m.rubber,outline(rear,.044,.113,-.012,6,18),.013,9,118,true)
  b.line(m.steel,outline(rear,.044,.113,-.026,6,18),.0025,6,114,true)
  for(const s of [-1,1]){
    const trim=(u,t)=>{
      const [x,y,z]=windscreen(1,s*(rearEdge(t)+.013),t,-.03)
      const [a,h,r]=sideGlass(s,1.093-.235*t,t,-.027)
      const q=1-(1-u)*(1-u)
      return [mix(a,x,q),mix(h,y,u),mix(r,z,u)]
    }
    b.grid(m.lining,12,16,trim)
    b.line(m.seals,seq(16).map(t=>trim(.024,t)),.003,6,20)
  }
}

export function rearTrim(shell,m){
  const b=batch('Rear upholstery and lining')
  const vinyl=luggageFinish('Pleated rear vinyl',m.estate?0x383435:0x484443,'leather')
  const cloth=luggageFinish('Rear felt',0x474440,'canvas')
  for(const mat of [vinyl,cloth]){
    mat.map.wrapS=mat.map.wrapT=RepeatWrapping
    mat.envMapIntensity=.48
  }
  vinyl.roughness=.465
  bench(b,m,vinyl)
  if(!m.estate)parcelShelf(b,m,cloth)
  // The headlining tucks under the glass frame. The sides of the estate
  // extend over the luggage space to the steel hinge rail.
  const z1=m.estate?1.661:1.152
  const head=(u,t)=>{
    const z=mix(.53,z1,t),wrap=smooth((Math.abs(u)-.745)/.255)
    return [u*.612,1.318+.016*t-.025*u*u-.028*wrap,z]
  }
  b.grid(cloth,seq(40,-1,1),9,head,(u,t,[x,_,z])=>[x*4,z*4])
  for(const t of m.estate?[.175,.478,.781]:[.35,.86])
    b.line(m.seals,seq(42,-1,1).map(u=>head(u,t)),.0018,6,52)
  const panels=b.finish()
  const shape=pressParts(panels.children,1,m)
  shell.add(panels)
  return (visible,c)=>{
    panels.visible=visible
    if(visible)shape(c)
  }
}

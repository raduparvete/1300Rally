import {parts} from '../battle/breakage.js'
import {papucInlet} from './coachworks/sheet.js'
import {loganEnd,endAt,endBow,onWall} from './logan/ends.js'
import {panelWarp} from './dacia1300/panelWarp.js'
import {pressParts} from './dacia1300/deformation.js'
import {breakTail} from './dacia1300/breakProfile.js'
import {foundry,alloy,iron,galvanised,graphite,cavity,bright,rubber,red,baked} from './dacia1300/machining.js'

const sides=[-1,1]
const octagon=[[-1,-.62],[-.76,-1],[.76,-1],[1,-.62],[1,.62],[.76,1],[-.76,1],[-1,.62],[-1,-.62]]

// The skin curves at the ends. Model in the flat stamping frame just like
// the lamps and the original bumpers. Positive d points out at both ends.
function underBeam(b,m,p,entry,end,rival){
  const front=end<0,truck=p?.pickup,small=p?.eleven,sport=p?.sport,battle=entry?.battle
  // The Logan's bumpers are deep shells. Its body ends a hand's width inside.
  const inset=p?.logan
  const z=inset?endAt[front?'front':'rear']:front?p?.nose??-1.988:p?.tail??(m.estate?breakTail:2.172)
  const at=inset&&!front?onWall:(x,y,d)=>[x,y,z+end*(inset?d-endBow(x):d)]
  const bank=truck&&!front?.009:0
  const skin=rival?m.arch:alloy(entry?.colour??m.ivory.color,.46,.19)
  const dark=rival?m.grille:cavity,plate=rival?m.slats:graphite,steel=rival?m.steel:iron
  const edge=rival?m.trim:galvanised,wire=rival?m.rubber:rubber
  const h=front?truck?.46:small?.385:sport?.464:.41:truck?.452:small?.437:sport?.432:.42
  const span=truck?.467:small?.407:battle||inset?.448:sport?.413:front?m.tour?.496:m.classic?.381:.4:.416

  // Fold a stamped bead, crossmember or return in short sections so it
  // buckles with local strikes instead of bridging across the dent.
  function strip(mat,x0,x1,profile){
    b.grid(mat,Math.ceil(Math.abs(x1-x0)/.043),profile,(u,[y,d])=>at(x0+u*(x1-x0),y,d+bank))
  }
  function bead(x0,x1,y,d){
    strip(skin,x0,x1,[[y-.014,-.002],[y-.004,d],[y+.004,d],[y+.014,-.002]])
    strip(plate,x0,x1,[[y-.012,.001],[y-.008,d*.62]])
  }
  function face(mat,x,y,w,r,d){
    b.grid(mat,3,[-1,-.62,.62,1],(u,v)=>at(x+(2*u-1)*w*(Math.abs(v)===1?.76:1),y+r*v,bank+d))
  }
  function slot(x,y,w,r,d=.012){
    // Recesses in the reinforcement. A returned edge stops an oblique
    // view from reading the dark opening as a decal.
    b.grid(steel,octagon,[0,1],([a,k],u)=>at(x+a*(w+.006*u),y+k*(r+.005*u),bank+d+.005-u*(d+.009)))
    face(dark,x,y,w,r,d+.004)
  }
  function mount(x,s){
    // Factory doubler and remaining box-section horn. Sheared steel is
    // bright only along the irregular broken edge, hollow behind it.
    const tip=(a,k)=>bank+(s===end?.077:.052)+.009*s*a-.007*k+.006*a*k
    face(steel,x,h,.084,.05,.015)
    b.grid(plate,octagon,[0,1],([a,k],u)=>at(x+a*(.09-.006*u),h+k*(.055-.005*u),bank-.004+.019*u))
    face(dark,x,h,.045,.032,.018)
    for(const [mat,outer,inner] of [[plate,1.08,1.08],[edge,1.08,.93],[rival?wire:baked,.93,.93]]){
      b.grid(mat,octagon,[0,1],([a,k],u)=>{
        const w=outer+(inner-outer)*u
        const reach=outer===inner?outer>1?u:1-u:1
        return at(x+a*.044*w,h+k*.031*w,bank+.01+reach*(tip(a,k)-bank-.01))
      })
    }
    for(const side of sides){
      const a=x+.064*side
      b.cyl(plate,at(a,h,bank+.016),.013,.005,'z',10)
      if(!rival){
        b.cyl(edge,at(a,h,bank+.019),.011,.003,'z',12)
        b.cyl(side===s?dark:bright,at(a,h,bank+.021),.0075,side===s?.002:.011,'z',side===s?10:6)
      }
    }
  }

  // The pickup had an air duct beneath the number plate. Reveal the
  // recess through the actual hole, back to the radiator matrix and tank.
  if(inset){
    loganEnd(b,{front,rival,skin,dark,plate,steel,edge,wire,at,strip,bead,slot})
  }else if(front&&truck){
    const {span:u,low,high}=papucInlet
    const wall=(x,y,t)=>at(x*p.sideWidth(z,y)*u*(1+.11*t),y,.003-.083*t)
    b.grid(dark,16,5,(a,t)=>wall(a*2-1,low+(high-low)*t,1))
    for(const s of sides){
      b.grid(plate,5,2,(a,t)=>wall(s,low+(high-low)*a,t))
      const y=s<0?low:high
      b.grid(steel,14,2,(a,t)=>wall(a*2-1,y,t))
      bead(.007*s,.694*s,high+.013,.015)
      strip(plate,0,s*.327,[[low-.018,.003],[low-.009,.016],[low+.009,.016],[low+.018,-.033]])
      const x=s*.214
      b.box(steel,at(x,.496,-.029),[.018,.162,.024])
      if(!rival)b.cyl(edge,at(x,.424,.016),.008,.009,'z',6)
    }
    const count=rival?5:12
    for(let i=0;i<count;i++){
      const y=low+.023+i*(high-low-.032)/(count-1)
      strip(steel,-.303,.303,[[y,-.019],[y+.003,-.016]])
    }
    if(!rival)for(let i=-16;i<=16;i++)b.rod(plate,at(i*.018,.435,-.014),at(i*.018,.566,-.014),.0014,4)
    strip(plate,-.32,.32,[[.436,-.022],[.444,-.009],[.45,-.015]])
    b.line(wire,[at(-.68,.576,.01),at(-.61,.511,.019),at(-.596,.459,.027),at(-.62,.419,.03)],.006,6,9)
    b.box(plate,at(-.622,.416,.029),[.03,.026,.024],0,[.1,.2,-.37])
  }else if(front&&!p){
    // Leave the original three small intakes and side indicators clear.
    bead(-.314,.314,.419,.012)
    for(const s of sides)slot(s*.175,.413,.046,.009,.017)
  }else if(front&&small){
    // No radiator behind the 1100 nose. Just the pressing below the boot.
    bead(-.487,.487,.483,.014)
    for(const s of sides){
      bead(.08*s,.305*s,.368,.017)
      slot(s*.208,.423,.064,.017)
    }
    slot(0,.412,.018,.018)
  }else if(front||small){
    // Sport front / 1100 rear engine end. Separate rows of cooling slots.
    const y=front?.419:.433
    for(const s of sides){
      bead(s*.008,s*.322,y+.05,.015)
      for(let i=0;i<2;i++)slot(s*(.087+i*.148),y,.061,.018)
    }
  }else{
    // Behind the rear bumper is the lower crossmember. Papuc has a
    // taller exposed channel under the drop gate and over the chassis.
    const y=truck?.454:sport?.426:m.estate?.423:.422,r=truck?.046:.026
    const mat=truck?steel:skin
    for(const s of sides){
      strip(mat,0,.678*s,[[y-r-.018,-.003],[y-r,.014],[y+r,.014],[y+r+.014,-.002]])
      strip(plate,0,.678*s,[[y-r-.006,.011],[y-r+.002,.015]])
      if(truck||sport)for(const x of [.133,.281])slot(s*x,y,truck?.053:.039,truck?.019:.012,.022)
      else slot(s*(m.estate?.24:.187),y,m.estate?.045:.062,.013,.022)
      if(sport)bead(.045*s,.323*s,y-.041,.009)
      if(truck)b.cyl(edge,at(s*.192,y+.026,.029),.008,.011,'z',6)
    }
    if(!m.estate){
      slot(0,y,.014,.014,.021)
      if(!p)b.line(wire,[at(0,y,.024),at(.012,y-.019,.036),at(.059,y-.056,.031),at(.077,y-.068,.027)],.0046,5,7)
    }
  }

  for(const s of sides){
    mount(s*span,s)
    const x=s*(truck?.661:small?.578:.624)
    slot(x,h,truck?.049:.03,truck?.022:.013)
    if(truck&&front)slot(x,h+.064,.052,.016)
    if(!rival)for(const d of sides)b.cyl(steel,at(x+.058*d,h,bank+.006),.005,.014,'z',9)
  }
  // Recoverable shell-side fitting. The long coloured loop goes with the
  // guard. Only the bent eye and a short torn end remain on the rail.
  const x=end*(span+.109)
  b.box(plate,at(x,h-.031,bank+.018),[.045,.061,.041])
  b.rod(steel,at(x,h-.041,bank+.023),at(x+.015*end,h-.079,bank+.074),.014,7)
  b.cyl(edge,at(x+.015*end,h-.08,bank+.073),.011,.047,'x',9)
  if(battle||p?.raid){
    const strap=rival?m.red:red
    b.line(strap,[at(x-.005*end,h-.085,bank+.074),at(x-.013*end,h-.109,bank+.085),
      at(x+.027*end,h-.122,bank+.053),at(x+.035*end,h-.127,bank+.046)],.009,6,7)
  }
}

export function fitAprons(entry,p,m,shell,compact){
  const warp=panelWarp(p,m.estate)
  const ends=sides.map(end=>{
    const name=end<0?'Front bumper mounts':'Rear bumper mounts'
    const b=compact?compact(name,m):foundry(name,.053)
    underBeam(b,m,p,entry,end,!!compact)
    const part=b.finish()
    // This is the outer valance, separate from the oil-stained mounting
    // and powertrain castings behind it even though both use the foundry.
    if(!compact)part.material.name='Sheared bumper steel and apron enamel'
    part.traverse(warp)
    part.visible=false
    shell.add(part)
    const press=pressParts(compact?part.children:[part],1,entry)
    return {part,press,bit:end<0?parts.front:parts.back}
  })
  return c=>{
    for(const {part,press,bit} of ends){
      const visible=!!(c?.missing&bit)
      if(visible||part.visible)press(c)
      part.visible=visible
    }
  }
}

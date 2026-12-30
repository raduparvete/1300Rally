import {mix,seq} from '../dacia1300/extSurface.js'

// Coordinates of the opening and the upholstered inner panel. Iterate
// against the sloping window ledge so its corners meet the side sheet.
export function opening(profile,die,s,rear){
  const {front,centre,back,bottom}=die
  const a=rear?centre:front,b=rear?back:centre
  const side=(u,t,d=0)=>{
    let y=mix(bottom,.927,t),z
    for(let i=0;i<3;i++){
      z=mix(a(y),b(y),u)
      y=mix(bottom,profile.belt(z),t)
    }
    return [s*(profile.sideWidth(z,y)-d),y,z]
  }
  const line=(u,t)=>d=>side(u,t,d)
  const points=[...seq(17,1,0).map(t=>line(0,t)),
    ...seq(16).slice(1).map(u=>line(u,0)),...seq(19).slice(1).map(t=>line(1,t))]
  // The gap follows the raised bead on the flank instead of cutting under it.
  const bead=!profile.bead?[]:[0,1].map(u=>seq(8,-.027,.027).map(up=>{
    let y=.7,z
    for(let i=0;i<3;i++){z=mix(a(y),b(y),u);y=profile.bead(z)+up}
    return [s*(profile.sideWidth(z,y)+.001),y,z]
  }))
  return {side,points,bead}
}

// Keep the card and the top rail on the back of the door even while
// latched. Seen through the far window, they must follow the colour skin.
export function innerFace(b,m,shape){
  const {side}=shape
  b.grid(m.seat,10,9,(u,t)=>side(u,t,.078))
  b.line(m.seals,shape.points.map(p=>p(-.001)),.0027,5,71)
  for(const run of shape.bead)b.line(m.seals,run,.0027,5,8)
  b.grid(m.slats,10,[0,.33,.74,1],(u,t)=>{
    const [x,y,z]=side(u,1,.004+.076*t)
    return [x,y-.002-.008*Math.sin(Math.PI*t),z]
  })
}

// Split the painted face of the post into the two rolled door frames and
// a recessed fixed pillar. The Sport's rear quarter light is fixed. The
// estate's cargo glass and both of its posts remain part of the shell.
export function pillars(body,m,s,wall,bands,count,reverse=false,frames=()=>.031,edges=[()=>.018,()=>.019]){
  const strip=(target,mat,a,b,depth=0)=>{
    target.grid(mat,reverse?seq(6,1,0):6,14,(u,t)=>wall(mix(a(t),b(t),u),t,depth))
  }
  for(const [i,[start,end]] of bands.entries()){
    if(!body.doors||i>count){
      strip(body,m.ivory,start,end)
      continue
    }
    const leading=i>0,trailing=i<count
    const a=leading?t=>start(t)+(trailing?frames(i,t):edges[1](t)):start
    const b=trailing?t=>end(t)-(leading?frames(i,t):edges[0](t)):end
    if(leading){
      const door=body.doors.get(s,i-1)
      strip(door,m.ivory,start,a)
      door.grid(m.rubber,1,10,(u,t)=>wall(a(t),t,-.029*u))
    }
    if(trailing){
      const door=body.doors.get(s,i)
      strip(door,m.ivory,b,end)
      door.grid(m.rubber,1,10,(u,t)=>wall(b(t),t,-.029*u))
    }
    strip(body,leading&&trailing?m.seals:m.ivory,a,b)
    if(leading&&trailing)strip(body,m.seat,start,end,-.034)
  }
}

// The return on the moving pressing is deliberately separate from the
// fixed sill and post. The weatherstrip, striker and folded flange stay
// in the aperture, the latch, crank, pull handle and pins swing away.
export const cardFace=({side})=>(u,t,d=0)=>side(u,t,.081+d)
export function revealTrim(fixed,moving,m,shape,profile,s,rear,compact=false){
  const {points,side}=shape,utility=profile.pickup||profile.logan
  const sill=side(0,0)[1]
  const lip=[0,.011,.018,.062,.078,.079]
  moving.grid(m.ivory,points,lip,(point,dx)=>point(dx))
  moving.line(m.seals,points.map(p=>p(.059)),.006,5,51)
  const face=cardFace(shape)
  // The Logan's own card swings with the door skin. The player's other
  // cars have a detailed one (cabins/doorCard.js), rivals this plain one.
  if(!profile.logan&&compact)lining(moving,m,face,side,utility,rear,s)
  moving.box(m.steel,side(1,.545,.034),[.051,.095,.013],.004)
  moving.box(m.grille,side(1,.544,.037),[.034,.022,.021])
  // Front and rear scallops go into the pillars. The buried lip of the
  // fixed sill extends down to the physical floor at the foot of the seat.
  const flange=(point,dx)=>{
    const [x,y,z]=point(dx)
    return [x,y-(y<sill+.016?.017:0),z]
  }
  fixed.grid(m.ivory,points,[.005,.047,.061,.078,.125],flange)
  fixed.line(m.rubber,points.map(p=>p(.084)),.012,6,54)
  fixed.grid(m.slats,14,3,(u,t)=>{
    const [x,y,z]=side(u,0,.112+.046*t)
    return [x,mix(y-.014,profile.logan?.322:utility?.413:.344,t),z]
  })
  for(const u of [0,1]){
    fixed.grid(m.ivory,4,16,(a,t)=>{
      const [x,y,z]=side(u,t,.053+.072*a)
      return [x,y,z+(u===0?1:-1)*.025*Math.sin(Math.PI*a)]
    })
    fixed.line(m.seals,seq(12).map(t=>side(u,t,.117)),.008)
  }
  const keeper=side(1,.552,.067)
  fixed.cyl(m.steel,keeper,.028,.022,'z',10)
  fixed.cyl(m.trim,[keeper[0],keeper[1],keeper[2]-.016],.013,.051,'z',8)
  for(const t of [.259,.795]){
    const foot=side(0,t,.038)
    fixed.box(m.steel,foot,[.064,.079,.047],.005)
    fixed.cyl(m.trim,foot,.014,.091,'y',8)
    moving.box(m.steel,side(.031,t,.039),[.029,.054,.072],.005)
  }
  // A small dark return closes the ledge where the glass disappears
  // into the door. Do not span the window itself.
  moving.line(m.rubber,seq(14).map(u=>side(u,1,.023)),.006)
}

function lining(moving,m,face,side,utility,rear,s){
  moving.grid(m.pad,12,5,(u,t)=>face(.068+.862*u,.165+.532*t,.0025))
  moving.line(utility?m.rubber:m.chrome,seq(12,.061,.942).map(u=>face(u,.715,.005)),.004)
  for(let i=0;i<5;i++){
    const t=.195+i*.095
    moving.line(m.seat,seq(9,.102,.902).map(u=>face(u,t,.004)),.0052)
  }
  const p=face(.584,.556,.022),r=rear?.229:.298
  moving.box(m.rubber,p,[.056,.059,r],.013)
  moving.line(m.slats,[face(.61,.584,.013),face(.621,.688,.046),face(.704,.789,.016)],.015)
  const [x,y,z]=face(.766,.826,.012)
  moving.box(m.slats,[x,y,z],[.019,.051,.121],.008)
  moving.box(utility?m.pad:m.chrome,[x-s*.012,y,z+.004],[.012,.013,.081],.003)
  const spindle=face(.247,.642,.012)
  moving.cyl(m.rubber,spindle,.031,.023,'x',10)
  const lever=face(.314,.513,.031)
  moving.rod(utility?m.slats:m.chrome,spindle,lever,.009,7)
  moving.cyl(m.rubber,lever,.021,.036,'x',9)
}

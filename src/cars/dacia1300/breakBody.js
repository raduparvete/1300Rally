import {mix,smooth,clamp,seq,pi,outline,windowCorners} from './extSurface.js'
import {breakTail as tail} from './breakProfile.js'
import {breakFittings} from './breakTrim.js'

// The long rear gutter ends in a rolled roof edge above the top hinge.
// The side waist carries on past the rear door, then intersects the
// inclined tailgate. It never follows the saloon boot stamping.
const sillZ=2.052,cornerY=.781,baseY=.49
const inclination=t=>sillZ-.313*t-.023*smooth((t-.882)/.118)
const slope=z=>clamp((z-sillZ)/(tail-sillZ))
const centre=[...seq(26,-.92,.92),.964,.989,1]
centre.unshift(-.989,-.964)
const edgeSteps=[0,.019,.062,.157,.316,.48,.64,.80,.935,.981,1]
const gates=[.466,.48,baseY,.493,.501,.515,.54,.572,.603,.631,.652,.68,.691,.694,.702,.71,.721,.74,.758,.769,.777]
export function breakFrame({halfWidth,belt,sideWidth,shoulderDepth,fa,floor,stamp,ridgeRows}){
  const front=fa(1),end=inclination(1)
  const rail=z=>1.319+.064*(1-(1-clamp((z-front)/1.6))**3.4)-.012*smooth((z-1.11)/.602)
  const profile={
    tail,bead:stamp,ra:inclination,roofEdge:rail,
    halfWidth:z=>halfWidth(Math.min(z,2.1))-.04*(1-Math.sqrt(1-clamp((z-tail+.056)/.056)**2)),
    ledge:z=>profile.halfWidth(z)-shoulderDepth(z),
    belt:z=>z<1.064?belt(z):belt(1.064)+.005*smooth((z-1.064)/.57)-.005*smooth((z-1.626)/.473),
    sideWidth:(z,y)=>sideWidth(z,y,profile),
    maxY:z=>z>sillZ?mix(profile.belt(sillZ),cornerY,slope(z)):profile.belt(z),
    roof:(z,u,d=0)=>{
      const t=clamp((z-front)/(end-front)),bow=1-u*u
      const crown=.046+.025*Math.sin(pi*t)-.02*smooth((t-.951)/.049)
      return [.621*u,rail(z)+d+crown*Math.max(0,bow)**.54,z+mix(-.048,.024,t)*bow]
    },
    wingSamples:start=>[...seq(20,start,sillZ),...seq(7,sillZ,tail-.054).slice(1),
      tail-.037,tail-.026,tail-.015,tail-.007,tail-.002,tail-.00018,tail]
  }
  const ridge=stamp(tail),hem=floor(tail)
  const row=y=>(y-ridge)/(y<ridge?ridge-hem:cornerY-ridge)
  profile.wingRows=[...new Set([...ridgeRows,...gates.map(row)])].sort((a,b)=>a-b)
  profile.rearRows=profile.wingRows.map(t=>mix(ridge,t<0?hem:cornerY,Math.abs(t)))
  return profile
}

function contours(frame){
  const {sideWidth,ledge,ra,roof,roofEdge,belt}=frame
  const sill=belt(sillZ)
  // q is the signed fraction of the opening. The sill, ridge and
  // window use one ring of samples on either side of the panel gap.
  const skirt=(q,y,d=0)=>{
    const x=sideWidth(tail,y),bow=1-q*q
    const press=.018*smooth((.492-Math.abs(x*q))/.064)*smooth((y-.493)/.033)*smooth((.699-y)/.034)
    const ridge=.004*smooth((y-.703)/.011)-.009*smooth((y-.769)/.012)
    return [q*x,y,tail+(ridge-press)*bow+d]
  }
  const sweep=(q,z,d=0)=>{
    const y=frame.maxY(z),k=slope(z),x=sideWidth(z,y)
    return [x*q,y+.007*(1-q*q)*(1-k),z+mix(.014,-.005,k)*(1-q*q)+d]
  }
  const glass=(q,t,d=0)=>{
    const z=ra(t),bow=1-q*q,top=roof(ra(1),q)
    const x=mix(ledge(z),.621,t)+(.011+.002*Math.cos(5.3*z))*Math.sin(pi*t)
    const dy=(1-t)*.007*bow+(top[1]-roofEdge(ra(1)))*t
    return [q*x,mix(sill,roofEdge(z),t)+dy+.62*d,z+(.014+.01*t+.011*Math.sin(t*pi))*bow+.785*d]
  }
  const lowerCut=y=>(.606+.008*smooth((y-.51)/.2))/sideWidth(tail,y)
  const margin=t=>mix(.599/ledge(sillZ),.548/.621,t)
  const midCut=z=>mix(.599,.614,slope(z))/sideWidth(z,frame.maxY(z))
  const lower=(u,y,d)=>skirt(u*lowerCut(y),y,d)
  const mid=(u,z,d)=>sweep(u*midCut(z),z,d)
  const upper=(u,t,d)=>glass(u*margin(t),t,d)
  return {skirt,sweep,glass,lowerCut,midCut,margin,lower,mid,upper}
}

// Normal around the rear corner post. Zero is flat on its own face, one is the
// shared edge, halfway between the side and the inclined tailgate.
export function cornerLight(s,w,flank){
  const side=[s,.12,0],back=[0,.59,.81],from=flank?side:back
  const shared=[side[0]*.72,.52,.62]
  return from.map((v,i)=>mix(v,shared[i],w))
}

// The same turn below the window, along the slope from the waist to the lamp.
// The incoming normal points inwards on the right-hand side.
export function wingLight(s,normal,y,z,sill){
  const away=-((y-sill)*.66+(z-sillZ)*.75),w=smooth(1-away/.08)
  if(w===0)return normal
  const size=Math.hypot(...normal),shared=cornerLight(s,1,true)
  return normal.map((v,i)=>mix(v/size,-s*shared[i],w))
}

export function closeBreak(body,m,gate,frame){
  const {skirt,sweep,glass,lowerCut,midCut,margin,lower,mid,upper}=contours(frame),{sideWidth}=frame
  const sill=frame.belt(sillZ),rail=t=>frame.roofEdge(frame.ra(t))
  const uv=(_u,_v,[x,y])=>[.5+.5*x,y]
  const bottom=frame.rearRows.filter(y=>y<=baseY+.00001)
  const pressed=frame.rearRows.filter(y=>y>=baseY-.00001)
  const angle=frame.wingSamples(0).filter(z=>z>=sillZ-.00001).reverse()
  const tRows=seq(20,0,.977)
  body.grid(m.hatch,centre,bottom,lower,uv)
  gate.grid(m.hatch,centre,pressed,lower,uv)
  gate.grid(m.hatch,centre,angle,mid,uv)
  for(const s of [-1,1]){
    const edge=(fn,cut)=>(u,v)=>fn(s*mix(cut(v),1,u),v)
    body.grid(m.hatch,edgeSteps,frame.rearRows,edge(skirt,lowerCut),uv)
    body.grid(m.hatch,edgeSteps,angle,edge(sweep,midCut),uv,(x,y,z)=>{
      const inner=midCut(z),q=Math.abs(x)/sideWidth(z,frame.maxY(z))
      return cornerLight(s,smooth((q-inner)/(1-inner)),false).map(v=>v*s)
    })
    // Light rolls round the corner between this post and the quarter panel.
    const post=edge(glass,margin)
    body.grid(m.ivory,edgeSteps,[...tRows,1],post,undefined,(x,y,z)=>{
      const t=clamp((y-sill)/(rail(1)-sill)),inner=margin(t)
      const q=Math.abs(x)/Math.abs(glass(1,t)[0])
      return cornerLight(s,smooth((q-inner)/(1-inner)),false).map(v=>v*s)
    })
    const path=[...pressed.map(y=>lower(s,y)),...angle.slice(1).map(z=>mid(s,z)),...tRows.slice(1).map(t=>upper(s,t))]
    body.line(m.seals,path,.0031,6,76)
    // Rubber and folded returns around the tailgate keep it solid when
    // the latch releases, even when seen from low down through the gap.
    body.grid(m.rubber,path,1,([x,y,z],h)=>[x+s*.003*h,y,z-.048*h])
    gate.grid(m.seals,path,1,([x,y,z],h)=>[x-s*.007*h,y-.004*h,z-.022*h])
  }
  body.line(m.seals,centre.map(u=>lower(u,baseY)),.0038,6,41)
  gate.grid(m.rubber,centre,1,(u,h)=>lower(u,baseY,-h*.043))
  const r=.93,lo=.026,hi=.91
  body.grid(m.ivory,centre,[.977,1],upper)
  gate.grid(m.ivory,centre,[0,.013,lo],upper)
  gate.grid(m.ivory,centre,[hi,.926,.955,.977],upper)
  for(const s of [-1,1])gate.grid(m.ivory,seq(5,r,1),seq(14,lo,hi),(q,t)=>upper(q*s,t))
  const rear=(u,v,d)=>upper((2*u-1)*r,mix(lo,hi,v),d)
  gate.grid(m.windows,32,14,(u,v)=>rear(u,v,-.002))
  windowCorners(gate,m,rear,.066,.148)
  // The inside mirror looks through this opening. Back the exterior
  // pressing with the return of the window seal and a vinyl liner.
  // The lining moves with the glass while the D-pillars stay fixed.
  const backing=(u,t)=>upper(u,t,-.013)
  gate.grid(m.seat,centre,[0,.013,lo],backing)
  gate.grid(m.seat,centre,[hi,.926,.955,.977],backing)
  for(const s of [-1,1]){
    gate.grid(m.seat,seq(3,r,1),seq(12,lo,hi),(q,t)=>backing(q*s,t))
    body.grid(m.seat,4,seq(12,0,.977),(u,t)=>glass(s*mix(margin(t),.997,u),t,-.021))
  }
  gate.line(m.seals,outline(rear,.066,.148,-.013,5,14),.012,8,90,true)
  // Roll the ledge forward just beneath the lower lip of the glass.
  gate.grid(m.seat,centre,4,(u,t)=>{
    const [x,y,z]=backing(u,0)
    return [x,y-.058*t,z+.023*t-.014*Math.sin(t*pi)]
  })
  gate.grid(m.seat,centre,angle,(u,z)=>{
    const [x,y,depth]=mid(u,z)
    return [x,y-.013,depth-.019]
  })
  gate.grid(m.seat,centre,[.5,.715,.782],(u,y)=>lower(u,y,-.021))
  gate.line(m.rubber,outline(rear,.066,.148,.002,6,17),.0175,8,112,true)
  gate.line(m.chrome,outline(rear,.066,.148,.0172,6,17),.0021,6,112,true)
  gate.line(m.seals,centre.map(u=>upper(u,.977,.001)),.003,6,55)
  breakFittings(body,m,gate,frame)
}

export function loadSpace(b,m,frame){
  // Flat lining under the long roof. Its rim turns up just short of the
  // pressing, which falls away towards the gutters and the tailgate.
  const rim=[0,.012,.03,...seq(8,.07,.93),.97,.988,1]
  b.grid(m.seat,rim,rim,(u,v)=>{
    const z=mix(.623,1.655,v),x=mix(-.5815,.5815,u),edge=Math.min(1-Math.abs(2*u-1),1-Math.abs(2*v-1))
    const roof=frame.roof(z,x/frame.roof(z,1)[0])[1]-.01
    return [x,Math.min(roof,1.3565+.041*(1-smooth(edge/.055))),z]
  })
  // The wide, flat loading sill gives way to a narrower carpet between
  // the wheels. Sweep the padded covers up over the steel wheelhouses.
  const top=z=>.552+.164*smooth((z-.858)/.204)*smooth((1.604-z)/.204)
  b.box(m.seat,[0,.51,1.5],[.894,.083,1.265],.012)
  b.box(m.rubber,[0,.559,1.555],[.888,.014,1.165],.005)
  for(let i=-11;i<=11;i++){
    const start=Math.abs(i)>9?1.602:.988
    b.box(m.seat,[.046*i,.567,(2.114+start)*.5],[.012,.003,2.114-start],.0014)
  }
  for(const s of [-1,1]){
    b.box(m.seat,[s*.547,.51,1.858],[.208,.082,.55],.012)
    b.box(m.rubber,[s*.506,.558,1.861],[.133,.014,.553],.004)
    // Padded inner quarter, wheel tub, latch striker and a recessed
    // bright strip at the top of the vinyl trim.
    b.grid(m.seat,seq(26,.988,sillZ),6,(z,t)=>[
      s*(frame.ledge(z)-.024-.082*t),mix(frame.belt(z)-.006,top(z)-.026,t),z])
    const tub=[[.438,0],[.44,.658],[.444,.814],[.451,.927],[.469,.985],
      [.489,1],[.617,.998],[.681,.98],[.706,.849],[.712,.702]]
    b.grid(m.seat,seq(28,.856,1.608),tub,(z,[x,t])=>[s*x,mix(.535,top(z),t),z])
    b.box(m.rubber,[s*.629,.708,2.031],[.048,.354,.108],.018,[0,-s*.38,0])
    b.line(m.trim,seq(25,1.076,2.015).map(z=>[s*(frame.ledge(z)-.029),frame.belt(z)-.041,z]),.004)
    b.box(m.trim,[s*.594,.661,2.146],[.013,.044,.032],.004)
    b.rod(m.steel,[s*.527,.634,1.535],[s*.635,.897,1.498],.009)
  }
  b.box(m.steel,[0,.521,2.142],[1.218,.028,.052],.009)
  b.box(m.seals,[0,.539,2.142],[1.18,.011,.036],.005)
}

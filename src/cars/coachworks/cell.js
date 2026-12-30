import {bucket,throughGlass} from '../raid/cell.js'
import {footwell} from '../doors/occupants.js'
import {bulkhead,cage,bareRoof,bareFloor,cagePaint} from '../wild/maxi/room.js'
import {varfCage} from '../wild/varf/bed.js'
import {coastaCage,bareRear} from '../wild/coasta/room.js'
import {seq,mix,tau,smooth,material} from '../dacia1300/extSurface.js'

// What the other cameras can see through the actual windows. Front
// seat centres follow the driver rig. The inner roof and rear deck follow
// the same body stations as the outer metal and the window seals.
function seat(b,m,p,s,seatCentre,cloth){
  const [,y,z]=p.driver,x=s*seatCentre
  if(m.raid)return bucket(b,m,cloth,x,y,z)
  const headrest=!p.eleven||!m.classic
  const h=p.eleven?.85:.914
  const pt=(u,t,d=0)=>{
    const rim=smooth((Math.abs(u)-.602)/.31)
    const pleat=.004*(.5+.5*Math.cos(u*8*tau))**3
    return [x+.259*u*(1-.096*t),y+mix(.474,h,t),z+.142+.113*t-.028*rim+pleat+d]
  }
  b.box(m.seat,[x,.704+y,z+.265],[.513,h-.392,.114],.05,[.239,0,0])
  b.grid(cloth,138,9,(u,t)=>pt(u*2-1,t))
  for(const a of [-.964,-.656,.656,.964])b.line(m.seat,seq(9).map(t=>pt(a,t,-.001)),.004)
  b.box(cloth,[x,.501+y,z-.023],[.514,.127,.507],.051,[.058,0,0])
  b.line(m.seat,seq(19).map(t=>pt(t*2-1,1,-.005)),.004,6,22)
  if(headrest){
    for(const a of [-1,1])b.cyl(m.trim,[x+a*.074,y+h+.036,z+.29],.007,.142,'y',10)
    b.box(m.seat,[x,y+h+.126,z+.294],[.267,.154,.109],.044,[.183,0,0])
    b.box(cloth,[x,y+h+.128,z+.236],[.214,.107,.026],.012,[.183,0,0])
  }
}

// Keep the top rail and inner face in their original positions. The
// bottom of the rear trim panel wraps over the top of the wheelhouse.
// Extend the rise forward a little to clear the coarser rival stations.
function quarterTrim(b,m,p,s,half,dy,edge,back){
  const y=.639+dy,x=half-.016
  if(p.pickup){
    b.box(m.seat,[s*x,y,(edge+back)*.5],[.039,.411,back-edge],.014)
    return
  }
  const section=[[-.019,.036],[-.009,0],[.012,0],[.019,.036],[.019,.973],
    [.008,1],[-.008,1],[-.019,.973],[-.019,.036]]
  const at=([u,v],z)=>{
    const excess=Math.max(0,Math.abs(z-p.axle)-.041)
    const lower=Math.max(y-.2055,p.archHeight(p.axle+excess)+.031)
    return [s*(x+u),mix(lower,y+.2055,v),z]
  }
  b.grid(m.seat,section,seq(27,edge,back),at)
  for(const z of [edge,back]){
    b.grid(m.seat,[0,1,2,3],1,(i,t)=>at(section[t?7-i:i],z))
  }
}

export function passengerCell(b,m,p){
  const [,dy,dz]=p.driver
  footwell(b,m,p)
  const trim=p.eleven?material('Walnut fascia',0x886141,.497):p.sport?m.pad:m.seat
  const upholstery=material('Seat weave',p.pickup?0x48494b:p.eleven?0x23201e:0x34343a,.755)
  const half=p.eleven?.634:.706
  const back=p.back[0],front=p.front[0],parcel=p.eleven?.858:.892
  const at=x=>p.top(back,x)-.051
  // Keep the carpet above the pressed pan and between the wheel wells.
  const heel=p.pickup?.418:.354,rear=p.pickup?back:p.wild&&!p.eleven?.49:p.wild?.72:.782,pan=p.wild?bareFloor():m.grille
  for(const s of [-1,1])b.box(pan,[s*(half+.118)/2,heel,(rear+front)*.5],[half-.118,.047,rear-front],.012)
  // The player's own car has a furnished cabin, see cabins/outside.js.
  const plain=b.compact
  if(plain){
    b.box(m.seat,[0,.772+dy,-.636+dz],[half*2,.166,.223],.041)
    b.box(trim,[0,.805+dy,-.517+dz],[half*2-.059,.116,.039],.017)
    b.box(m.rubber,[-.342,.886+dy,-.524+dz],[.399,.132,.197],.043)
    b.rod(m.rubber,[-.35,.945+dy,-.303+dz],[-.35,.806+dy,-.555+dz],.045,12)
    b.box(m.seat,[0,.424+dy,-.013+dz],[.176,.154,.701],.034)
    b.rod(m.steel,[0,.44+dy,-.073+dz],[0,.746+dy,-.068+dz],.009,11)
    b.blob(m.rubber,[0,.75+dy,-.068+dz],[.028,.034,.028])
  }
  if(m.raid)throughGlass(b,m,dy,dz)
  // A central mirror and its short roof mounting arm.
  const [a,y,z]=p.windscreen(-1,0,.957)
  const pos=[0,y-.058,z+.133]
  b.rod(m.steel,[a,y,z+.035],pos,.01,8)
  b.box(m.rubber,pos,[.217,.063,.029],.014)
  b.box(m.trim,[0,y-.058,z+.149],[.204,.052,.007],.003)
  const tube=p.wild?cagePaint():m.trim
  // Follow the same longitudinal stations as the outer steel when hit.
  b.grid(p.wild?bareRoof():m.lining,seq(28,-.95,.95),seq(41,p.back[1],p.front[1]).slice(1,-1),(u,v)=>{
    const [x,y,z]=p.roof(v,u)
    return [x,y-.021,z]
  })
  for(const s of [-1,1]){
    if(plain)seat(b,m,p,s,p.eleven?.326:.35,upholstery)
    const edge=b.doors?(p.eleven?.812:p.post[0]+.044):front
    if(back>edge&&!p.wild){
      quarterTrim(b,m,p,s,half,dy,edge,back)
      const rail=p.eleven?.026:0
      b.rod(m.rubber,[s*(half-.019-rail),.892+dy,edge],[s*(half-.019-rail),.9+dy,back],.014,8)
    }
    if(!b.doors)b.box(m.seat,[s*(half-.041),.687+dy,p.front[0]+.501],[.06,.062,.357],.022)
    if(p.logan)continue
    const B=t=>p.sideGlass(s,mix(...p.post,t),t,-.021)
    b.line(m.seat,seq(11).map(B),.024,7,21)
    if(!m.raid&&!p.wild)b.line(m.rubber,[B(.692),[s*.535,.869+dy,.263+dz],[s*.42,.575+dy,.122+dz]],.014,5,12)
    if(!m.classic){
      const hoop=t=>p.sideGlass(s,(p.pickup?.341:p.sport?.569:.469)-.031*t,t,-.062)
      const top=hoop(.937)
      b.line(tube,[[s*.589,.34,p.pickup?.34:p.sport?.63:.53],hoop(.092),hoop(.716),top,[s*.381,top[1]+.017,top[2]],[0,top[1]+.036,top[2]]],.019,8,25)
      if(!p.pickup&&!m.battle&&!p.wild)b.rod(m.trim,top,[-s*.538,.63,parcel-.05],.014,7)
    }
  }
  if(p.wild==='maxi'){bulkhead(b,m,p);cage(b,m,p,tube)}
  else if(p.wild&&p.eleven){bareRear(b,m,p,pan);coastaCage(b,m,p,tube)}
  else if(p.pickup){
    if(p.wild)varfCage(b,m,p,tube)
    b.box(p.wild?m.deck:m.seat,[0,.736,.428],[1.405,.559,.046],.02)
    b.box(m.rubber,[0,1.076,.432],[1.337,.071,.043],.015)
  }else{
    const h=p.eleven?.91:.938
    const leather=(x,t)=>{
      const r=h-.361+.365*t
      const w=.004*(.5+.5*Math.sin(173*x))**5
      return [x,r,parcel-.202+.089*t+.022*Math.sin(1.63*x)+w+.068*t**16]
    }
    if(plain){
      b.box(m.seat,[0,h-.207,parcel-.056],[half*1.871,.441,.138],.051,[.23,0,0])
      b.grid(upholstery,seq(241,-half*.88,half*.88),14,leather)
      b.line(m.seat,seq(54,-half*.881,half*.881).map(x=>leather(x,.985)),.004,6,67)
    }
    b.grid(m.pad,28,5,(u,t)=>{
      const x=(u-.5)*half*1.953
      return [x,mix(h-.024,at(x),t),mix(parcel-.027,p.windscreen(1,2*u-1,0)[2]-.004,t)]
    })
    for(const s of [-1,1]){
      const x=.375*s,z=back-.189
      b.cyl(m.rubber,[x,h-.024,z],.081,.018,'y',24)
      b.cyl(m.seat,[x,h-.014,z],.072,.009,'y',24)
    }
  }
}

import {varfOutlet} from '../wild/stance.js'
import {seq,tau,mix,smooth} from '../dacia1300/extSurface.js'
import {bonnetFace} from '../logan/lids.js'
import {foundry,iron,bright,rubber,galvanised,casting,graphite,alloy,enamel,brass,red,ceramic,cavity} from '../dacia1300/machining.js'

const sides=[-1,1]
export function closingPanel(lid,coat,p,warp,rear=p.eleven){
  // The Maxi's rear lid turns at the roof, so it has no hinges of its own here.
  const middle=p.engineAt==='middle',hinged=!(rear&&middle)
  const b=foundry(rear?'Engine lid bracing and vents':'Bonnet reinforcement and latch')
  const w=(rear?p.boot[0]:p.bonnet[0])-.006
  const face=(u,v,d=.005)=>{
    if(p.logan)return bonnetFace(u,v,d)
    const x=u*w,z=rear?mix(p.lidEdge(x/p.ledge(p.back[0]))+.005,p.tail-.008,v):
      mix(p.nose+.009,p.hoodEdge(x)-.006,v)
    const width=p.ims?u*(.231+.287*(z-p.nose)):x
    return [width,p.top(z,width)-d,z]
  }
  b.grid(coat,62,47,(u,v)=>face(2*u-1,v))
  const rib=(along,width=.018,depth=.021)=>{
    const cross=[[-1.2,0],[-.816,.138],[-.616,.83],[-.478,.949],[.478,.949],[.616,.83],[.816,.138],[1.2,0]]
    b.grid(coat,cross,27,([h,r],t)=>face(...along(t,h*width),.005+r*depth))
  }
  for(const v of (rear?[.072,.517,.907]:[.062,.524,.954])){
    rib((t,h)=>[mix(-.949,.949,t),v+h],rear?.039:.03)
  }
  for(const s of sides){
    rib((t,h)=>[s*(.956+h),mix(.032,.974,t)],.03)
    rib((t,h)=>[s*(mix(.59,.157,t)+h),mix(.073,rear?.512:.944,t)],.048)
    const a=face(s*.574,.074,.032)
    if(hinged){
      b.box(galvanised,a,[.057,.011,.078],.005)
      for(const d of sides)b.bolt([a[0],a[1]-.008,a[2]+d*.021],.007,'y',bright,true)
      b.rod(iron,a,face(s*.574,.006,.052),.012)
    }
    for(let i=0;i<6;i++)b.cyl(graphite,face(s*.943,.157+i*.126,.026),.008,.003,'y',12)
  }
  const pos=face(0,rear?.942:.951,.029)
  b.box(iron,pos,[.111,.014,.056],.005)
  b.pipe(bright,[[-.023,pos[1],pos[2]],[-.018,pos[1]-.036,pos[2]],[.018,pos[1]-.036,pos[2]],[.023,pos[1],pos[2]]],.005,14,7)
  for(const s of sides)b.bolt([s*.039,pos[1]-.008,pos[2]],.006)
  // Air from the radiator goes out through these slots.
  if(middle&&!rear)for(const s of sides)for(let i=0;i<6;i++){
    const outer=.315-.012*i,at=(u,v,d)=>{const x=s*mix(.05,outer,u),z=-1.668+i*.052+.017*v;return [x,p.top(z,x)-d,z]}
    b.grid(cavity,s>0?seq(12):seq(12,1,0),2,(u,v)=>at(u,v,.0068))
    b.line(coat,[0,1,1,0,0].map((u,j)=>at(u,+(j>1&&j<4),.0066)),.0022,5,40)
  }
  // Under the outlet of the Vârf: a dark opening with a folded edge, framed
  // below the ribs, and the undersides of its four blades.
  if(p.wild==='varf'){
    const [z0,z1]=varfOutlet.long,at=(u,v,d)=>{const z=mix(z0,z1,v),x=u*varfOutlet.half(z);return [x,p.top(z,x)-d,z]}
    b.grid(cavity,seq(14,-1,1),8,(u,v)=>at(u,v,.0275))
    for(let i=0;i<4;i++)b.grid(graphite,seq(12,-.97,.97),[0,.1,.6,.72],(u,v)=>at(u,(i+v)/4,.029+.009*v))
    const rim=[...seq(8,-1,1).map(u=>[u,0]),...seq(6).slice(1).map(v=>[1,v]),...seq(8,1,-1).slice(1).map(u=>[u,1]),...seq(6,1,0).slice(1,-1).map(v=>[-1,v])]
    b.line(coat,rim.map(([u,v])=>at(u,v,.028)),.006,7,90,true)
  }
  if(rear&&!middle)for(let i=0;i<56;i++){
    const x=(i-27.5)*p.louvres[2]
    b.grid(graphite,1,6,(u,v)=>{
      const z=p.slotRow(x,v),a=x+.0128*(u-.5)
      return [a,p.top(z,a)-.007,z]
    })
  }
  const inner=b.finish(.87,-1)
  warp(inner)
  inner.geometry.computeBoundingBox()
  lid.add(inner)
  return inner
}

// Refit the front bulkhead and turret pressings at the correct wheel
// station. Taper the top of the shoulders below the new rain gutters.
export function wingDatum(g,p){
  const pos=g.attributes.position
  const dy=p.pickup?.079:.003
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),z=pos.getZ(i)-(p.pickup?.1175:p.sport?-.1005:0),y=pos.getY(i)+dy
    const cap=p.top(z,x)-.023
    const relief=.021*smooth((y-cap+.043)/.06)
    pos.setXYZ(i,x,Math.min(cap,y-relief),z)
  }
}

// The 1100 has the radiator aft of the fan. The rear valance is also
// the upper sill of the service opening. Inner shelves carry the coil,
// tool clips, overflow bottle and the loom through the rear firewall.
export function rearCompartment(b,p,paint){
  const patina=alloy(0xa6a085,.61,.43)
  const bottle=alloy(0xcebf8f,.39,.069)
  // Carry the full width of the bulkhead only above the wheel tubs.
  // Lower down the two rails fit between the trailing arm pivots.
  b.box(paint,[0,.578,1.151],[.742,.289,.039],.017)
  b.box(paint,[0,.792,1.151],[1.174,.169,.039],.017)
  b.box(graphite,[0,.665,1.175],[.694,.426,.017],.011)
  b.rod(rubber,[-.573,.869,1.195],[.573,.869,1.195],.009,10)
  const open=!!p.wild
  // The pressings either side of the radiator stop short of the rolled
  // quarters. There is no full-width blanking plate across the core.
  b.box(paint,[0,.772,1.785],[1.161,.046,.032],.01)
  for(const s of sides){
    const edge=s<0?-.242:.33
    if(!open)b.box(graphite,[(s*.577+edge)*.5,.604,1.762],
      [.577-Math.abs(edge),.35,.032],.011)
    const wall=[[.274,.307],[.304,.464],[.308,.569],[.329,.616],[.361,.666],[.382,.694],
      [.402,.712],[.43,.723],[.504,.729],[.55,.756],[.578,.8],[.596,.845],[.612,.871]]
    b.grid(paint,wall,seq(33,1.155,1.778),([x,y],z)=>{
      const arch=Math.exp(-(((z-1.205)/.322)**2))*.059
      const u=x-.031*smooth((z-1.473)/.164)
      const h=y+arch*smooth((x-.288)/.096)
      return [s*u,Math.min(h,p.top(z,u)-.028),z]
    })
    b.line(rubber,seq(23,1.176,1.794).map(z=>[s*.579,p.top(z,.579)-.026,z]),.009,8)
    b.line(paint,seq(23,1.175,1.797).map(z=>[s*.56,p.top(z,.56)-.038,z]),.014,8)
    for(const z of [1.32,1.586,1.715]){
      b.box(paint,[s*.301,.495,z],[.063,.227,.043],.012)
      b.bolt([s*.266,.52,z],.007,'x',galvanised,true)
    }
    const x=s*.445
    b.cyl(iron,[x,.793,1.254],.065,.017,'y',24)
    b.cyl(paint,[x,.801,1.254],.059,.024,'y',21,.039)
    b.cyl(rubber,[x,.816,1.254],.037,.018,'y',14)
    b.bolt([x,.833,1.254],.012,'y',bright,true)
    for(let i=0;i<3;i++)b.bolt([x+.051*Math.sin(tau*i/3),.817,1.254+.051*Math.cos(tau*i/3)],.007,'y',patina)
    b.box(paint,[s*(open?.345:.32),.51,1.496],[open?.09:.123,.121,.517],.022)
    b.box(graphite,[s*.237,.411,1.497],[.092,.078,.147],.012)
    b.bolt([s*.241,.452,1.495],.013,'y',bright,true)
    if(open)continue
    b.box(iron,[s*.321,.716,1.771],[.042,.125,.061],.008)
    b.pipe(rubber,[[s*.453,.721,1.209],[s*.38,.709,1.456],[s*.385,.721,1.604],[s*.316,.479,1.745]],.007)
  }
  // Slim horizontal ignition coil, ballast and low-tension terminals.
  b.cyl(galvanised,[.379,.763,1.454],.034,.119,'z',21)
  b.cyl(enamel,[.379,.763,1.397],.035,.032,'z',22)
  b.ring(iron,[.379,.763,1.447],.035,.004,'z',18)
  b.rod(rubber,[.379,.763,1.38],[.358,.747,1.417],.008)
  b.pipe(red,[[.359,.768,1.386],[.362,.765,1.303],[.357,.806,1.241],[.305,.799,1.19]],.004,19,6)
  b.box(iron,[.478,.736,1.58],[.095,.071,.129],.011)
  b.ribs(.478,.776,1.58,.087,.015,.122,7,2,casting)
  b.pipe(rubber,[[.476,.731,1.641],[.376,.725,1.712],[.294,.631,1.679],[.247,.523,1.609]],.008)
  b.box(paint,[-.472,.704,1.579],[.126,.04,.192],.017)
  b.blob(bottle,[-.477,.741,1.579],[.064,.067,.088],null,24)
  b.cyl(graphite,[-.477,.809,1.579],.029,.023,'y',19)
  b.cyl(brass,[-.477,.821,1.579],.015,.009,'y',13)
  b.pipe(rubber,[[-.48,.81,1.58],[-.425,.807,1.647],[-.332,.794,1.719],[-.154,.775,1.755],[.141,.759,1.759]],.005,26,8)
  b.rod(iron,[-.412,.732,1.577],[-.532,.732,1.577],.008)
  // Remote fuse box and wiring across the seat-back panel.
  b.box(rubber,[-.184,.77,1.213],[.135,.071,.074],.012)
  for(let i=0;i<6;i++){
    const x=-.238+i*.021
    b.box(i%3?ceramic:red,[x,.773,1.25],[.009,.042,.013],.003)
    b.pipe(i%2?graphite:patina,[[x,.74,1.222],[x,.701,1.212],[-.277,.656+i*.005,1.211],[-.311,.528,1.237]],.0033,14,6)
  }
  b.box(iron,[0,.801,1.201],[.115,.037,.066],.008)
  b.box(cavity,[0,.821,1.208],[.074,.004,.015])
}

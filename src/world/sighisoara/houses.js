import {clamp,mix,random,smooth} from '../core.js'
import {finish,shade} from './masonry.js'
import {Wall} from './facade.js'
import {tidy} from './footprint.js'
import {gableProfile,layRoof,planRoof,unit} from './roofs.js'
import {closest,lookup,signedArea,within,zones} from './town.js'
import {known} from './known.js'
import {passage} from './shapes.js'
import {hard,hardWall} from './solid.js'
import {battlements,dormers,eyelids,gablets,pilasters} from './trimmings.js'

// Limewash, roughcast and paint as they stand today, in the muted tones of
// a grey winter afternoon.
const citadel=[0xe0bd7c,0xcf9a4a,0xc98549,0xc48a69,0xd6a88e,0xe6dbc3,0xdcdccd,0xb8c19c,0xa6b48d,0x9fb1ba,0x8ea6b5,0xb4705c,0xa14b3f,0xd8b77f,0xdfcba4,0xc6b48c]
const suburb=[0xe3d9c2,0xd9c9a3,0xc9d0b4,0xd8c08c,0xcfcac0,0xb9b5ad,0xe5ddcf,0xc6d1d2,0xd9b79a,0xc9a57f,0xaeb99c,0xbfa98a]
const frames=[0xded8ca,0xded8ca,0xded8ca,0xded8ca,0x58351f,0x4a2d1c,0x3f5139,0x6c2a22]
const wood=[0x7a5436,0x8c6240,0x66482f,0x56705a,0x8a3a30,0x98785a,0x5d6f78]
const pick=(list,r)=>list[Math.min(list.length-1,Math.floor(r()*list.length))]

function styleOf(b,z,r,d,s,main){
  const old=z===zones.citadel||z===zones.old
  const wall=pick(old?citadel:suburb,r),white=r()<.62
  const style={
    wall,trim:white?0xe2dccd:shade(wall,1.16),frame:pick(frames,r),plinth:r()<.5?0x8b857a:shade(wall,.62),
    roof:finish.scales,tiles:shade(0xffffff,.78+.36*r()),snow:.58+.34*r(),depth:.13+.1*r(),
    decay:.04+.36*r()**4,seed:r(),metal:pick([0x8f8f89,0x7d7a73,0xa09a8c,0x6d5646],r)
  }
  if(z===zones.citadel)return Object.assign(style,{
    storeys:b.levels===3||b.area>300&&r()<.35?[3.2,3.1,2.8]:b.area<62?[3]:[3.15,3],
    along:r()<.6,pitch:1.18+.34*r(),ends:r()<.4?'half':r()<.6?'gable':'hip',eaves:.42+.16*r(),axis:2.35+.5*r(),
    window:[.94+.12*r(),1.38+.2*r()],pane:r()<.35?finish.panes:finish.casement,surround:r()<.72?.12:0,course:r()<.35,cornice:r()<.5,
    gate:b.area>95?.62:.15,eyelids:.62,shutters:r()<.12?pick(wood,r):0
  })
  if(z===zones.old)return Object.assign(style,{
    storeys:b.area>420&&r()<.4?[4,3.8,3.5]:b.area<70?[3.3]:[3.9,3.7],
    along:r()<.86,pitch:.92+.3*r(),ends:r()<.45?'hip':r()<.5?'gable':'half',eaves:.46+.16*r(),axis:2.5+.5*r(),
    window:[1.02+.12*r(),1.82+.2*r()],pane:finish.casement,surround:.15,key:r()<.4,hood:r()<.42,course:true,cornice:true,quoins:r()<.34,
    gate:b.area>110?.66:.2,shop:main&&s>3390&&s<3900&&d<17?.72:.12,eyelids:.5,shutters:0
  })
  if(z===zones.flats)return Object.assign(style,{
    storeys:Array(Math.max(3,b.levels||4)).fill(2.8),pitch:.02,flat:true,ends:'hip',eaves:.05,axis:3.1,window:[1.5,1.4],pane:finish.shop,surround:0,
    wall:pick([0xbcb6a8,0xc9c2b0,0xb5b0a6,0xcdbfa2],r),gate:0,eyelids:0,snow:.9
  })
  if(z===zones.large)return Object.assign(style,{
    storeys:b.area>500?[4,3.9]:[3.8],pitch:.62+.2*r(),ends:'hip',eaves:.5,axis:2.8,window:[1.15,1.95],pane:finish.casement,surround:.14,course:true,cornice:true,
    gate:.3,eyelids:.2,roof:finish.tiles
  })
  if(z===zones.shed)return Object.assign(style,{
    storeys:[2.3+.6*r()],pitch:.62+.3*r(),ends:'gable',eaves:.24,axis:3.4,window:[.7,.7],pane:finish.casement,surround:0,
    wall:r()<.45?0xb7ab97:pick(suburb,r),boards:r()<.42,brick:r()<.3,gate:0,eyelids:0,roof:finish.tiles,decay:.35+.4*r()
  })
  return Object.assign(style,{
    storeys:b.area>105&&r()<.42?[2.85,2.75]:[2.95],pitch:.74+.34*r(),ends:r()<.42?'gable':r()<.5?'half':'hip',eaves:.42+.14*r(),axis:2.4+.6*r(),
    window:[1+.16*r(),1.3+.16*r()],pane:finish.casement,surround:r()<.55?.11:0,course:r()<.2,cornice:r()<.25,
    roof:r()<.45?finish.scales:finish.tiles,gate:0,eyelids:.12,shutters:r()<.08?pick(wood,r):0
  })
}

// Rows of small lock-ups with flat roofs and two painted doors stand
// behind most Romanian blocks and beside many a suburban street.
const garage=r=>({
  garage:true,flat:true,parapet:.14,storeys:[2.25+.12*r()],attic:.12,raise:.04,pitch:.02,ends:'hip',eaves:.05,snow:.9,boards:false,brick:r()<.2,
  wall:[0xbab4a6,0xc7bda6,0xaaa69c,0xcdb999][Math.floor(r()*4)],plinth:0,decay:.25+.35*r(),gateTint:[0x5f6f5c,0x7a4a35,0x6f7a80,0x8a8478,0x4f5f6a,0x7c3a30][Math.floor(r()*6)]
})

// An outline drawn by hand, measured like those from the map.
function outline({id,ring,style,zone=zones.citadel}){
  const x=ring.reduce((s,p)=>s+p[0],0)/ring.length,z=ring.reduce((s,p)=>s+p[1],0)/ring.length
  return {id,ring,style,zone,x,z,r:Math.max(...ring.map(p=>Math.hypot(p[0]-x,p[1]-z))),area:Math.abs(signedArea(ring)),levels:0}
}

// Which house stands where: how far from the road, on which side, which of
// its walls face a street and which are shared with the next house.
export function* plotTown(w,skip=new Set(),extra=[]){
  const {town,track}=w,route=[],near=lookup(town.buildings)
  for(let s=-240;s<=track.length+336;s+=5){
    const p=track.sample(s)
    route.push({x:p.x,z:p.z,s})
  }
  const streets=[]
  for(const {kind,width,points} of town.streets)if(kind<4&&width>2)for(let i=1;i<points.length;i++){
    const a=points[i-1],b=points[i]
    streets.push({a,b,width,x:(a[0]+b[0])/2,z:(a[1]+b[1])/2,r:Math.hypot(a[0]-b[0],a[1]-b[1])/2})
  }
  const lanes=lookup(streets)
  const sites=[]
  for(const b of [...extra.map(outline),...town.buildings]){
    if(skip.has(b.id))continue
    yield
    let far=Infinity,first=0
    route.forEach((p,i)=>{
      const d=(p.x-b.x)**2+(p.z-b.z)**2
      if(d<far){far=d;first=i}
    })
    let d=Math.sqrt(far)-b.r,s=route[first].s
    const ring=tidy(b.ring,Math.max(.22,Math.min(.5,b.r*.03)))
    if(d<150){
      d=Infinity
      for(const p of route){
        if((p.x-b.x)**2+(p.z-b.z)**2>(170+b.r)**2)continue
        for(let i=0;i<ring.length;i++){
          const c=closest(ring[i],ring[(i+1)%ring.length],p.x,p.z),e=Math.hypot(c.x-p.x,c.z-p.z)
          if(e<d){d=e;s=p.s}
        }
      }
    }
    const site={b,ring,d,s,detail:d<42?2:d<150?1:0}
    const r=random(Math.abs(b.id)%100003+17)
    // Two-storey fronts line the main street below the citadel.
    const zone=track.winter&&b.zone===zones.house&&s>3280&&d<48?zones.old:b.zone
    site.zone=zone
    site.style=Object.assign(styleOf(b,zone,r,d,s,track.winter),known[b.id],b.style)
    site.r=r
    // How a wall stands to the road and to the lanes of the town.
    const survey=e=>{
      const {a,b:c,nx,nz}=e,mx=(a[0]+c[0])/2,mz=(a[1]+c[1])/2
      if(!site.detail)return e
      let best=Infinity,to
      for(const p of route){
        const q=(p.x-mx)**2+(p.z-mz)**2
        if(q<best){best=q;to=p}
      }
      const far=Math.sqrt(best)
      e.away=far
      if(far<30&&far>.1)e.front=Math.max(0,((to.x-mx)*nx+(to.z-mz)*nz)/far)
      for(const lane of lanes(mx,mz,14)){
        const q=closest(lane.a,lane.b,mx,mz),dx=q.x-mx,dz=q.z-mz,g=Math.hypot(dx,dz)
        if(g<lane.width/2+7&&(dx*nx+dz*nz)>g*.6)e.street=true
      }
      return e
    }
    // Is there a neighbour against the wall, t of the way along it?
    const covered=(e,t)=>{
      const x=mix(e.a[0],e.b[0],t)+e.nx*.55,z=mix(e.a[1],e.b[1],t)+e.nz*.55
      return near(x,z).some(o=>o!==b&&within(o.ring,x,z))
    }
    site.edges=ring.map((a,i)=>{
      const c=ring[(i+1)%ring.length],l=Math.hypot(c[0]-a[0],c[1]-a[1])||1
      const e=survey({a,b:c,length:l,nx:(c[1]-a[1])/l,nz:-(c[0]-a[0])/l,front:0,street:false,party:false})
      e.party=[.2,.5,.8].filter(t=>covered(e,t)).length>1
      return e
    })
    // A neighbour often stands against only part of a long wall. Cut the
    // wall there, so that the rest gets its windows and stops a car.
    site.faces=site.detail<2?site.edges:site.edges.flatMap(e=>{
      if(!e.party||e.length<1.6)return [e]
      const n=Math.ceil(e.length/.2),free=[]
      for(let i=0;i<n;i++)if(!covered(e,(i+.5)/n)){
        const last=free.at(-1)
        if(last?.[1]===i)last[1]=i+1
        else free.push([i,i+1])
      }
      const open=free.filter(([i,j])=>(j-i)*e.length/n>1.3)
      if(!open.length)return [e]
      const cuts=[...new Set([0,...open.flat(),n])].sort((p,q)=>p-q),at=k=>k===0?e.a:k===n?e.b:[mix(e.a[0],e.b[0],k/n),mix(e.a[1],e.b[1],k/n)]
      return cuts.slice(1).map((k,i)=>survey({...e,a:at(cuts[i]),b:at(k),length:e.length*(k-cuts[i])/n,front:0,street:false,
        party:!open.some(([p])=>p===cuts[i]),of:e}))
    })
    if(b.zone===zones.shed&&b.area<27&&!known[b.id]&&site.edges.some(e=>e.party))Object.assign(site.style,garage(r))
    sites.push(site)
  }
  return sites
}

// Settle a house on its ground and pitch its roof.
export function levelSite(w,site){
  const {style,edges,faces,ring}=site,ground=(x,z)=>w.ground(x,z)
  // A short stretch left free by a neighbour is not the street front.
  const main=faces.filter(e=>!e.party&&!(e.of&&e.length<6)).sort((a,b)=>(b.front*2+(b.street?.8:0)+b.length*.02)-(a.front*2+(a.street?.8:0)+a.length*.02))[0]||edges[0]
  site.main=main
  let low=Infinity,high=-Infinity,sum=0
  const around=ring.map(p=>ground(p[0],p[1]))
  for(const y of around){low=Math.min(low,y);high=Math.max(high,y);sum+=y}
  const front=[0,.25,.5,.75,1].map(t=>ground(mix(main.a[0],main.b[0],t)+main.nx*.3,mix(main.a[1],main.b[1],t)+main.nz*.3))
  const f0=Math.min(...front),f1=Math.max(...front)
  const face=site.detail&&(main.front>.4||main.street)
  site.low=low
  site.floor=style.floorAt??(face?mix(f0,f1,.66):mix(low,high,.45))+(style.raise??(.22+.3*style.seed))
  site.eave=site.floor+style.storeys.reduce((a,b)=>a+b,0)+(style.attic??(.16+.3*style.seed))
  site.parts=planRoof(ring,site.eave,style,(tag,length)=>{
    const e=edges[tag]
    return {party:e.party,front:e.front,street:e.street,away:e.away}
  },face?edges.indexOf(main.of??main):-1)
  site.ridge=Math.max(...site.parts.map(p=>p.ridge))
  return site
}

const lit=(r,p=.3)=>r()<p?.5+.5*r():0

// Lay out one wall: a carriage gate or a door, shop windows on the main
// street, and even rows of windows above. room tells how far a spot on the
// wall stands from the edge of the road.
function openingsOf(site,wall,e,room){
  const {style,floor,r}=site,L=wall.length,list=[],front=e.front>.45||e.street
  if(e.party||style.blank||L<1.7)return list
  if(style.garage){
    if(e!==site.main)return list
    const wide=Math.min(2.6,L-.5),u=(L-wide)/2,foot=Math.min(wall.ground(u),wall.ground(L-u))-.05
    return [{u0:u,u1:L-u,y0:foot,y1:Math.min(floor+2.02,foot+2.25),kind:finish.gate,tint:style.gateTint,deep:.1,trim:0x8d8a83,wide:.06,foot,gate:true}]
  }
  const margin=L<4?Math.max(.4,(L-1.2)/2):clamp(L*.09,.62,1.25)
  const n=L<3.6?1:Math.max(1,Math.round((L-2*margin)/style.axis)),pitch=(L-2*margin)/n,at=i=>margin+pitch*(i+.5)
  const facing=e===site.main
  const taken=new Set(),[w0,h0]=style.window,width=Math.min(w0,pitch-.55,L-.7)
  if(width<.42)return list
  const base={trim:style.trim,wide:style.surround,tint:style.frame,kind:style.pane,snow:.4+.6*r()}
  let y=floor
  style.storeys.forEach((storey,k)=>{
    const top=y+storey
    if(k===0&&facing&&site.detail>1){
      const flip=r()<.5,g=flip?0:n-1,u=at(g)
      const wide=Math.min(2.75,2*Math.min(u,L-u)-.6,pitch+.35)
      if(style.gate>r()&&wide>2.05&&n>2){
        // A carriage gate, arched as in most Saxon courtyards.
        const foot=Math.min(wall.ground(u-wide/2),wall.ground(u+wide/2))-.05,head=Math.min(top-.28,Math.max(wall.ground(u-wide/2),wall.ground(u+wide/2))+2.95)
        if(head-foot>2.3){
          list.push({u0:u-wide/2,u1:u+wide/2,y0:foot,y1:head,kind:finish.gate,tint:style.gateTint??pick(wood,r),arch:Math.min(wide*(r()<.5?.5:.24),head-foot-1.7),
            deep:.34,trim:style.trim,wide:.16,proud:.05,key:style.key,foot,gate:true})
          taken.add(g)
          if(wide>pitch-.6&&n>3)taken.add(flip?1:n-2)
        }
      }else if(style.shop>r()&&L>4.5){
        // Shops: broad windows on either side of a glazed door.
        const door=n>2?Math.floor(n/2):r()<.5?0:n-1
        for(let i=0;i<n;i++){
          const u=at(i),g=Math.max(wall.ground(u-pitch*.4),wall.ground(u+pitch*.4)),head=Math.min(top-.62,g+2.75),is=i===door
          const half=is?.58:Math.min(pitch*.4,1.35),foot=g+(is?.1:.52)
          if(head-foot<1.2)continue
          list.push({...base,u0:u-half,u1:u+half,y0:foot,y1:head,kind:finish.shop,tint:style.shopTint??pick(wood,r),glow:.62+.38*r(),seed:r(),deep:is?.42:.2,wide:.12,hood:false,shop:true,door:is})
          taken.add(i)
        }
      }
      if(!list.length||style.gate&&!style.shop&&r()<.4&&n>3&&!taken.has(flip?n-1:0)){
        const i=list.length?(flip?n-1:0):Math.floor(n/2),u=at(i),g=Math.max(wall.ground(u-.6),wall.ground(u+.6))
        const sill=Math.max(g+.14,Math.min(floor,g+.75)),head=Math.min(top-.3,sill+2.35)
        if(head-sill>1.85&&pitch>1.4){
          // Steps keep half a metre off the road. Where they find no room,
          // the door is taller and the climb begins behind it.
          const foot=Math.min(sill,g+.03+.17*Math.max(0,Math.floor((room(u)-.5)/.3)))
          list.push({u0:u-.56,u1:u+.56,y0:foot,y1:head,kind:finish.door,tint:style.doorTint??pick(wood,r),deep:.26,trim:style.trim,wide:.13,seed:r(),
            hood:style.hood,snow:.7,step:foot-g,door:true})
          taken.add(i)
        }
      }
    }
    for(let i=0;i<n;i++){
      if(k===0&&taken.has(i))continue
      if(!front&&r()>.62)continue
      const u=at(i),low=k===0&&style.storeys.length>1,h=Math.min(low?Math.min(h0,1.6):h0,storey-1.28),sill=y+(style.sill??.86)
      if(h<.5||sill<Math.max(wall.ground(u-width/2),wall.ground(u+width/2))+.45)continue
      list.push({...base,u0:u-width/2,u1:u+width/2,y0:sill,y1:sill+h,seed:r(),glow:lit(r,style.lit??.3),sill:true,
        key:style.key&&k>0,hood:style.hood&&k>0,shutters:pitch-width>1.25?style.shutters:0,arch:style.arched&&(k>0||style.storeys.length<2)?width*(style.point?.8:.5):0,point:style.point})
    }
    y=top
  })
  if(!style.garage)lowerWall(site,wall,e,list,{at,n,pitch,width})
  return list
}

// Where the street falls away beside a house, the wall below its ground
// floor stands free. It has the arched door of the cellar at its lowest
// end, rows of windows, and small vents where there is no room for more.
function lowerWall(site,wall,e,list,{at,n,pitch,width}){
  const {style,floor}=site,r=random(Math.abs(site.b.id)%9973+31*site.faces.indexOf(e)+5),front=e.front>.3||e.street
  const lie=(u,half)=>{const a=wall.ground(u-half),b=wall.ground(u+half);return [Math.min(a,b),Math.max(a,b)]}
  const free=(u0,u1,y0,y1)=>!list.some(q=>q.u0<u1+.3&&q.u1>u0-.3&&q.y0<y1+.25&&q.y1>y0-.25)
  if(floor-wall.low<1.2)return
  let low=0
  for(let i=1;i<n;i++)if(wall.ground(at(i))<wall.ground(at(low)))low=i
  const u=at(low),wide=Math.min(1.75,pitch-.3,2*Math.min(u,wall.length-u)-.5),[g0,g1]=lie(u,wide/2)
  if(wide>1.1&&floor-g1>2.45&&g1-g0<.6&&r()<.8){
    const head=Math.min(g1+2.2,floor-.3)
    if(free(u-wide/2,u+wide/2,g0,head))list.push({u0:u-wide/2,u1:u+wide/2,y0:g0-.05,y1:head,kind:finish.gate,tint:pick(wood,r),arch:wide*.42,
      deep:.3,trim:0xb3aa9b,wide:.2,proud:.03,stone:finish.rubble,foot:g0-.05,gate:true})
  }
  const before=list.length
  for(let k=0;k<4;k++)for(let i=0;i<n;i++){
    const u=at(i),y1=floor-.62-2.85*k,room=y1-lie(u,width/2)[1]
    if(room<.75)continue
    const full=room>1.75,half=(full?width*.92:Math.min(.7,width))/2,y0=y1-(full?1.25:Math.min(.5,room-.32))
    if(!front&&r()>.75&&list.length>before||!free(u-half,u+half,y0,y1))continue
    list.push({u0:u-half,u1:u+half,y0,y1,kind:full?style.pane:finish.casement,tint:full?style.frame:0x4a4138,trim:style.trim,wide:full?style.surround:0,
      snow:.4+.6*r(),seed:r(),glow:lit(r,full?.25:0),sill:full,deep:full?.16:.24})
  }
}

const split=(list,length,y0,y1,pad=0)=>{
  // The stretches of a moulding that no gate or door interrupts.
  let spans=[[0,length]]
  for(const q of list)if(q.y0<y1-.01&&q.y1>y0+.01){
    const a=q.u0-(q.wide??0)-pad,b=q.u1+(q.wide??0)+pad
    spans=spans.flatMap(([u,v])=>b<=u||a>=v?[[u,v]]:[[u,a],[b,v]].filter(([p,q])=>q-p>.06))
  }
  return spans
}

export function buildHouse(w,o,fine,site,sun){
  const {style,faces,floor,eave,parts,r,detail}=site,ground=(x,z)=>w.ground(x,z)
  const kind=style.boards?finish.planks:style.brick?finish.brick:style.stone?finish.rubble:finish.plaster,tint=style.boards?0xb59a7c:style.brick?0xdcd0c4:style.wall
  site.walls=faces.map(e=>({e,wall:new Wall(o,e.a,e.b,ground,style.seed+e.length*.013,fine)}))
  const gates=style.tunnel?tunnel(w,o,site):null
  for(const {e,wall} of site.walls){
    const L=wall.length,base=Math.min(wall.low,floor)-.35,gate=gates?.get(e)
    wall.eave=eave
    if(L<.12)continue
    // Shared walls too: the neighbour may be shorter, or no longer there.
    // They are thin, so that none shows round a sharp corner of the house.
    if(detail)hardWall(w,wall,gate?[gate]:[],{height:3,thick:.3})
    if(detail<2||!(e.front>.1&&e.away<48||e.street&&e.away<34||e.away<13)){
      // Rows of drawn windows are enough away from the road.
      if(e.party||style.boards||L<2.4||base>floor)wall.flat(0,base,L,eave,0,kind,tint,{decay:style.decay})
      else{
        const n=Math.max(1,Math.round(L/style.axis)),axis=L/n,storey=(eave-floor)/style.storeys.length
        wall.flat(0,base,L,floor,0,kind,shade(tint,.8),{decay:style.decay})
        const up=y=>y-wall.ground(L/2)
        o.face([wall.at(0,floor),wall.at(L,floor),wall.at(L,eave),wall.at(0,eave)],wall.normal,[[0,0],[L,0],[L,eave-floor],[0,eave-floor]],
          finish.facade,style.wall,{h:p=>up(p[1]),decay:style.seed,snow:storey/8,glow:axis/8})
      }
      continue
    }
    let list=openingsOf(site,wall,e,u=>{const p=wall.at(u,0);return w.nearest(p[0],p[2]).d-w.track.width/2})
    if(gate)list=[gate,...list.filter(q=>q.y0>gate.y1+.35||q.u1+.3<gate.u0||q.u0-.3>gate.u1)]
    wall.openings=list
    wall.build(base,eave,kind,tint,list,{decay:style.decay})
    if(e.party)continue
    dress(w,site,wall,e,list,base)
  }
  // Gables rise above the eaves on every end that carries no roof.
  for(const part of parts)for(const e of part.edges){
    if(e.tag<0&&!e.closed||e.kind!=='gable'&&e.kind!=='half')continue
    const p=gableProfile(part,e,eave)
    if(!p)continue
    const wall=new Wall(o,e.a,e.b,ground,style.seed,fine),top=Math.max(...p.map(q=>q[1])),rise=top-eave
    const boards=style.gableBoards??(style.boards||site.zone===zones.house&&style.seed<.22)
    wall.shape(p,0,boards?finish.planks:kind,boards?0x9b7f60:tint,{decay:style.decay})
    if(detail<2||e.party||rise<2.1)continue
    const peak=p.find(q=>q[1]>top-.03)[0],n=e.length>6.4&&rise>3?2:1
    for(let i=0;i<n;i++){
      const u=peak+(n>1?(i-.5)*Math.min(2.1,e.length*.27):0),y=eave+.42,h=Math.min(1.05,rise*.33)
      wall.o.joinery([wall.at(u+.33,y,.012),wall.at(u-.33,y,.012),wall.at(u-.33,y+h,.012),wall.at(u+.33,y+h,.012)],wall.normal,r()<.55?finish.casement:finish.loft,style.frame,.66,h,r(),lit(r,.16))
      for(const [a,b,c,d] of [[u-.43,u-.33,y-.02,y+h+.1],[u+.33,u+.43,y-.02,y+h+.1],[u-.33,u+.33,y+h,y+h+.1]])wall.bar(a,b,c,d,0,.045,finish.smooth,style.trim)
      wall.bar(u-.46,u+.46,y-.09,y-.02,0,.1,finish.smooth,style.trim,{snow:1})
    }
  }
  layRoof(o,fine,parts,style,{detail,seed:style.seed,sun})
  if(style.flat)parapet(o,site)
  chimneys(w,o,fine,site)
  if(style.gablets)gablets(o,site.walls.find(q=>q.e===site.main).wall,eave,{tint:style.wall,trim:style.trim,...style.gablets})
  if(style.crenel)for(const {e,wall} of site.walls)if(!e.party&&wall.length>1.4)battlements(o,wall,eave,style.wall)
  if(detail){
    dormers(o,fine,site)
    eyelids(o,site)
  }
  if(detail>1)icicles(fine,site)
}

// The road runs through the ground floor of a few houses. Find the two walls
// it crosses and vault the way between them.
function tunnel(w,o,site){
  const {track}=w,t=site.style.tunnel,hits=[],gates=new Map()
  for(const q of site.walls)for(let s=t.s0-7;s<t.s1+7;s+=.2){
    const a=track.sample(s),b=track.sample(s+.2),{wall}=q
    const f=p=>(p.x-wall.a[0])*wall.nx+(p.z-wall.a[1])*wall.nz,u=(a.x-wall.a[0])*wall.ex+(a.z-wall.a[1])*wall.ez
    if(f(a)*f(b)<=0&&u>0&&u<wall.length){hits.push({...q,s});break}
  }
  hits.sort((a,b)=>a.s-b.s)
  if(hits.length<2)return gates
  const from=hits[0],to=hits.at(-1),list=passage({w,o},from.wall,to.wall,from.s,to.s,{tint:shade(site.style.wall,.96),kind:finish.plaster,decay:.1,...t})
  list.forEach((q,i)=>gates.set([from,to][i].e,Object.assign(q,{trim:site.style.trim,wide:.24,proud:.05})))
  site.tunnel={s0:from.s,s1:to.s,...t}
  return gates
}

function dress(w,site,wall,e,list,base){
  const {style,floor,eave,r}=site,L=wall.length,front=e.front>.3||e.street
  const cap=floor-.04,sloping=cap-wall.low>1.2
  if(style.plinth&&!style.boards&&cap>wall.low){
    // The painted base is one strip on level ground. Beside a falling
    // street it goes down in steps, below a plain band at floor level.
    const steps=sloping?Math.ceil(Math.max(L/2.7,(wall.high-wall.low)/.45)):1
    wall.skirt=[]
    for(let i=0;i<steps;i++){
      const a=L*i/steps,b=L*(i+1)/steps,foot=[0,.25,.5,.75,1].map(t=>wall.ground(mix(a,b,t)))
      const low=Math.min(...foot),high=Math.max(...foot),top=sloping?Math.min(cap,Math.max(high+.3,(low+high)/2+.6)):cap
      wall.skirt.push([a,b,top])
      for(const [u,v] of split(list,L,base,top)){
        const p=Math.max(a,u),q=Math.min(b,v)
        if(q-p>.02)wall.bar(p,q,base,top,0,.05,finish.plaster,style.plinth,{snow:.35,under:false,decay:.16,fine:false})
      }
    }
    if(sloping)for(const [a,b] of split(list,L,cap-.12,cap+.04))wall.bar(a,b,cap-.12,cap+.04,0,.075,finish.smooth,style.trim,{snow:1})
  }
  if(style.course&&style.storeys.length>1){
    let y=floor
    for(const h of style.storeys.slice(0,-1)){
      y+=h
      for(const [a,b] of split(list,L,y-.1,y+.09))wall.bar(a,b,y-.09,y+.06,0,.07,finish.smooth,style.trim,{snow:1,ends:true})
    }
  }
  if(style.cornice){
    wall.bar(0,L,eave-.5,eave-.3,0,.07,finish.smooth,style.trim,{snow:0})
    wall.bar(0,L,eave-.3,eave-.12,0,.19,finish.smooth,style.trim,{snow:0})
  }
  if(style.pilasters&&front&&L>4)pilasters(wall,typeof style.pilasters==='number'?style.pilasters:Math.max(2,Math.round(L/3.4)),cap,eave-.5,style.trim,list)
  if(style.rustic&&front)for(let y=Math.max(cap,wall.high),i=0;y<floor+style.storeys[0]-.5;y+=.38,i++)
    if(i%2)for(const [a,b] of split(list,L,y,y+.36))wall.bar(a,b,y,y+.36,0,.035,finish.smooth,style.rustic,{snow:.3,under:false})
  // Buttresses between the tall windows of a church, in two steps.
  if(style.buttress&&L>7)for(let i=0,n=Math.round(L/style.axis);i<=n;i++){
    const u=clamp(L*i/n,.5,L-.5)
    if(list.some(q=>q.u0<u+.7&&q.u1>u-.7))continue
    wall.bar(u-.46,u+.46,base,floor+4.4,0,1.15,finish.plaster,shade(style.wall,.94),{snow:1,fine:false,under:false,decay:.3})
    wall.bar(u-.4,u+.4,floor+4.4,floor+8.1,0,.66,finish.plaster,shade(style.wall,.97),{snow:1,fine:false,under:false,decay:.15})
  }
  if(style.quoins&&front&&L>3)wall.quoins(cap,eave-(style.cornice?.5:.12),style.trim)
  if(front&&L>4&&e===site.main){
    // Rain pipes come down at the ends of the eaves.
    for(const u of r()<.6?[.16]:[.16,L-.16]){
      const foot=wall.ground(u)
      pipe(wall,u,foot+.1,eave-.1,style.metal)
    }
  }
  for(const q of list)if(q.door&&q.step>.05){
    // Worn stone steps, each with its strip of trodden snow.
    const n=Math.max(1,Math.round(q.step/.17)),h=q.step/n
    for(let i=0;i<n;i++){
      const far=.3*(n-i),y=q.y0-q.step+h*i
      wall.bar(q.u0-.12-.04*(n-i),q.u1+.12+.04*(n-i),y-.3,y+h,0,far+.1,finish.rubble,0xd8d2c8,{snow:.62,under:false,fine:false})
    }
    // A car clears the lowest tread and runs into the ones above it.
    for(let i=Math.ceil(.22/h)-1;i<n;i++){
      const deep=.3*(n-i)+.1,[a,b]=[q.u0-.12-.04*(n-i),q.u1+.12+.04*(n-i)].map(u=>wall.at(u,0,deep))
      hard(w,[a[0],a[2]],[b[0],b[2]],{thick:deep,height:h*(i+1)})
    }
  }
}

// A round zinc pipe with its brackets and a cast-iron foot.
function pipe(wall,u,y0,y1,tint){
  const f=wall.fine,n=6,ring=(r,y)=>Array.from({length:n+1},(_,i)=>{const a=Math.PI*i/n;return wall.at(u+r*Math.cos(a),y,.045+r*Math.sin(a)+.02)})
  const out=p=>{const c=wall.at(u,p[1],.03);return [p[0]-c[0],0,p[2]-c[2]]}
  const tube=(r,a,b,t)=>f.sheet([ring(r,a),ring(r,b)],out,finish.metal,t,{h:4,at:wall.a,skin:(i,j,p)=>[j*.05,p[1]]})
  tube(.05,y0+.9,y1,tint);tube(.062,y0,y0+.95,shade(tint,.55))
  for(let y=y0+1.6;y<y1;y+=1.9)tube(.06,y,y+.05,shade(tint,.6))
}

function chimneys(w,o,fine,site){
  const {parts,style,r,detail,b}=site
  if(style.flat||b.zone===zones.shed&&r()<.7||style.noChimney)return
  const list=[...parts].sort((a,b)=>b.long*b.wide-a.long*a.wide).slice(0,2)
  for(const part of list){
    const n=part.long>15&&detail?2:1
    if(part.wide<3.4)continue
    for(let i=0;i<n;i++){
      // On the ridge or a little way down one slope.
      const xs=part.ring.map(p=>p[0]),zs=part.ring.map(p=>p[1]),cx=xs.reduce((a,b)=>a+b)/xs.length,cz=zs.reduce((a,b)=>a+b)/zs.length
      const t=(n>1?(i?.27:-.27):(r()-.5)*.44)*part.long,q=(r()<.5?-1:1)*(.5+.5*r())*Math.min(1.1,part.wide*.12)
      const x=cx+part.along[0]*t-part.along[1]*q,z=cz+part.along[1]*t+part.along[0]*q
      if(!within(part.ring,x,z))continue
      const y=part.height(x,z),top=Math.min(y+2.3,Math.max(y+.8,part.ridge+.3+.5*r())),h=Math.atan2(part.along[1],part.along[0])
      const wide=.46+.16*r(),long=.55+.5*r(),brick=r()<.5
      o.block([x,y-.7,z],long,top-y+.7,wide,h,brick?finish.brick:finish.plaster,brick?0xffffff:shade(style.wall,.8),{h:9,decay:.55,snow:0,seed:style.seed*9})
      if(!detail)continue
      o.block([x,top,z],long+.14,.1,wide+.14,h,finish.smooth,0x9a9184,{h:9,snow:1})
      if(detail>1){
        o.block([x,top+.1,z],long+.02,.12,wide+.02,h,finish.snow,0xffffff,{h:9})
        fine.block([x+Math.cos(h)*.1,top+.1,z+Math.sin(h)*.1],.24,.34,.24,h,finish.brick,0xc9b2a4,{h:9,snow:.6})
      }
      ;(w.chimneys??=[]).push({x,y:top+.4,z,d:site.d,s:site.s})
    }
  }
}

function icicles(o,site){
  const {parts,style,r}=site
  for(const part of parts)for(const {edge:e,poly} of part.faces){
    if(e.kind!=='eave'||e.length<2.5||!(e.front>.1||e.street))continue
    const n=Math.floor(e.length*(1.1+2.4*r()))
    let u=0
    for(let i=0;i<n;i++){
      u=r()<.7?u+.09+.16*r():r()*e.length
      if(u>e.length)u=r()*e.length
      const out=e.over+.1,x=e.a[0]-e.nz*u+e.nx*out,z=e.a[1]+e.nx*u+e.nz*out,y=e.plane.at-e.plane.slope*e.over-.1
      const l=.1+.62*r()**2.4,k=.011+.02*l,tip=[x,y-l,z]
      for(let j=0;j<3;j++){
        const a=j*2.094,b=a+2.094
        o.face([[x+k*Math.cos(a),y,z+k*Math.sin(a)],[x+k*Math.cos(b),y,z+k*Math.sin(b)],tip],
          unit([Math.cos(a+1.047),.05,Math.sin(a+1.047)]),[[0,0],[1,0],[.5,1]],finish.ice,0xffffff,{h:6})
      }
    }
  }
}

function parapet(o,site){
  const {eave,edges,style}=site
  for(const e of edges){
    const wall=new Wall(o,e.a,e.b,()=>eave-12)
    wall.bar(0,e.length,eave-.2,eave+(style.parapet??.55),-.3,.06,finish.plaster,shade(style.wall,.92),{snow:1,fine:false,decay:.4})
  }
}

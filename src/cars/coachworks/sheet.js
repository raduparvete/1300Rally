import {mix,smooth,clamp,seq,pi,outline,windowCorners,inset} from '../dacia1300/extSurface.js'
import {pillars as framePosts} from '../doors/trim.js'
import {apertures} from '../doors/pressings.js'
import {wheelTrim} from '../battle/sills.js'
import {boxArch,mudflap} from '../wild/arches.js'
import {clamshell,lidGutter,gills} from '../wild/maxi/clamshell.js'

const across=[0,.036,.068,.084,.093,.1,.116,.16,.216,.33,.41,.511,.582,.641,.767,.817,.848,.872,.899,.91,.928,.953,.968,.984,.991,.996,.999,1]
const both=a=>[...a.slice(1).reverse().map(v=>-v),...a]
const row=both(across)
const rib=[-1,-.988,-.961,-.919,-.878,-.797,-.688,-.537,-.404,-.32,-.24,-.151,-.086,-.041,-.021,-.011,0,
  .021,.061,.118,.185,.326,.412,.48,.553,.618,.678,.718,.745,.762,.791,.816,.833,.858,.878,.9,.912,.924,.941,.968,.988,1]
// The 1100 has two pressed folds along each side and fine creases on its
// front lid. Set rows and columns of vertices along them.
const folded=[-1,-.988,-.961,-.919,-.86,-.76,-.63,-.49,-.36,-.24,-.151,-.086,-.045,-.02,-.007,0,
  .012,.02,.035,.09,.21,.33,.42,.465,.484,.492,.5,.508,.516,.535,.57,.605,.64,.68,.72,.77,.82,.87,.92,.96,1]
const deckRow=both([0,.05,.11,.18,.27,.37,.47,.56,.62,.655,.671,.677,.683,.689,.705,.74,.79,.85,.91,.95,.97,.985,1])
const along=[0,.0007,.002,.006,.014,.025,.048,.077,...seq(38,.091,.96),.98,.992,.998,1]
const uvTop=(_u,_t,[x,,z])=>[.5+.5*x,.5-z/4.8]
const sideUV=s=>(_u,_t,[,y,z])=>[.5-s*z/4.8,y/1.132]
const matAt=(m,s)=>m.side[(s+1)/2]
const station=(z,p)=>p.crease(z)
const baseAt=(z,p,arch)=>arch?p.archHeight(z):p.floor(z)
const deckAlong=[...along.slice(0,8),...seq(64,.091,.96),.98,.992,.998,1]
export const papucInlet={span:.41,low:.421,high:.565}
// Grille of the late nose: straight along the bonnet, a wide curve below.
export const papucGrille={span:.511,sill:.616,wide:.335,
  upper:x=>.7515+.0035*(1-(x/.335)**2),
  lower:x=>.741-.106*Math.max(0,1-Math.abs(x/.335)**3.3)**.5}
// Black mask of the 1410, from four cars built between 1985 and 1991. It ends
// inside the wings, whose painted edge rolls around it, and its upper outer
// corner is much rounder than the lower one.
export const sportMask={wide:.698,foot:.534,high:.062,low:.024,brow:(p,x)=>p.top(p.nose,x)-.018}
export function maskEdge(p,grow=0){
  const {wide,foot,high,low}=sportMask,w=wide+grow,f=foot-grow,h=high+grow,l=low+grow
  const top=sportMask.brow(p,w-h)+grow
  const bottom=f+l,start=top-h
  return [...seq(8,-pi/2,0).map(a=>[w-l+l*Math.cos(a),bottom+l*Math.sin(a)]),
    // Rows of the pressing between the two corners, where the wing has its fold.
    ...rib.map(t=>{const c=p.crease(p.nose);return t<0?mix(c,p.floor(p.nose),-t):mix(c,p.belt(p.nose),t)})
      .filter(y=>y>bottom+.001&&y<start-.001).map(y=>[w,y]),
    ...seq(16,0,pi/2).map(a=>[w-h+h*Math.cos(a),top-h+h*Math.sin(a)])]
}

// Split panels in the sheet before triangulation. Both edges share an
// analytic normal. The dark returns under the lid stay on the hinge.
export function pressDeck(b,part,m,p,end,skinsOnly=false){
  const front=end<0,zEnd=front?p.nose:p.tail
  const w=front?p.bonnet[0]:p.boot[0]
  const endZ=key=>front?p.hoodEdge(key*w):p.lidEdge(key)
  const across=p.fold&&front?deckRow:row,path0=p.fold&&front?deckAlong:along
  const joint=w/p.ledge(p.back[0])
  const pt=(key,t)=>{
    const z=mix(zEnd,endZ(front?key:key*joint),t)
    const x=w*key
    return [x,p.top(z,x),z]
  }
  // Face the light-space normal outwards on both halves. Double-sided
  // lighting flips a back face at the fragment, but the shadow receiver's
  // normal bias is applied earlier, at the vertex.
  const path=front?path0.slice().reverse():path0
  const norm=(x,y,z)=>{
    const d=.00046
    return [p.top(z,x+d)-p.top(z,x-d),-2*d,p.top(z+d,x)-p.top(z-d,x)].map(q=>-q)
  }
  const map=(k,t)=>pt(k,t)
  part.grid(m.deck,across,path,map,uvTop,norm)
  for(const s of [-1,1]){
    const rail=(u,t)=>{
      const fixed=front?0:w/p.ledge(p.back[0])
      const z=mix(zEnd,front?p.hoodEdge(mix(w,p.ledge(p.front[0]),u)):endZ(s*mix(fixed,1,u)),t)
      const x=s*mix(front&&p.shut?w:w+.0016,p.ledge(z),u)
      return [x,p.top(z,x),z]
    }
    const clam=front&&p.shut
    ;(clam?part:b).grid(m.deck,s<0?seq(12,1,0):12,path,rail,uvTop,norm)
    if(clam)continue
    // Tucked under the top of the wing, whose stations lie elsewhere.
    b.grid(m.deck,s<0?[1,0]:1,path,(u,t)=>{
      const [x,y,z]=rail(1,t)
      return [x-.0006*s*u,y-.007*u,z]
    },uvTop,()=>[s,1,0])
    // The bonnet of the 1410 rolls down tightly to its front edge.
    if(front&&p.sport){
      const turn=along.findIndex(t=>t>.09)
      b.line(m.seals,along.slice(0,turn+1).map(t=>rail(0,t)),.0025,5,30)
      b.line(m.seals,along.slice(turn).map(t=>rail(0,t)),.0029,5,40)
    }else b.line(m.seals,along.map(t=>rail(0,t)),.0029,5,59)
    part.grid(m.rubber,[0,.25,1],along,(u,t)=>{
      const [x,y,z]=map(s,t)
      return [x-s*.002*u,y-.019*u,z]
    })
    b.grid(m.grille,1,along,(u,t)=>{
      const [x,y,z]=rail(0,t)
      return [x+s*.003*u,y-.048*u,z]
    })
  }
  if(front){
    // Scuttle, return lip and twin banks of demister slots.
    const edge=p.bonnet[1],ends=p.ledge(p.front[0])
    b.grid(m.deck,across,seq(11,1,0),(u,t)=>{
      const z=mix(p.hoodEdge(u*ends)+.001,p.windscreen(-1,u,0)[2]+.002,t),x=u*p.ledge(z)
      return [x,p.top(z,x),z]
    },uvTop,norm)
    // The seam behind the 1100's lid runs out to the doors.
    const seam=p.fold?u=>{const x=u*ends,z=p.hoodEdge(x);return [x,p.top(z,x),z]}:u=>map(u,1)
    b.line(m.seals,across.map(seam),.002,6,p.fold?90:44)
    part.grid(m.seals,across,1,(u,t)=>{
      const [x,y,z]=seam(u)
      return [x,y-.012*t,z]
    })
    b.grid(m.ivory,across,1,(u,t)=>{
      const [x,y,z]=seam(u)
      return [x,y-.053*t,z+.002]
    })
    if(p.fold)slots(part,m,p)
    else if(p.pickup)inlet(b,m,p)
    else for(const s of [-1,1])for(let i=0;i<22;i++){
      const x=s*(.033+i*.0188),a=edge+.038,z=edge+.107
      b.rod(m.grille,[x,p.top(a,x)+.0005,a],[x,p.top(z,x)+.0005,z],.0035,6)
    }
  }
  if(!front&&p.fold){
    // Fixed strip between the rear window and the engine cover.
    b.grid(m.deck,row,seq(6,1,0),(u,t)=>{
      const z=mix(p.windscreen(1,u,0)[2]-.004,p.lidEdge(u)-.001,t),x=u*p.ledge(z)
      return [x,p.top(z,x),z]
    },uvTop,norm)
    b.line(m.seals,row.map(u=>map(u,1)),.0024,6,60)
    part.grid(m.seals,row,1,(u,t)=>{
      const [x,y,z]=map(u,1)
      return [x,y-.014*t,z]
    })
    b.grid(m.ivory,row,1,(u,t)=>{
      const [x,y,z]=map(u,1)
      return [x,y-.05*t,z-.002]
    })
  }
  if(skinsOnly)return
  // Body ends close against the outside edge of each rolled wing.
  const parting=front?p.eleven?.69:.727:p.eleven?.763:p.sport?.703:.776
  // The 1100's nose is hollow around the inner lamps and swells forward
  // again to carry the outer pair.
  const hollow=front&&p.eleven?(x,y)=>.02*smooth((Math.hypot(Math.abs(x)-.483,y-.655)-.1)/.07)*
    (1-smooth((Math.abs(x)-.47)/.07))*smooth((y-.46)/.15):()=>0
  const panel=(u,y)=>{
    const x=u*p.sideWidth(zEnd,y)
    return [x,y,zEnd+hollow(x,y)]
  }
  const paintEnd=(_a,_b,[x,y])=>[.5+x*.5,y]
  // Outer corners of the Sport share every row of vertices with the wings,
  // so no light shows through where the two sheets meet.
  const corner=u0=>{
    const rise=p.crease(zEnd),base=p.floor(zEnd),brim=p.belt(zEnd)
    for(const s of [-1,1]){
      const strip=seq(4,u0,1).map(u=>s*u)
      b.grid(m.ends,(s<0)===front?strip:strip.reverse(),rib,(u,t)=>{
        const y=t<0?mix(rise,base,-t):mix(rise,brim,t)
        return [u*p.sideWidth(zEnd,y),y+(p.top(zEnd,u*p.ledge(zEnd))-brim)*clamp(t),zEnd]
      },paintEnd)
    }
  }
  if(front&&p.pickup){
    // The lower air inlet is a through-cut behind the removable moulding.
    // Keep an entire station on either side, also on the compact pressing.
    const end=w/p.ledge(zEnd)
    corner(end)
    const {span,low,high}=papucInlet,facing=[end,...row.filter(u=>Math.abs(u)<end-.004).reverse(),-end]
    b.grid(m.ends,facing,seq(4,p.floor(zEnd),low),panel,paintEnd)
    for(const s of [-1,1])b.grid(m.ends,facing.filter(u=>s*u>=span),seq(9,low,high),panel,paintEnd)
    const {span:open,sill}=papucGrille
    b.grid(m.ends,facing,seq(5,high,sill),panel,paintEnd)
    for(const s of [-1,1])b.grid(m.ends,facing.filter(u=>s*u>=open),seq(7,sill,parting),panel,paintEnd)
  }else if(front&&p.sport)maskFrame(b,part,m,p,corner,paintEnd)
  else if(p.sport){
    corner(.861)
    b.grid(m.ends,seq(34,-.861,.861),seq(14,p.floor(zEnd),parting),panel,paintEnd)
  }else b.grid(m.ends,front?row.slice().reverse():row,front&&p.eleven?34:23,(u,t)=>panel(u,mix(p.floor(zEnd),parting,t)),paintEnd)
  const lip=(u,t)=>{
    const bottom=panel(u,parting),x=u*p.ledge(zEnd)
    // The nose of the 1100 stops under the overhanging lip of its lid.
    const h=mix(parting,p.top(zEnd,x)-(front&&p.fold?.027:0),t)
    if(p.fold)return [u*p.sideWidth(zEnd,front?h:mix(parting,p.belt(zEnd),t)),h,bottom[2]]
    if(p.sport||front&&p.pickup)return [u*p.sideWidth(zEnd,mix(parting,p.belt(zEnd),t)),h,zEnd]
    return [mix(bottom[0],x,smooth(t)),h,bottom[2]]
  }
  if(front&&p.sport)return
  if(!front&&p.sport){
    const seam=.861
    part.grid(m.ends,seq(41,-seam,seam),12,lip,paintEnd)
    part.line(m.rubber,seq(35,-seam,seam).map(u=>panel(u,parting)),.0025)
  }else if(front&&p.pickup){
    // The late bonnet reaches down to the lamps and the top of the grille.
    const split=x=>.758+.012*smooth((Math.abs(x)-.33)/.09)+.016*smooth((Math.abs(x)-.42)/.17)
    const at=x=>clamp((split(x)-parting)/(p.top(zEnd,x)-parting))
    const {span:open,sill,wide,upper,lower}=papucGrille
    const end=w/p.ledge(zEnd),facing=[end,...row.filter(u=>Math.abs(u)<end-.004).reverse(),-end]
    const above=(u,t)=>lip(u,t*at(u*p.ledge(zEnd)))
    for(const s of [-1,1])b.grid(m.ends,facing.filter(u=>s*u>=open),9,above,paintEnd)
    // Painted surround between those panels and the grille opening.
    const mouth=[...[0,.1,.2,.31,.42,.52,.62,.71,.79,.86,.91,.95,.975,.991,1].map(k=>k*wide)]
    const cells=both(mouth).reverse(),face=(x,y)=>[x,y,zEnd]
    b.grid(m.ends,cells,4,(x,t)=>face(x,mix(sill,lower(x),t)),paintEnd)
    b.grid(m.ends,cells,1,(x,t)=>face(x,mix(upper(x),split(x),t)),paintEnd)
    for(const s of [-1,1]){
      const edge=y=>s*open*(y<=parting?p.sideWidth(zEnd,y):p.sideWidth(zEnd,mix(parting,p.belt(zEnd),(y-parting)/(p.top(zEnd,.35)-parting))))
      b.grid(m.ends,s>0?seq(3,1,0):3,seq(12),(u,t)=>{
        const y=mix(sill,split(mix(wide,Math.abs(edge(.74)),u)),t)
        return face(mix(s*wide,edge(y),u),y)
      },paintEnd)
    }
    const rim=[...cells.slice().reverse().map(x=>[x,lower(x)]),...cells.map(x=>[x,upper(x)])]
    b.grid(m.ends,[...rim,rim[0]],[.014,0],([x,y],d)=>[x,y,zEnd+d],paintEnd)
    b.grid(m.grille,[...rim,rim[0]],[.05,.014],([x,y],d)=>[x,y,zEnd+d])
    const lead=seq(56,1,-1)
    part.grid(m.ends,lead,6,(u,t)=>{
      const x=u*w
      return [x,mix(split(x)+.003,p.top(zEnd,x),t),zEnd]
    },paintEnd)
    b.line(m.seals,seq(80,-1,1).map(u=>[u*w,split(u*w)+.0012,zEnd-.0012]),.0021,5,97)
    for(const s of [-1,1])b.line(m.seals,[[s*w,split(w),zEnd-.001],[s*w,p.top(zEnd,w),zEnd-.001]],.0021,5,4)
  }else b.grid(m.ends,front?row.slice().reverse():row,12,lip,paintEnd)
  if(!front||!p.shut&&!p.pickup){
    const edge=!front&&p.sport?part:b
    edge.line(m.seals,seq(42,-.97,.97).map(u=>[u*w,p.top(zEnd,u*w)-.006,zEnd+.002*end]),.0028,5,49)
  }
}
// Painted sheet around the 1410's mask. The strip above it folds down from the
// bonnet and lifts with it.
function maskFrame(b,lid,m,p,corner,uv){
  const z=p.nose,end=.985,w=p.bonnet[0],gap=.0025,edge=maskEdge(p,gap)
  // The sheet runs a little way under the strip that closes on the wing.
  const side=y=>(end+.006)*p.sideWidth(z,y),[shoulder,over]=edge.at(-1),foot=edge[0][1]
  corner(end)
  b.grid(m.ends,seq(34,end,-end),seq(6,p.floor(z),foot),(u,y)=>[u*p.sideWidth(z,y),y,z],uv)
  const brow=x=>sportMask.brow(p,x)+gap
  for(const s of [-1,1]){
    b.grid(m.ends,s>0?seq(3,1,0):3,edge,(u,[x,y])=>[s*mix(x,side(y),u),y,z],uv)
    // Above the outer lamp the wing carries on to the edge of the bonnet.
    b.grid(m.ends,s>0?seq(8,1,0):8,4,(u,t)=>{
      const low=mix(w+.0016,side(over),u),y=low<shoulder?brow(low):over
      const x=mix(low,mix(w+.0016,(end+.006)*p.ledge(z),u),t)
      return [s*x,mix(y,p.top(z,x),t),z]
    },uv)
    b.line(m.seals,[0,.35,.7,1].map(t=>[s*w,mix(brow(w),p.top(z,w)-.001,t),z-.0004]),.0021,5,4)
    // Folded edge of the opening.
    b.grid(m.ends,s>0?edge.slice().reverse():edge,[0,.016],([x,y],d)=>[s*x,y,z+d],uv)
  }
  const across=row.slice().reverse().map(u=>u*w)
  lid.grid(m.ends,across,3,(x,t)=>[x,mix(brow(x),p.top(z,x),t),z],uv)
  lid.grid(m.ends,across,[.014,0],(x,d)=>[x,brow(x),z+d],uv)
  b.grid(m.ends,seq(30,shoulder,-shoulder),[0,.016],(x,d)=>[x,foot,z+d],uv)
}
// Black slotted moulding across the scuttle of the late cars.
function inlet(b,m,p){
  const at=(u,v,d=0)=>{
    const x=(1-2*u)*(.43+.11*v),z=-1.097+.121*v+.09*x*x
    return [x,p.top(z,x)+d,z]
  }
  b.grid(m.slats,seq(48),seq(8,1,0),(u,v)=>at(u,v,.0035*Math.min(1,7*Math.min(v,1-v,8*u,8-8*u))))
  for(let i=0;i<75;i++){
    const u=(i+.75)/75.5
    b.rod(m.grille,at(u,.17,.0035),at(u,.83,.0035),.0024,5)
  }
  b.line(m.seals,outline(at,.03,.3,.0005,5,24),.0018,5,110,true)
}
// Slots at the back of the 1100's front lid, longest in the middle.
function slots(lid,m,p){
  for(let i=0;i<46;i++){
    const x=(i-22.5)*.0164,back=p.hoodEdge(x)-.016
    const slot=(u,v)=>{
      const a=x+.0088*(u-.5),z=back-(.158-.3*Math.abs(x))*v
      return [a,p.top(z,a)+.0009,z]
    }
    inset(lid,m.grille,slot,.42,.03,2,2)
    lid.rod(m.arch,slot(1,0),slot(1,1),.0012,5)
  }
}
function wing(b,m,p,s,lo,hi,arch=false,lid=null){
  const pt=(z,y,d=0)=>[s*(p.sideWidth(z,y)+d),y,z]
  const skin=matAt(m,s)
  const samples=arch?seq(40,0,pi).map(a=>mix(lo,hi,.5-.5*Math.cos(a))):
    [...new Set([...seq(Math.ceil((hi-lo)/.036),lo,hi),...(p.pickup?seq(14,0,1).map(t=>p.nose+.17*t*t):p.sport?[.0004,.002,.005,.01,.019,.03,.044].map(d=>p.nose+d):[]).filter(z=>z>lo&&z<hi),...p.stations.map(r=>r[0]).filter(z=>z>lo&&z<hi),
      ...p.door.flatMap(z=>seq(14,z-.127,z+.127)).filter(z=>z>lo&&z<hi)])].sort((a,b)=>a-b)
  const yAt=z=>baseAt(z,p,arch)
  const normal=(_,y,z)=>[s,(p.sideWidth(z,y-.0008)-p.sideWidth(z,y+.0008))*625,
    (p.sideWidth(z-.0008,y)-p.sideWidth(z+.0008,y))*625]
  const columns=s>0?samples.slice().reverse():samples
  // A cut above the swage must not turn the lower half of the wing
  // back down into the wheel opening. Keep the cross-section monotone.
  const height=(z,t)=>{
    const y=yAt(z),crease=station(z,p)
    if(p.fold&&t>0)return t<.5?mix(crease,p.fold(z),2*t):mix(p.fold(z),p.belt(z),2*t-1)
    const split=(p.raid||p.wild)&&arch?Math.max(crease,y+.012):crease
    return t<0?mix(split,y,-t):mix(split,p.belt(z),t)
  }
  if(lid){
    // Clamshell edge. The rolled top of the wing lifts with the lid.
    const door=apertures(p).front,end=p.front[0]-.041
    // Its rear end leans back along the front edge of the door.
    const reach=(z,y)=>z+(door(y)-.004-end)*smooth((z-end+.13)/.13)
    const flap=(z,y,d)=>pt(reach(z,y),y,d)
    b.grid(skin,columns,folded.filter(t=>t<=.5),(z,t)=>pt(z,height(z,t)-(t===.5?.0005:0)),sideUV(s),normal)
    lid.grid(skin,columns,seq(18),(z,t)=>flap(z,mix(p.fold(z)+.0025,p.belt(reach(z,p.belt(z))),t)),sideUV(s),normal)
    lid.grid(m.rubber,columns,1,(z,t)=>flap(z,p.fold(z)+.0025+.004*t,-.021*t))
    b.line(m.seals,samples.map(z=>pt(z,p.fold(z)+.0005,-.0015)),.0036,6,samples.length+9)
  }else{
    const sheet=b.doors&&hi>p.front[0]-.06&&lo<(p.eleven?.8:p.post[0]+.022)?b.doors.surface.bind(null,s):b.grid
    sheet(skin,columns,p.fold?folded:rib,(z,t)=>pt(z,height(z,t)),sideUV(s),normal)
  }
  if(!arch){
    // In front of the 1410's wheels the fold is in shadow, under coating.
    b.grid(p.sport&&hi<0?m.grille:m.arch,samples,[0,.12,.43,.69,1],(z,t)=>{
      const kick=smooth((t-.17)/.81)*(.092+.043*smooth((Math.abs(z)-.618)/.196))
      return [s*mix(p.sideWidth(z,yAt(z)),.444,t),yAt(z)-.012*smooth(t*9)+kick,z]
    })
    return
  }
  const path=[pt(lo,p.floor(lo)),...samples.map(z=>pt(z,yAt(z))),pt(hi,p.floor(hi))]
  if(!p.wild){
    b.line(m.arch,path,.0052,7,82)
    b.line(m.rubber,path.map(([x,y,z])=>[x-.014*s,y-.005,z]),.0095,6,79)
  }
  const depths=[0,.046,.128,.26,.45,.65,.82,1],tub=p.pickup&&lo>0
  const inner=tub?.499:p.eleven?.394:.444
  const well=(z,t)=>{
    const y=yAt(z)
    // The pickup tyre runs under the middle of the tub. Roll the last
    // few centimetres down behind the strut rather than through its cup.
    const rise=tub?.072:p.pickup?.111-.063*smooth((t-.41)/.57):.088+.068*(y-.31)/.32
    const crown=y+smooth((t-.05)/.67)*rise
    return [s*mix(p.sideWidth(z,y),inner,t),p.raid||p.wild?Math.min(crown,p.belt(z)-.034):crown,z]
  }
  b.grid(m.grille,samples,depths,well)
  // The tub's skirt climbs toward the tail but its wheelhouse does not.
  const foot=z=>(tub?Math.min(.372,p.floor(z)):p.floor(z))-.015
  b.grid(m.grille,samples,1,(z,t)=>[s*inner,mix(well(z,1)[1],foot(z),t),z])
  for(const z of [lo,hi])b.grid(m.grille,depths,1,(t,v)=>{
    const [x,y]=well(z,t)
    return [mix(s*mix(p.sideWidth(z,p.floor(z)),inner,t),x,v),mix(mix(p.floor(z)-.015,foot(z),smooth(t*4)),y,v),z]
  })
  if(p.wild)p.dress(b,m,p,s,hi>0)
  else if(m.battle&&!p.raid){
    wheelTrim(b,m,s,(lo+hi)*.5,p.arch(hi>0),p.sideWidth,p.floor,p.track)
  }else if(!p.raid&&(!m.classic||p.pickup)){
    const y=p.pickup?.28:.222
    b.box(m.rubber,[s*p.track*.5,y,hi+.011],[.204,.251,.014],.006,[-.12,0,0])
    for(const i of [-1,0,1])b.cyl(m.trim,[s*(p.track*.5+.068*i),y+.061,hi+.021],.006,.007,'z',9)
    if(!m.classic)b.box(m.red,[s*p.track*.5,y-.081,hi+.034],[.171,.018,.004])
  }
}

// Chrome lever of the 1100, thin at the front, with a round push button at
// the latch end.
function leverHandle(b,m,p,s,z,y){
  const x=p.sideWidth(z,y+.012),out=v=>s*(x+v)
  const rows=[[-.088,.0035,.004,.0065],[-.08,.0055,.0055,.0105],[-.04,.0075,.0065,.0135],[.01,.0098,.0075,.0165],[.045,.012,.008,.0185],[.06,.0125,.0075,.0185],[.0665,.0105,.005,.0165]]
  const ring=seq(16,0,2*pi)
  const at=(a,[dz,h,w,d])=>{
    const c=Math.cos(a),q=Math.sin(a)
    return [out(d+.004+w*Math.sign(c)*Math.abs(c)**.6),y+.004+h*Math.sign(q)*Math.abs(q)**.6,z+dz]
  }
  b.grid(m.chrome,ring,rows,at)
  for(const r of [rows[0],rows.at(-1)])b.grid(m.chrome,ring,[0,1],(a,t)=>{
    const e=at(a,r)
    return [mix(out(r[3]+.004),e[0],t),mix(y+.004,e[1],t),e[2]]
  })
  b.blob(m.chrome,[out(.001),y-.004,z+.046],[.007,.021,.027])
  b.blob(m.chrome,[out(.002),y,z-.077],[.006,.01,.015])
  b.cyl(m.chrome,[out(.0145),y-.0135,z+.0515],.0115,.031,'x',22)
  b.cyl(m.rubber,[out(.0306),y-.0135,z+.0515],.0085,.0012,'x',20)
  b.cyl(m.chrome,[out(.0315),y-.0135,z+.0515],.0074,.0024,'x',20)
}

function doorTrim(b,m,p,s){
  const pos=(z,y,d=0)=>[s*(p.sideWidth(z,y)+d),y,z]
  const bottom=p.floor(0)+(p.sill||.061)
  const start=p.front[0],post=p.post[0]
  const joins=[[start,p.belt(start)],[start-.048,p.crease(start)+.061],[start-.059,p.crease(start)-.021],
    [start-.048,bottom+.056],[start-.019,bottom],[post-.031,bottom],[post+.008,bottom+.028],
    [post+.022,p.crease(post)],[post,p.belt(post)]]
  const trace=pairs=>{
    const v=[]
    for(let i=1;i<pairs.length;i++){
      const [a,y]=pairs[i-1],[z,h]=pairs[i]
      const n=Math.ceil(Math.hypot(a-z,y-h)*53)
      for(let j=0;j<n;j++)v.push(pos(mix(a,z,j/n),mix(y,h,j/n),.0014))
    }
    v.push(pos(...pairs.at(-1),.0014))
    b.line(m.seals,v,.0027,5,v.length+3)
  }
  if(!b.doors&&p.cuts){
    const {front,centre,back}=p.cuts,low=front[0][1]
    trace([...front.slice().reverse(),[centre[0][0],low],...centre])
    if(back)trace([[centre[0][0],low],...back])
  }else if(!b.doors)trace(joins)
  const fixed=b
  for(const [i,z] of p.door.entries()){
    const b=fixed.doors?.get(s,i)??fixed
    const y=p.handle,x=p.sideWidth(z,y+.016)
    const material=p.pickup?m.slats:m.chrome
    if(!p.eleven&&!p.pickup)b.blob(m.grille,[s*(p.sideWidth(z,y)+.001),y,z],[.005,.023,.078])
    if(p.sport){
      const recess=(u,v,d)=>pos(z+.171*(u-.5),y+.05*(v-.5),d)
      b.line(m.arch,outline(recess,.18,.38,.0012),.0025,5,39,true)
    }
    if(p.eleven)leverHandle(b,m,p,s,z,y)
    else if(p.pickup){
      // Oval dish with the flap in its upper half, and the lock above it.
      const dish=(u,v,d)=>pos(z+.11*((s<0?u:1-u)-.5),y+.064*(v-.5),d)
      inset(b,m.grille,(u,v)=>dish(u,v,.0012),.36,.47,8,20)
      b.line(m.slats,outline(dish,.36,.47,.0025,6,5),.0042,8,70,true)
      const flap=(u,v)=>dish(mix(.11,.89,u),mix(.4,.93,v),.0035+.0115*Math.sin(pi*u)**.4*Math.sin(pi*v)**.5)
      inset(b,m.slats,flap,.17,.34,7,18)
      const [xk,yh,zh]=pos(z+.052,y+.056,.0015)
      b.cyl(m.slats,[xk,yh,zh],.0115,.007,'x',18)
      b.cyl(m.trim,[xk+s*.0036,yh,zh],.0072,.0014,'x',14)
    }else{
      b.box(material,[s*(x+.028),y+.009,z],[.018,.021,.166],.009)
      for(const d of [-.076,.076]){
        b.box(m.rubber,[s*(p.sideWidth(z+d,y)+.006),y+.007,z+d],[.023,.024,.021],.005)
        b.box(material,[s*(x+.017),y+.008,z+d],[.034,.024,.017],.006)
      }
    }
    if(z===p.door[0]&&!p.eleven&&!p.pickup){
      const [xk,yh,zh]=pos(z+.047,y-.04,.006)
      b.cyl(m.chrome,[xk,yh,zh],.014,.016,'x',19)
      b.box(m.rubber,[xk+s*.0085,yh,zh],[.003,.014,.002])
    }
  }
}

export function sheet(b,m,p,hood,boot){
  b.doors?.fit(p)
  pressDeck(b,hood,m,p,-1)
  if(!p.pickup)pressDeck(b,boot,m,p,1)
  if(p.wild==='maxi'){
    clamshell(boot,m,p)
    lidGutter(b,m,p)
  }
  const front=p.frontArch[0],back=p.rearArch[0],a=p.axle
  for(const s of [-1,1]){
    const lid=p.shut?hood:null,scuttle=p.front[0]-.041
    wing(b,m,p,s,p.nose,-a-front,false,lid)
    wing(b,m,p,s,-a-front,-a+front,true,lid)
    if(lid){
      wing(b,m,p,s,-a+front,scuttle,false,lid)
      wing(b,m,p,s,scuttle,a-back)
    }else wing(b,m,p,s,-a+front,a-back)
    wing(b,m,p,s,a-back,a+back,true)
    wing(b,m,p,s,a+back,p.tail)
    doorTrim(b,m,p,s)
    if(!b.doors)b.grid(m.seat,seq(30,p.front[0],p.back[0]),2,(z,t)=>[
      s*(p.ledge(z)-.014-.077*t),p.belt(z)-.412*t-.008,z])
  }
}

export function glazing(b,m,p){
  const {tip,roof,sideGlass,post,quarter,back}=p
  b.grid(m.deck,row,seq(41,back[1],p.front[1]),(u,z)=>roof(z,u),uvTop)
  for(const s of [-1,1]){
    const wall=(z,t,d)=>sideGlass(s,z,t,d)
    const slim=!p.pillar,[foot,head,ahead,behind]=p.pillar||[.036,.048,.028,.035]
    const A=t=>tip(-1,t),B=t=>A(t)+mix(foot,head,t)
    const rest=t=>Array.isArray(ahead)?mix(...ahead,t):ahead
    const C=t=>mix(...post,t)-rest(t),D=t=>C(t)+rest(t)+behind
    const E=t=>quarter?mix(...quarter,t)-.012*Math.sin(pi*t):tip(1,t)-.062
    const F=t=>tip(1,t)
    const windows=p.pickup?[[B,C]]:[[B,C],[D,E]]
    const pillars=p.pickup?[[A,B],[C,F]]:[[A,B],[C,D],[E,F]]
    // The 1100's door frames are broad pressings of the same colour, with
    // their shut lines in the middle of the post and along the drip rail.
    framePosts(b,m,s,wall,pillars,p.eleven?2:1,s>0,...(slim?[]:
      [t=>(rest(t)+behind)*.5-.0015,[t=>mix(p.edges[0],p.edges[1],t),t=>mix(p.edges[2],p.edges[3],t)]]))
    const fixed=b
    const door=i=>fixed.doors?.get(s,i)??fixed
    for(const [i,[a,d]] of windows.entries()){
      const b=door(i)
      for(const bank of [[0,.047],[.928,1]])b.grid(m.ivory,s>0?seq(13,1,0):13,bank,(u,t)=>wall(mix(a(t),d(t),u),t))
      const pane=(u,v,l)=>{
        const t=mix(.046,.929,v)
        return wall(mix(a(t),d(t),s<0?u:1-u),t,l)
      }
      if(p.wild!=='maxi'||!i)b.grid(m.windows,16,12,(u,v)=>pane(u,v,-.003))
      if(p.wild==='maxi'&&i)gills(b,m,s,pane)
      windowCorners(b,m,pane,.068,.112)
      b.line(m.rubber,outline(pane,.068,.112,.002,5,12),p.pickup?.013:.0096,7,86,true)
      if(p.pickup)b.line(m.slats,outline(pane,.068,.112,.0095,5,12),.0029,5,86,true)
    }
    door(0).line(m.slats,seq(18,B(0),C(0)+.022).map(z=>wall(z,.041,.005)),.0046,6)
    if(!p.pickup)door(1).line(m.slats,seq(18,C(0)+.022,E(0)-(p.sport?.03:0)).map(z=>wall(z,.041,.005)),.0046,6)
    if(!p.eleven)(slim?door(0):b).line(m.seals,seq(14).map(t=>wall(slim?C(t)+.028:mix(...post,t),t,.002)),.0036,6)
    b.line(m.arch,[...seq(13,0,.972).map(t=>wall(A(t),t,.002)),
      ...seq(26,A(1),F(1)-.047).map(z=>wall(z,1,.003)),
      ...seq(6,1,.912).map(t=>wall(F(t)-.049*smooth((t-.912)/.088),t,.003))],.0054,6,72)
    if(p.eleven){
      // Two sliding panes with a slim plated post between them.
      const x=t=>.458-.012*t
      door(1).line(m.chrome,seq(12,.045,.926).map(t=>wall(x(t),t,.003)),.0062,7)
      door(1).line(m.seals,seq(12,.045,.926).map(t=>wall(x(t)+.0085,t,.002)),.0045)
      door(1).blob(m.chrome,wall(x(.09)+.021,.09,.006),[.005,.011,.011])
    }

  }
  for(const end of [-1,1]){
    const rear=end>0,utility=p.pickup&&rear
    const edge=p.screen?p.screen[rear?1:0]:utility?.844:rear?.926:.94
    const low=utility?.162:rear?.066:.057,high=utility?.884:.942
    const patch=(u,t,d)=>p.windscreen(end,u*end,t,d)
    for(const a of [[-1,-edge],[edge,1]])b.grid(m.ivory,seq(6,...a),16,(u,t)=>patch(u,t,0))
    if(rear&&p.wild==='maxi')continue
    for(const v of [[0,low+.002],[high-.002,1]])b.grid(m.ivory,seq(42,-edge,edge),seq(5,...v),(u,t)=>patch(u,t,0))
    const glass=(u,v,d)=>patch((2*u-1)*edge,mix(low,high,v),d)
    b.grid(m.windows,36,19,(u,v)=>glass(u,v,-.002))
    const rx=p.eleven?.061:.044,ry=.134
    windowCorners(b,m,glass,rx,ry)
    b.line(m.rubber,outline(glass,rx,ry,.001,5,17),.0123,7,108,true)
    if(!p.sport)b.line(p.pickup?m.slats:m.chrome,outline(glass,rx,ry,p.eleven?.0095:.0115,5,17),p.eleven?.0062:.003,p.eleven?7:5,105,true)
    // A furnished dash and footwell stand in front of the cowl.
    // The fat rear tyres of the Coastă come up where the apron would hang.
    const drop=rear&&p.wild&&p.eleven?.44:rear||b.compact||p.logan?1:.27
    if(!rear||!p.pickup)b.grid(m.grille,26,1,(u,t)=>{
      const [x,y,z]=patch(u*2-1,0,0)
      return [x,y-.336*drop*t,z-end*.117*drop*t]
    })
  }
}

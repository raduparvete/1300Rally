import {breakFrame,closeBreak,cornerLight,wingLight,loadSpace} from './breakBody.js'
import {screenEdge} from './linkage.js'
import { seq, smooth, clamp, pi, tau, mix, inset, outline, windowCorners } from './extSurface.js'
import {shoulderInset,sillInset,crownDrop} from './stampings.js'
import {pillars as framePosts} from '../doors/trim.js'
import {footwell} from '../doors/occupants.js'
import {wheelTrim} from '../battle/sills.js'
import {nosePanel} from '../cn4/nose.js'
import {alongPlateau,laterBonnet} from '../cn4/bonnet.js'
import {doorTrim,quarterVent,wingTrim} from '../cn4/flank.js'

export const axle = 1.2205
const nose=-1.988, tail=2.172
// Side elevations were scaled at the two front and rear hub centres.
// Metres along the car, with the axles at ±1.2205. The side stamp runs
// nearly level. The scuttle and boot rise independently above this line.
// Overhangs, widths, roof and boot follow the factory's dimensioned drawing
// (Wikimedia Commons, Renault 12 dimensions). In plan the body draws in
// steadily from the rear doors to the lamps. The Break shares the doors, then
// carries on almost parallel to its upright tail.
const drawIn=z=>.0155*(z-.4+Math.sqrt((z-.4)**2+.04))
const plan=z=>.813-.022*((z-.05)/1.52)**2-.021*smooth((-z-1.599)/.407)
  -.027*(1-Math.sqrt(1-clamp(1-(z-nose)/.07)**2))-.014*smooth((z-2.1)/.077)
const halfWidth=z=>plan(z)-drawIn(z)
const estateWidth=z=>plan(z)-drawIn(Math.min(z,1.064))
export const shoulderDepth=z=>.095-.016*smooth((z-1.02)/.46)-.051*smooth((-z-1.33)/.644)
const ledge=z=>halfWidth(z)-shoulderDepth(z)
// Straight gutters beside the boot. The rear wings follow the taper of the
// body, while each side of the opening runs almost parallel to the centre.
export const deckSeam=z=>z>1.3?.630-.012*(z-1.45):.889*ledge(z)
const rearRoll=z=>1-Math.sqrt(1-clamp(1-(tail-z)/.035)**2)
const belt=z=>{
  if(z<-.735){
    const t=(-.735-z)/1.253
    const turn=1-Math.sqrt(1-clamp(1-(z-nose)/.047)**2)
    return .91-.098*t-.046*t*t-.024*turn
  }
  if(z<1.46) return .91+.018*(z+.735)-.004*Math.sin((z+.735)*2.86)
  // The boot leaves the waist in a short curve, then falls in a straight line.
  const t=z-1.46
  const y=.91+.018*2.195-.004*Math.sin(2.195*2.86)
  return y-.305*(t<.12?t*t/.24:t-.06)-.023*rearRoll(z)
}
export const stamp=z=>.702+.005*z-.0086*z*z-.015*smooth((z-1.754)/.416)
export const floor=z=>.248+.079*smooth((-z-1.4)/.2)+.052*smooth((-z-1.5)/.5)
  +.059*smooth((z-1.4)/.175)+.066*smooth((z-1.56)/.61)
// The front wing follows the tyre with room for steering. The rear wheel
// sits partly behind a much flatter, forward-biased arch, visible from
// both sides of the 1970 model. These dimensions refer to the stamping,
// not the tyre travel or the collision hull.
const rearProfile=[.309,.255,2.65],frontProfile=[.319,.305,2.12]
const archProfile=rear=>rear?rearProfile:frontProfile
export function archHeight(z,rear=z>0){
  const t=Math.min(1,Math.abs((Math.abs(z)-axle)/.349))
  const [base,rise,n]=archProfile(rear)
  return base+rise*Math.max(0,1-t**n)**(1/n)
}
// How far the flank draws in above and below its crease.
export const bevel=(z,shoulder)=>.008*smooth((shoulder-.884)/.116)
  +(shoulderDepth(z)-.008)*mix(shoulder**1.5,shoulderInset(z,shoulder),.73)
export const tuck=(z,depth)=>mix(.023*depth+.17*depth**2+.014*smooth((depth-.287)/.102)+.031*smooth((depth-.385)/.095),
  sillInset(z,depth),.57)
function sideWidth(z,y,form=saloon){
  const crease=stamp(z), h=form.belt(z)-crease
  const shoulder=clamp((y-crease)/h)
  if(shoulder===1)return form.ledge(z)
  const depth=Math.max(0,crease-y)
  const [base,rise,n]=archProfile(z>0)
  const wheel=(Math.abs((Math.abs(z)-axle)/.349)**n+(Math.max(0,y-base)/rise)**n)**(1/n)
  const lip=.013*Math.exp(-(((wheel-1.015)/.075)**2))
  const creaseLight=.005*Math.exp(-(((y-crease)/.013)**2))
  const crown=.0013*Math.cos(z*6.93+2.42)*Math.sin(Math.min(pi,depth*6.8))
  return form.halfWidth(z)-bevel(z,form.square?form.square(z,shoulder):shoulder)-tuck(z,depth)+lip+creaseLight+crown
}
function deckY(z,u){
  const a=Math.abs(u), end=Math.min(z-nose,tail-z)
  const crown=z>0?.016*(1-u*u)+.021*(1-u**24):
    .037-.008*u*u-.57*crownDrop(z,u)-(.029-.57*crownDrop(z,1))*u**24
  const channel=a*ledge(z)-deckSeam(z)
  const edge=z>1.3?.0028*Math.exp(-(((channel-.014)/.017)**2))-.0068*Math.exp(-((channel/.0054)**2)):
    .007*Math.exp(-(((a-.927)/.046)**2))-.0042*Math.exp(-(((a-.889)/.01)**2))
  const hood=.0095*smooth((-z-.91)/.14)*smooth((z+1.93)/.11)*(1-smooth((a-.083)/.023))
  const flange=edge*smooth((a-.991)/.009)
  const scuttle=z<0?.013*smooth((z+1.1)/.22)*(1-a**8):0
  return belt(z)+scuttle+crown+edge+hood-(z<0?.009*(1-u**24)*Math.exp(-end/.029):0)+.008*Math.sin(pi*end/1.26)*(1-a**6)-flange
}
const deckXYZ=(z,u,d=0)=>[u*ledge(z),deckY(z,u)+d,z]
// Differentiate the stamped sheet independently of triangle size. Specular
// lines must travel smoothly along the raised central pressing in hood view.
// Another pressing of the same panel is given as a height above this one.
const asDrawn=()=>0
export const panelY=(x,z,press=asDrawn)=>deckY(z,x/ledge(z))+press(z,x/ledge(z))
const deckNormal=(direction,press)=>(x,y,z)=>{
  const h=.00062
  const dx=panelY(x+h,z,press)-panelY(x-h,z,press)
  const dz=panelY(x,z+h,press)-panelY(x,z-h,press)
  return [dx*direction,-2*h*direction,dz*direction]
}
export const ridgeRows=[-1,-.997,-.94,-.87,-.81,-.72,-.63,-.52,-.41,-.32,-.23,-.145,-.079,-.04,-.017,0,.03,.067,.11,.21,.33,.48,.62,.75,.86,.92,.962,.99,1]
const rearRows=[floor(tail),.38,.42,.447,.462,.469,.472,.476,.482,.487,.491,.496,.509,.532,.565,.598,.64,.661,.678,.682,.688,.694,.698,.701,.705]
const lidRows=[0,.06,.16,.28,.46,.64,.82,.92,.975,1]
// Use the exact same vertices on each side of the pressed corner. A
// T-junction here opens up as a dark triangle at the belt-line crease.
const crest=stamp(tail)
const panelYAt=t=>t<0?mix(crest,floor(tail),-t):mix(crest,belt(tail),t)
const wingRow=y=>(y-crest)/(y<crest?crest-floor(tail):belt(tail)-crest)
const wingRows=[...new Set([...ridgeRows,...rearRows.map(wingRow),
  ...lidRows.map(t=>wingRow(mix(.705,belt(tail),t)))])].sort((a,b)=>a-b)
const backRows=rows=>rows.map(panelYAt).filter(y=>y<=.705)
const lipRows=rows=>rows.map(panelYAt).filter(y=>y>=.705).map(y=>(y-.705)/(belt(tail)-.705))
const topUV=(_u,_v,[x,,z])=>[.5+.5*x,.5-z/4.8]
const fa=t=>-.738+.438*t+.003*Math.sin(t*pi)+.019*smooth((t-.84)/.16)
const ra=t=>1.505-.385*t-.022*Math.sin(t*pi)-.02*smooth((t-.9)/.1)
const roofEdge=z=>{
  const t=clamp((z-fa(1))/(ra(1)-fa(1)))
  return 1.319+.051*(1-(1-t)**3)-.016*smooth((t-.853)/.147)
}
export function sideGlass(s,z,t,d=0,form=saloon) {
  const x=mix(form.ledge(z),.621,t)+.011*Math.sin(pi*t)+.002*Math.cos(5.3*z)*Math.sin(pi*t)+d
  return [s*x,mix(form.belt(z),form.roofEdge(z),t),z]
}
function roof(z,u,d=0) {
  const w=clamp((z-fa(1))/(ra(1)-fa(1)))
  const bow=1-u*u
  const step=.019*smooth((w-.957)/.036)*Math.max(0,bow)**.3
  return [.621*u,roofEdge(z)+(.046+.022*Math.sin(w*pi))*Math.max(0,bow)**.54+d-step,z+mix(-.048,.024,w)*bow]
}
// The rear glass is wider at the sill than under the roof.
export const rearEdge=t=>.913-.054*t
export function windscreen(end,u,t,d=0) {
  const z=(end===1?ra:fa)(t), w=sideGlass(1,z,t)[0], bow=1-u*u
  const dz=end===1?(.046-.022*t-.011*Math.sin(t*pi)):(-.078+.03*t-.017*Math.sin(t*pi))
  const y=mix(deckY(z+dz*bow,u),roof(z,u)[1],t)
  return [u*w,y+d*.64,z+dz*bow+end*d*.76]
}

// The gutter follows a nearly straight line even as the wings taper.
// Keep a shared row of vertices on the opening, including the rolled
// over lip, so the latch can release without pulling on the quarters.
function bootSection(sheet,movable,columns,emit){
  const cut=.939
  const centre=columns.filter(u=>Math.abs(u)<=cut)
  const map=(u,boundary)=>Math.sign(u)*(Math.abs(u)<=cut?
    Math.abs(u)*boundary/cut:mix(boundary,1,(Math.abs(u)-cut)/(1-cut)))
  emit(movable,centre,map)
  for(const s of [-1,1])emit(sheet,columns.filter(u=>s*u>=cut),map)
}

export const saloon={tail,bead:stamp,ledge,halfWidth,belt,roofEdge,ra,roof,sideWidth,maxY:belt}
// The rear wings of the last saloons stand upright beside the wide lamps and
// turn over only at the edge of the boot. Forward of that they are the same.
export const lateSaloon={...saloon,square:(z,t)=>mix(t,t**(1+3.2*smooth((z-1.42)/.72)),smooth((z-1.3)/.5)),
  wingRows:[...new Set([...wingRows,...seq(30,.4,.97),.975,.98,.985,.9925,.995,.9975])].sort((a,b)=>a-b),
  sideWidth:(z,y)=>sideWidth(z,y,lateSaloon)}
const formOf=m=>m.estate?estate:m.cn4?lateSaloon:saloon
export const estate=breakFrame({halfWidth:estateWidth,belt,sideWidth,shoulderDepth,fa,floor,stamp,ridgeRows})
function shell(b,m,lid,boot,form) {
  const {tail,ledge,belt,ra,sideWidth}=form
  const cuts=[nose,-axle-.349,-axle+.349,axle-.349,axle+.349,tail]
  const shoulder=[.798,.816,.829,.85,.872,.879,.885,.889,.893,.9,.911,.924,.944,.959,.975,.989,.997,1]
  const across=[...shoulder.map(v=>-v).reverse(),...seq(19,-.777,-.118),-.101,-.095,-.087,-.078,0,.078,.087,.095,.101,...seq(19,.118,.777),...shoulder]
  // Carry the crown into the bases of both curved windshields.
  const cowl=(end,u)=>windscreen(end,u,0,0)[2]
  const longitudinal=[0,.0004,.0015,.004,.008,.014,.021,.029,.036,.045,.052,...seq(42,.056,1)]
  const cut=-1.003
  const centre=across.filter(u=>Math.abs(u)<=.889)
  const press=m.cn4?laterBonnet:asDrawn,top=(z,u,d=0)=>deckXYZ(z,u,press(z,u)+d)
  const front=(u,t)=>{const z=mix(nose,cut,t);return top(z,m.cn4?alongPlateau(z,u):u)}
  for(const s of [-1,1]){
    b.grid(m.deck,across.filter(u=>s*u>=.889),longitudinal,front,topUV,deckNormal(1,press))
    b.grid(m.ivory,2,longitudinal,(v,t)=>top(mix(nose,cut,t),s*(.889+.002*v),-.022*v))
    lid.grid(m.seals,1,longitudinal,(v,t)=>top(mix(nose,cut,t),s*(.888-.002*v),-.011*v))
  }
  lid.grid(m.deck,centre,longitudinal,front,topUV,deckNormal(1,press))
  b.grid(m.deck,across,12,(u,t)=>top(mix(cut,cowl(-1,u)+.002,t),u),topUV,deckNormal(1,press))
  lid.grid(m.seals,centre,1,(u,v)=>top(cut-.001,u,-.008*v))
  b.grid(m.ivory,centre,1,(u,v)=>top(cut+.001,u,-.037*v))
  if(m.estate)closeBreak(b,m,boot,form)
  else saloonDeck(b,m,boot,cowl,longitudinal,form)
  for(const end of m.estate?[-1]:[-1,1]) {
    // Below the screen the sheet draws in between the door posts. It is
    // short where a furnished dash stands in front of it.
    const drop=end<0&&!b.compact?.09:.45
    b.grid(m.seat,across,end>0?12:[0,.05,1],(u,t)=>{
      const [x,y,z]=deckXYZ(cowl(end,u),u)
      const side=end<0?t?.64:.676:1
      return [Math.max(-side,Math.min(side,x)),y-(end<0?.003:0)-drop*t,z-.06*end*t]
    })
  }
  for(const s of [-1,1]) {
    const pt=(z,y,d=0)=>[s*(sideWidth(z,y)+d),y,z]
    const uv=(_z,_v,[,y,z])=>[.5-s*z/4.8,y]
    const skin=m.side[(s+1)/2]
    if(!b.doors)b.grid(m.seat,seq(22,fa(0),ra(0)),1,(z,t)=>[s*(ledge(z)-.018-.099*t),belt(z)-t*.398-.006,z])
    // Sample the continuous surface normal across panel and arch boundaries
    // so the environment reflection doesn't kink at each triangle strip.
    const sideNormal=(_,y,z)=>[-1,s*(sideWidth(z,y+.001)-sideWidth(z,y-.001))*500,
      s*(sideWidth(z+.001,y)-sideWidth(z-.001,y))*500]
    for(let i=0;i<5;i++){
      const overWheel=i===1||i===3
      const samples=overWheel
        ?seq(24,0,pi).map(a=>mix(cuts[i],cuts[i+1],.5-.5*Math.cos(a)))
        :i===4&&m.estate?form.wingSamples(cuts[i]):i===4?[...seq(16,cuts[i],tail-.058),tail-.038,tail-.026,tail-.015,tail-.007,tail-.002,tail-.00018,tail]:
          i===0?[nose,nose+.0004,nose+.002,nose+.005,nose+.01,nose+.019,nose+.03,nose+.044,
            ...seq(16,nose+.053,cuts[i+1])]:seq(39,cuts[i],cuts[i+1])
      const bottom=z=>overWheel?archHeight(z,i===3):floor(z)
      const rows=i===4?form.wingRows||wingRows:ridgeRows
      const sheet=b.doors&&(i===2||i===3)?b.doors.surface.bind(null,s):b.grid
      sheet(skin,samples,rows,(z,t)=>{
        const h=stamp(z)
        return pt(z,t<0?mix(h,bottom(z),-t):mix(h,form.maxY(z),t))
      },uv,m.estate&&i===4?(x,y,z)=>wingLight(s,sideNormal(x,y,z),y,z,form.belt(2.052)):sideNormal)
      if(!overWheel)b.grid(m.grille,samples,[0,.24,1],(z,t)=>{
        const y=bottom(z)
        const x=mix(sideWidth(z,y),Math.abs(z)<.87?.691:.451,t)
        return [s*x,y-.012*smooth(t*3.1),z]
      })
      if(overWheel) {
        const path=[pt(samples[0],floor(samples[0])),...samples.map(z=>pt(z,bottom(z))),pt(samples.at(-1),floor(samples.at(-1)))]
        b.line(m.arch,path,.0058,8,71)
        b.line(m.rubber,path.map(([x,y,z])=>[x-.013*s,y-.005,z]),.012,5,36)
        const wz=i===1?-axle:axle
        // The wing folds inwards and the wheelhouse rises over the tyre
        // before closing against the inner stamping. Seal both returns
        // down to the sill so no sky shows through on full steering lock.
        const rim=.455
        const arch=(z,t)=>{
          const y=bottom(z),rise=smooth((t-.05)/.63)
          return [s*mix(sideWidth(z,y),rim,t),y+rise*(.081+.064*(y-.3)/.31),z]
        }
        const depth=[0,.037,.11,.34,.62,.75,1]
        b.grid(m.grille,samples,depth,arch)
        const low=z=>floor(z)-.016
        b.grid(m.grille,samples,1,(z,t)=>[s*rim,mix(low(z),arch(z,1)[1],t),z])
        for(const z of [samples[0],samples.at(-1)]){
          b.grid(m.grille,depth,1,(t,f)=>{
            const [x,y]=arch(z,t)
            return [mix(s*mix(sideWidth(z,floor(z)),rim,t),x,f),mix(low(z),y,f),z]
          })
        }
        if(m.battle){
          wheelTrim(b,m,s,wz,[.349,...archProfile(wz>0)],sideWidth,floor,1.312)
          continue
        }
        if(m.classic){
          if(wz>0)b.box(m.rubber,[s*.663,.23,wz+.388],[.168,.205,.009],.004,[-.281,0,0])
          continue
        }
        b.box(m.rubber,[s*.672,.222,wz+.352],[.202,.258,.019],.008,[-.105,0,0])
        b.box(m.red,[s*.672,.137,wz+.374],[.157,.027,.005])
        for(let j=0;j<3;j++) b.cyl(m.trim,[s*(.605+j*.066),.275,wz+.363],.006,.006,'z',8)
      }
    }
    if(m.cn4)wingTrim(b,m,s,sideWidth)
    else{
      b.line(m.trim,seq(28,-.85,.85).map(z=>pt(z,.341,.004)),.009,6)
      b.line(m.rubber,seq(28,-.85,.85).map(z=>pt(z,.331,.002)),.007,5)
    }
    // Door reveals follow the rear wheel opening on the trailing edge.
    if(!b.doors)for(const points of [
      [[fa(0),1],[-.757,.954],[-.778,.902],[-.791,.788],[-.792,.63],[-.783,.33],[-.775,.154],[-.755,.15],[-.47,.15],[.199,.15]],
      [[.224,1],[.216,.89],[.204,.76],[.199,.55],[.199,.15],[.7,.15],[.842,.15],[.858,.21],[.892,.337],[.953,.44],[1.061,.5],[1.098,.691],[1.104,.87],[1.075,1]]
    ]) {
      const door=[]
      for (let k=1;k<points.length;k++) {
        const [a,l]=points[k-1], [c,h]=points[k]
        for(const v of seq(1+Math.ceil(Math.abs(h-l)*24)).slice(k>1?1:0)){
          const z=mix(a,c,v)
          door.push(pt(z,mix(.237,belt(z),mix(l,h,v)),.0009))
        }
      }
      b.line(m.seals,door,.0026,5,96)
    }
    for (const z of [.076,.953]) {
      const y=.851, x=sideWidth(z,y)
      const door=b.doors?.get(s,z>.2?1:0)??b
      if(m.cn4){doorTrim(door,m,s,sideWidth,z>.2);continue}
      door.blob(m.seals,[s*(x+.002),y,z],[.006,.025,.089])
      door.box(m.chrome,[s*(x+.019),y+.009,z],[.022,.025,.164],.008)
      for (const offset of [-.078,.078]) door.box(m.chrome,[s*(x+.011),y+.006,z+offset],[.026,.026,.018],.005)
      if(z<.2) {
        door.cyl(m.chrome,[s*(x+.005),y-.048,z+.015],.014,.011,'x',12)
        door.box(m.rubber,[s*(x+.012),y-.048,z+.015],[.003,.014,.002])
      }
    }
    // Paired scuttle air intakes, below the wiper pivots.
    // The 1310 has one long row of them.
    const slots=m.cn4?[40,.0072,.0144]:[22,.034,.0157]
    for(let i=0;i<slots[0];i++) {
      const u=s*(slots[1]+i*slots[2])/ledge(-.93)
      b.rod(m.steel,top(-.953,u,.0014),top(-.899,u,.0014),.0033,4)
    }
  }
  if(m.cn4)nosePanel(b,m,lid,across)
  else{
    b.grid(m.ends,across,ridgeRows,(u,t)=>noseFace(u,t),(_u,_v,[x,y])=>[.5+x*.5,y])
    b.line(m.seals,seq(48,-.855,.855).map(u=>noseFace(u,.85,.001)),.0018)
  }
}
// Both sides join this closing panel on exactly the same vertices.
// Keep the outside rail straight as the inner bonnet rolls over.
export function noseFace(u,t,d=0,press=asDrawn){
  const z=nose,crease=stamp(z),y=t<0?mix(crease,floor(z),-t):mix(crease,belt(z),t)
  const lift=Math.abs(u)===1?0:(deckY(z,u)+press(z,u)-belt(z))*smooth((t-.31)/.69)
  return [u*sideWidth(z,y),y+lift,z-d]
}

function saloonDeck(b,m,boot,cowl,longitudinal,form){
  const rearRails=[.808,.836,.863,.887,.901,.91,.916,.922,.928,.933,.939,.945,.95,.956,.962,.969,.975,.982,.989,.994,.998,1]
  const crossBoot=[...rearRails.map(v=>-v).reverse(),...seq(48,-.78,.78),...rearRails]
  const rolledRows=[0,.00031,.0012,.0038,.007,.012,.02,.031,.044,...longitudinal.slice(9)]
  bootSection(b,boot,crossBoot,(part,cols,map)=>{
    part.grid(m.deck,cols,rolledRows,(u,t)=>{
      const z=mix(tail,cowl(1,u)-.002,t)
      return deckXYZ(z,map(u,deckSeam(z)/ledge(z)))
    },topUV,deckNormal(-1))
  })
  // Inner return, weather channel and the dark luggage compartment.
  // These are only visible through the gap when the rear catch lets go.
  boot.grid(m.rubber,30,1,(u,t)=>{
    const x=(u*2-1)*deckSeam(tail)
    return [x,.706+.057*t,tail-.004-.017*t]
  })
  // The competition shell has an open, fully lined luggage well. A flat
  // shelf here would cut through the spare and the recessed licence plate.
  for(const s of [-1,1]){
    boot.grid(m.rubber,rolledRows,1,(t,v)=>{
      const z=mix(tail,cowl(1,.939)-.002,t)
      return deckXYZ(z,s*(deckSeam(z)-.002*v)/ledge(z),-.018*v)
    })
  }
  for(const s of [-1,1]){
    const seam=seq(39,1.503,tail-.004).map(z=>deckXYZ(z,s*deckSeam(z)/ledge(z),-.002))
    b.line(m.seals,seam,.0027,6,46)
  }
  rearPressing(b,m,crossBoot,boot,form)
}

// The central part of the valance is drawn forward to seat the registration
// plate and the recessed filler neck. Above the stainless strip the boot lid
// rolls down as a separate skin between the tips of the two rear wings.
// Between the tall lamps of the last saloons it is narrower at the bottom.
export function platePocket(x,y,late=false){
  const edge=late?.322+.23*(y-.557):.353+.13*(y-.52)
  const dy=Math.min(y-.469,.701-y)
  return -.022*smooth((edge+.023-Math.abs(x))/.032)*smooth(dy/.021)
}
function rearPressing(b,m,crossBoot,boot,{sideWidth,wingRows:rows=wingRows}){
  const uv=(_u,_v,[x,y])=>[.5+x*.5,y],skin=m.back||m.ends
  const centre=[...seq(14,0,.406),...seq(28,.42,.55),.57,.59,.63,.69,.74,.815,.861,.893,.922,.941,.957,.973,.988,.996,1]
  b.grid(skin,[...centre.slice(1).reverse().map(v=>-v),...centre],backRows(rows),(u,y)=>{
    const x=u*sideWidth(tail,y)
    return [x,y,tail+platePocket(x,y,m.cn4)]
  },uv)
  bootSection(b,boot,crossBoot,(part,cols,map)=>part.grid(skin,cols,lipRows(rows),(key,t)=>{
    const width=sideWidth(tail,mix(.705,belt(tail),t))
    const roll=smooth((t-.64)/.36)
    const u=map(key,deckSeam(tail)/mix(width,ledge(tail),roll))
    const [x,y]=deckXYZ(tail,u)
    if(Math.abs(u)===1){const edge=mix(.705,belt(tail),t);return [u*sideWidth(tail,edge),edge,tail]}
    const h=mix(.705,y,t)
    const lip=smooth(t/.25)*(1-smooth((t-.85)/.15))
    return [mix(u*width,x,roll),h,tail+.0035*lip*(1-u*u)]
  },uv))
  for(const s of [-1,1]){
    const x=s*deckSeam(tail)
    const z=tail-.006
    const h=deckY(z,x/ledge(z))
    b.line(m.seals,[[x,h,z],[x,h-.012,tail+.001],[x,.722,tail+.002],[x,.71,tail+.002]],.0026,6,16)
    b.line(m.rubber,seq(20).map(t=>[x*t,.7095-.006*t*t,tail+.003]),.0036,6,22)
  }
}

// Painted metal closes the four corners behind the radiused windlace.
// The glass itself continues beneath the seal, as does its wiper mask.
function glassAndRoof(b,m,form) {
  const {roof,ra}=form,bright=m.surround||m.chrome
  const across=[-1,-.998,-.99,-.975,-.951,-.917,-.879,...seq(24,-.82,.82),.879,.917,.951,.975,.99,.998,1]
  b.grid(m.deck,across,seq(m.estate?63:40,fa(1),ra(1)),(u,z)=>roof(z,u),topUV)
  // Wide painted C pillars and narrow separate window frames.
  for(const s of [-1,1]) {
    const wall=(z,t,d)=>sideGlass(s,z,t,d,form)
    const start=t=>fa(t)+.050+.009*t
    const postF=t=>.186+t*.021, postR=t=>postF(t)+.071
    const end=t=>1.074-.239*t-.008*Math.sin(pi*t)
    const q1=t=>end(t)+.076+.008*t,q2=t=>1.901-.292*t-.007*Math.sin(pi*t)
    const pillars=[[fa,start],[postF,postR]],openings=[[start,postF],[postR,end]]
    if(m.estate){
      pillars.push([end,q1])
      b.grid(m.ivory,[0,.3,.5,.62,.72,.81,.89,.95,1],14,(u,t)=>wall(mix(q2(t),ra(t),u),t,0),undefined,(_,y,z)=>{
        const base=form.belt(1.95),t=clamp((y-base)/(form.roofEdge(ra(1))-base))
        return cornerLight(s,smooth(((z-q2(t))/(ra(t)-q2(t))-.38)/.62),true).map(v=>-v*s)
      })
      openings.push([q1,q2])
    }else pillars.push([end,ra])
    framePosts(b,m,s,wall,pillars,2)
    const door=i=>b.doors?.get(s,i)??b
    const fixed=b
    for (const [i,[a,c]] of openings.entries()) {
      const b=fixed.doors?.get(s,i)??fixed
      for(const row of [[0,.032],[.921,1]]) {
        b.grid(m.ivory,8,row,(u,t)=>wall(mix(a(t),c(t),u),t))
      }
      const window=(u,v,d)=>{
        const t=mix(.031,.924,v)
        return wall(mix(a(t),c(t),s<0?u:1-u),t,d)
      }
      b.grid(m.windows,9,10,(u,v)=>window(u,v,-.003))
      windowCorners(b,m,window,.064,.125)
      const loop=outline(window,.064,.125,.001,5,9)
      const fixedPane=i===2
      b.line(m.rubber,loop,fixedPane?.0125:.009,7,72,true)
      b.line(bright,outline(window,.064,.125,fixedPane?.0125:.009,5,9),fixedPane?.002:.0027,5,72,true)
    }
    const middle=postF(0)+.034
    door(0).line(bright,seq(16,fa(0)+.013,middle).map(z=>wall(z,.025,.005)),.0051,6)
    door(1).line(bright,seq(16,middle,end(0)+.019).map(z=>wall(z,.025,.005)),.0051,6)
    door(0).line(m.seals,seq(9).map(t=>wall(postF(t)+.034,t,.002)),.0037,5)
    b.line(bright,[...seq(12,0,.958).map(t=>wall(fa(t),t,.002)),...seq(21,fa(1),ra(1)-.045).map(z=>wall(z,1,.003)),
      ...seq(6,1,.918).map(t=>wall(ra(t)-.049*smooth((t-.918)/.082),t,.003))],.0049,6,68)
    door(1).line(m.seals,seq(9).map(t=>wall(end(t)+.013*t,t,.002)),.0035)
    // Dacia 1300 vertical extractor on the rear quarter.
    if(m.cn4)quarterVent(b,m,wall,end)
    else if(!m.estate){
      const vent=(u,t,d)=>{
        const h=.115+t*.741
        return wall(end(h)+.102+u*.039-.016*h,h,.003+d)
      }
      inset(b,m.rubber,vent,.119,.065,3)
      b.line(m.trim,outline(vent,.119,.065,.003),.003,5,30,true)
      for(let i=1;i<15;i++) {
        const split=i===5||i===10
        b.rod(split?m.trim:m.grille,vent(.05,i/15,.004),vent(.95,i/15,.004),split?.0037:.002)
      }
    }
    // Narrow bright infill at the fixed rear quarter light.
    door(1).grid(m.surround||m.trim,3,6,(u,v)=>wall(end(.032+.233*v)-.006-u*(.054-.052*v),.032+.233*v,.002))
    door(1).line(bright,[wall(1.012,.03,.004),wall(1.008,.26,.004)],.0035)
  }
  for(const f of m.estate?[-1]:[-1,1]) {
    const patch=(u,t,d)=>windscreen(f,u*f,t,d)
    const edge=f===1?rearEdge:()=>screenEdge
    for(const [a,c] of [[-1,0],[0,1]]) b.grid(m.ivory,seq(5,a,c),14,(q,t)=>patch(a?mix(-1,-edge(t),q+1):mix(edge(t),1,q),t,0))
    const base=f===1?.038:.057,top=f===1?.897:.942
    for(const [a,c] of [[0,base+.002],[top-.003,1]]) b.grid(m.ivory,seq(32,-1,1),seq(4,a,c),(u,t)=>patch(u*edge(t),t,0))
    const glass=(u,v,d)=>{
      const t=mix(base,top,v)
      return patch((u*2-1)*edge(t),t,d)
    }
    b.grid(m.windows,32,14,(u,v)=>glass(u,v,-.002))
    if(f<0&&m.lettering)b.grid(m.lettering,20,3,(u,v)=>glass(.216+u*.568,.809+v*.143,.0025))
    const r=f===1?.044:.043,ry=f===1?.113:.111
    windowCorners(b,m,glass,r,ry)
    const seal=outline(glass,r,ry,.001,5,17)
    b.line(m.rubber,seal,f===1?.013:.0118,8,105,true)
    b.line(bright,outline(glass,r,ry,f===1?.013:.0118,5,17),f===1?.0032:.0036,6,105,true)
  }
}

function interior(b,m){
  // Seen from outside and through the small inside mirror. The player's own
  // cars get a furnished cabin (cabins/outside.js). Rivals, always some way
  // off, keep plain shapes.
  footwell(b,m)
  // Under a 4×4 the shafts turn between two halves.
  for(const [z,w,h,l,r] of [[.056,1.334,.063,1.6,.017],[.93,.887,.062,.172,.012]]){
    if(m.lup)for(const s of [-1,1])b.box(m.grille,[s*(w*.25+.0875),.319,z],[w*.5-.175,h,l],r)
    else b.box(m.grille,[0,.319,z],[w,h,l],r)
  }
  if(m.estate)loadSpace(b,m,estate)
  else if(b.compact){
    b.box(m.rubber,[0,.893,1.105],[1.392,.069,.553],.03)
    b.box(m.pad,[0,.937,1.265],[1.256,.014,.47],.006)
  }else{
    // Parcel shelf, from the top of the rear seat to the window.
    b.box(m.rubber,[0,.893,1.235],[1.392,.069,.293],.03)
    b.box(m.pad,[0,.934,1.29],[1.256,.014,.4],.006)
  }
  // Keep the headliner on the same roof stations as the pressing. A
  // single flat liner would poke through a deeply creased roof panel.
  const form=formOf(m)
  const rows=seq(m.estate?63:40,fa(1),form.ra(1)).slice(1,-1)
  b.grid(m.lining,seq(24,-.82,.82),rows,(u,z)=>form.roof(z,u,-.027))
  b.rod(m.steel,[0,1.352,-.22],[0,1.246,-.194],.008)
  b.box(m.seat,[0,1.246,-.194],[.211,.064,.033],.014)
  b.box(m.chrome,[0,1.246,-.176],[.188,.044,.008])
  if(b.compact)plainCabin(b,m)
  if(m.classic)return
  // Steel safety hoop and its braces, only in the rally cars.
  for(const s of [-1,1]){
    b.line(m.steel,[[s*.666,.852,.383],[s*.575,1.255,.397],[s*.513,1.295,.398],[s*.433,1.303,.398],[0,1.303,.398]],.023,8,12)
    b.rod(m.steel,[s*.666,.355,.383],[s*.666,.852,.383],.023,8)
    if(!m.battle){
      b.rod(m.steel,[s*.547,1.266,.405],[s*.591,.851,1.103],.021,8)
      b.rod(m.steel,[s*.561,1.159,.427],[-s*.538,.783,.501],.016)
    }
  }
}

function plainCabin(b,m){
  b.box(m.seat,[0,.394,.021],[.205,.162,1.312],.024)
  b.rod(m.steel,[0,.458,-.158],[0,.695,-.082],.012,8)
  b.blob(m.rubber,[0,.702,-.082],[.032,.043,.033])
  b.box(m.seat,[0,.531,.719],[1.294,.245,.434],.045)
  b.box(m.rubber,[0,.903,-.495],[1.399,.125,.391],.058)
  b.box(m.seat,[0,.807,.871],[1.401,.261,.122],.047,[.28,0,0])
  b.box(m.seat,[-.348,.939,-.406],[.451,.165,.197],.046)
  b.rod(m.rubber,[-.35,.806,-.555],[-.35,.945,-.303],.045,12)
  for(const s of [-1,1]) {
    const x=s*.357
    b.box(m.seat,[x,.4,.062],[.434,.14,.412],.032)
    b.box(m.pad,[x,.507,.016],[.506,.125,.492],.041,[.093,0,0])
    b.box(m.seat,[x,.892,.228],[.498,.391,.122],.052,[.225,0,0])
    b.box(m.pad,[x,.937,.29],[.335,.232,.025],.01,[.225,0,0])
    b.box(m.seat,[x,1.087,.271],[.196,.077,.102],.033,[.215,0,0])
    b.box(m.pad,[x,1.088,.318],[.158,.048,.014],.008,[.215,0,0])
    for(const dir of [-1,1]) {
      b.cyl(m.trim,[x+dir*.061,1.079,.262],.006,.079)
      b.box(m.seat,[x+.182*dir,.945,.186],[.12,.33,.15],.055,[.21,0,0])
    }
    if(!m.classic)for (const t of [-1,1]) b.box(m.red,[x+t*.111,.998,.345],[.05,.319,.016],0,[-.55,0,0])
  }
}

export function buildBody(b,m,lid=b,boot=b) {
  const form=formOf(m)
  b.doors?.fit(form)
  shell(b,m,lid,boot,form)
  glassAndRoof(b,m,form)
  interior(b,m)
  return form
}

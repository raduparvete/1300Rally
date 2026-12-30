import {field,archRadius,archPoint,hubs,sideAt,mix} from './shape.js'
import {lay} from './cut.js'
import {lines} from './lines.js'
import {panelSteps} from './panels.js'
import {whole} from '../../steps.js'
import {glazing} from './glass.js'
import {loganFace} from './face.js'
import {loganTail} from './tail.js'
import {loganTrim} from './trim.js'
import {cupTrim} from './cup.js'
import {both,floorOf,loft,flankUV,topUV,endUV} from './fit.js'
import {seq} from '../dacia1300/extSurface.js'

// Puts the Logan's shell together out of its cut panels.
const rad=Math.PI/180
const back=list=>[...list].reverse()

function* shell({body,skin,trunk},m){
  const p=yield* panelSteps(),side=s=>m.side[(s+1)/2]
  both(body,side,p.wing,flankUV)
  yield
  for(const s of [-1,1]){
    lay(body.doors.get(s,0),side(s),p.frontDoor,flankUV,s)
    lay(body.doors.get(s,1),side(s),p.rearDoor,flankUV,s)
    yield
  }
  lay(body,side(-1),p.quarter,flankUV,-1)
  lay(body,side(1),p.quarterFlap,flankUV,1)
  lay(body,side(1),p.flap,flankUV,1)
  yield
  both(skin,m.deck,p.bonnet,topUV)
  both(body,m.deck,p.roof,topUV)
  both(trunk,m.deck,p.lidTop,topUV)
  both(trunk,m.back||m.ends,p.lidBack,endUV)
}

// What shows at the bottom of the shut lines.
function floors({body},m){
  const l=lines()
  for(const line of [l.doorFront,l.doorTop,l.rearDoorTop,l.centre,l.rearDoorBack,l.footFront,l.footRear,l.wingTop,l.bonnetSide,l.bonnetBack,
    l.lidFront,l.lidSide,l.lidFoot,l.lampTopRear,l.lampOuter,l.lampTop,l.grilleTop,l.lampSide,l.screenTop,l.ditch,l.backTop,l.backSide])
    both(body,m.grille,floorOf(line))
  lay(body,m.grille,floorOf(l.flap,field,true),null,1)
}

// Black liners inside the wings, open downwards. The inner walls stand where
// they were measured, further out behind to clear the beam and its springs.
const inner={front:.446,rear:.523}
function wells({body},m){
  const l=lines()
  for(const end of [-1,1]){
    // Stop level with the lower edge of the bumper on one side, the sill on the other.
    const arc=(end<0?seq(46,-13,190):seq(46,-1.5,193)).map(a=>a*rad),hub=end<0?hubs.front:hubs.rear
    const lip=arc.map(a=>{const [z,y]=archPoint(end,a,.012);return sideAt(z,y)-.007})
    const ring=(d,x)=>arc.map((a,i)=>{const [z,y]=archPoint(end,a,d);return [typeof x==='function'?x(i):x,y,z]})
    const wide=end<0?inner.front:inner.rear
    const liner=loft([ring(.01,i=>lip[i]),ring(.03,i=>lip[i]-.02),...[.68,.6].map(x=>ring(.04,x)),ring(.04,wide)])
    const wall=loft([ring(.04,wide),...[.75,.5,.25,.02].map(k=>arc.map(a=>[wide,hubs.height+(archRadius(end,a)+.04)*k*Math.sin(a),hub+(archRadius(end,a)+.04)*k*Math.cos(a)]))])
    both(body,m.grille,liner)
    both(body,m.grille,wall)
  }
  // Underside of the sills, running in to the floor pan.
  const foot=l.sillFoot
  both(body,m.grille,loft([0,.5,1].map(t=>foot.map(([x,y,z])=>[mix(x-.004,.66,t),mix(y+.004,.25,t),z]))))
}

export const loganBody=whole(loganSteps)
export function* loganSteps(batches,m,shape,entry){
  yield* shell(batches,m)
  floors(batches,m);yield
  wells(batches,m);yield
  glazing(batches,m,shape,entry);yield
  loganFace(batches,m,entry);yield
  loganTail(batches,m);yield
  loganTrim(batches,m);yield
  if(entry?.cup&&!entry.battle&&!batches.body.compact)cupTrim(batches,m,shape)
  batches.body.doors?.fit(shape)
}

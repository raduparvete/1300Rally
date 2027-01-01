// Body-space crush fields in metres. A strike is immutable, including
// through service and rewind. Its load and station determine the plastic
// set without consulting the car's current orientation or the camera.
const sat=x=>Math.max(0,Math.min(1,x))
const smooth=t=>t<=0?0:t>=1?1:t*t*(3-2*t)
const outside=(x,lo,hi)=>Math.max(0,lo-x,x-hi)

export function panelFrame(p,estate,battle){
  const [,seatY,seatZ]=p?.crown||p?.driver||[0,0,0]
  const front=p?.front[1]??-.281,rear=p?.back[1]??(estate?1.716:1.042)
  const rail=p?.roofEdge(front)??1.319
  const hoop=p?.pickup?.312:p?.sport?.54:p?.eleven?.44:.398
  const brace=battle&&!p?.pickup?(p?.eleven?.979:p?.sport?.932:estate?1.499:1.04):null
  const [width,cowl]=p?.bonnet||[.634,-1.003]
  const nose=p?.nose??-1.988
  const bonnet={nose,cowl,width,base:p?.ims?1.089:p?.pickup?.774:.711,empty:!!p?.eleven}
  const engine=p?.eleven?{nose:p.tail,cowl:p.boot[1],width:p.boot[0],base:.756}:null
  return {front,rear,rail,hoop,brace,seatY,seatZ,battle,bonnet,engine,truck:!!p?.pickup}
}

function collapse(f,k){
  const down=sat(-k.ny)
  const top=smooth((k.y-f.rail+.261)/.19)
  const over=outside(k.z,f.front,f.rear)
  const roof=top*(1-smooth(over/.36))
  const yieldRatio=sat((k.depth-.008)/.162)
  const energy=roof*(.24*yieldRatio+.76*smooth(yieldRatio))*(.255+.745*down)
  if(energy<=0)return
  // The roof bows between the rails. Spread the load in both directions
  // from the actual corner of the rollover. An oblique crease stretches
  // across the skin away from the contact, ending at the nearest bow.
  const x0=Math.sign(k.x)*Math.min(.594,Math.abs(k.x))
  const z0=Math.max(f.front,Math.min(f.rear,k.z))
  const rx=1/(.81+.729*k.width),rz=1/(.52+.71*k.width)
  const angle=.18*Math.sign(k.x)+.21*k.nz
  const max=f.battle?.205:.234
  const head=f.seatZ+.056,base=f.rail-.422
  // Stop at the back wall of the cab, before the separate bed hoop.
  const fade=f.truck?.125:.47
  return {
    roof,base,rise:.428,min:f.front-.48,max:f.rear+fade,sign:-1,
    stroke(x,z,prior){
      const gap=z<f.front?(f.front-z)/.48:(z-f.rear)/fade
      const spread=1-(rx*(x-x0))**2-(rz*(z-z0))**2
      const rail=1-smooth(gap)
      const ridge=(z-z0+.13+(x-x0)*angle)*15
      const force=energy*rail*(.092+.908*smooth(spread))*(1-.18/(1+ridge*ridge))
      // The safety hoop and the spaces occupied by the two helmets
      // constrain travel. The windscreen header and the rear of the roof
      // can fold much further than the small span directly over a seat.
      const shoulder=(1-smooth((Math.abs(x)-.474)/.144))*(.79+.21*smooth((Math.abs(x)-.045)/.173))
      const helmet=shoulder*(1-smooth((Math.abs(z-head)-.14)/.153))
      const bow=1-smooth((Math.abs(z-f.hoop)-.046)/.108)
      const brace=f.brace?
        (1-smooth((Math.abs(z-f.brace)-.033)/.145))*smooth((Math.abs(x)-.37)/.15):0
      const capacity=max*(1-.97*Math.max(helmet,bow,.9*brace))
      return force*Math.max(0,capacity-Math.max(0,prior))
    }
  }
}

function buckle(panel,k){
  const {nose,cowl,width,base}=panel,span=cowl-nose
  const sign=Math.sign(span)
  const end=1-smooth(((k.z-nose)*sign-.064)/.53)
  const axial=sat(sign*k.nz)
  const force=end*smooth((k.depth-.03)/.211)*smooth((k.y-.125)/.243)*axial
  // The air cleaner and the top of the engine arrest a downward blow.
  // The 1100's lighter front luggage lid has much more room to dish in.
  const support=k.ny<0?(x,y,z)=>{
    const lip=smooth((Math.abs(x)-width+.16)/.205)
    const noseGap=1-smooth((z-nose)/span*5)
    const lower=1-smooth((y-base+.203)/.207)
    return (panel.empty?.117:.026)+.091*lip+.092*noseGap+.367*lower
  }:null
  if(force<=0)return support?{support}:undefined
  // Shortening the two ends of the pressing tents the unsupported middle
  // upwards. The asymmetric ridge follows the loaded side, fading to zero
  // at the hinge, at the scuttle and on the two fixed front wings.
  const skew=.17*k.nx-.146*k.x
  const lift=Math.min(.183,Math.abs(span)*.19)
  return {
    support,base:base-.095,rise:.111,min:Math.min(nose,cowl),max:Math.max(nose,cowl),sign:1,
    stroke(x,z,prior){
      const t=(z-nose)/span
      const apex=.46+x*skew
      const u=(t-apex)/(t<apex?apex:1-apex)
      const crease=sat(1.057-Math.sqrt(u*u+.0033))*smooth(9*t)*smooth(9*(1-t))
      const edge=smooth((width-Math.abs(x))/.175)
      const load=.34+.66*smooth(1-((x-.73*k.x)/.79)**2)
      return force*load*edge*Math.max(0,lift*crease-Math.max(0,prior))
    }
  }
}

export function foldAt(frame,k){
  if(!frame||k.breakaway)return
  const roof=collapse(frame,k)
  if(roof)return roof
  if(k.z<frame.bonnet.cowl+.178)return buckle(frame.bonnet,k)
  if(frame.engine&&k.z>frame.engine.cowl-.178)return buckle(frame.engine,k)
}

// The roof contact spheres follow the same set as the metal. After a
// hard rollover the crown and the safety hoop can stand higher than all
// four crushed corners. Keep those supports above ground as well.
export function crushedHull(form,profile,spec,strikes){
  const frame=panelFrame(profile,spec.estate,spec.battle)
  const dents=[]
  for(const k of strikes){
    if(k.y<frame.rail-.261||k.breakaway)continue
    const fold=collapse(frame,k)
    if(fold)dents.push(fold)
  }
  if(!dents.length)return form
  function drop(x,z){
    let set=0
    for(const fold of dents)set+=fold.stroke(x,z,set)
    return set
  }
  let deepest=0
  const out=form.map(point=>{
    const [x,y,z,r]=point
    if(y<frame.rail-.135)return point
    const depth=drop(x,z)
    deepest=Math.max(deepest,depth)
    return [x,y-depth,z,r]
  })
  if(deepest>.012){
    const head=frame.seatZ+.056,r=.124
    const hoop=profile?.roof(frame.hoop,0)[1]??(spec.estate?1.44:1.431)
    const shoulder=profile?.roof(head,.53)[1]??1.393
    out.push([0,hoop-r-.01-drop(0,frame.hoop),frame.hoop,r])
    for(const x of [-.32,.32])out.push([x,shoulder-r-.01-drop(x,head),head,r])
  }
  return out
}

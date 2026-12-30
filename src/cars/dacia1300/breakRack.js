import {Group,Quaternion} from 'three'
import {luggageFinish} from './cargoSurfaces.js'
import {familyLuggage} from '../wild/lup/luggage.js'
import {rackCentre,carrierPose} from '../../carrier.js'
import {material,seq,pi,tau,texture,batch} from './extSurface.js'

// Bolt-on service trim. The feet sit on the gutters, the two transverse
// rails clear the crowned centre panel. No cosmetic choice changes the
// competition ballast, drivetrain or timing class.
function carrier(b,m,frame,rescue,pads){
  const rail=rescue?m.trim:m.chrome
  const sideRail=(a,y)=>[a*.558,y]
  for(const z of [.19,1.281]){
    for(const s of [-1,1]){
      const foot=frame.roof(z,s),leg=[.579*s,1.487,z]
      pads.box(m.rubber,[s*.622,foot[1]+.006,z],[.032,.023,.097],.006)
      b.rod(rail,[.622*s,foot[1],z],leg,.012,9)
      b.rod(m.trim,[.618*s,foot[1],z],[.504*s,1.481,z],.007,7)
      pads.cyl(m.steel,[.625*s,foot[1]+.014,z],.011,.033,'x',9)
      pads.cyl(m.trim,[.645*s,foot[1]+.014,z],.007,.008,'x',6)
      b.cyl(m.rubber,[.594*s,1.481,z],.016,.031,'x',12)
    }
    b.cyl(rail,[0,1.481,z],.0145,1.185,'x',12)
  }
  for(const h of [1.507,1.605]){
    const edge=[]
    for(let i=0;i<4;i++){
      const side=i===0||i===3?1:-1,end=i<2?1:-1
      for(const a of seq(5,pi*.5*i,pi*.5*(i+1)))
        edge.push([side*.493+.065*Math.cos(a),h,.728+end*.659+.065*Math.sin(a)])
    }
    edge.push(edge[0])
    for(let j=1;j<edge.length;j++)b.rod(rail,edge[j-1],edge[j],.009,8)
  }
  for(const s of [-1,1]){
    for(const z of [.107,.44,.735,1.03,1.358])
      b.rod(rail,[...sideRail(s,1.506),z],[...sideRail(s,1.608),z],.0065,7)
    for(const x of [-.429,0,.429])b.cyl(rail,[x,1.556,.728+s*.724],.0065,.104,'y',8)
  }
  // Varnished ash runners on the mountain-tour car, pressed channel
  // strips on the rescue equipment carrier.
  const runner=rescue?m.trim:material('Ash slats',0xb8824b,.398,.037,{
    map:texture(64,512,(c,w,h)=>{
      c.fillStyle='#efe2c8';c.fillRect(0,0,w,h)
      for(let i=0;i<196;i++){
        c.strokeStyle=i%3?'#76553120':'#fff4d81a';c.lineWidth=.2+i%4*.3
        const x=i*.719%w
        c.beginPath();c.moveTo(x,0);c.bezierCurveTo(x-3,i,x+6,i*2,x,h);c.stroke()
      }
    })
  })
  for(let i=-5;i<=5;i++){
    const x=i*.096
    b.box(runner,[x,1.504,.729],[rescue?.039:.067,.015,1.419],.004)
    for(const z of [.19,1.281])b.cyl(m.steel,[x,1.513,z],.004,.003,'y',6)
  }
}

function strap(b,m,x,z,r,width,height,mat){
  const start=1.508
  const path=[[x-r,start],[x-r*.997,start+height*.48],[x-r*.916,start+height*.86],[x-r*.694,start+height],
    [x+r*.694,start+height],[x+r*.916,start+height*.86],[x+r*.997,start+height*.48],[x+r,start]]
  b.grid(mat,path,1,([xx,yy],u)=>[xx,yy,z+(u-.5)*width])
  b.box(m.steel,[x+r*.476,start+height+.003,z],[.053,.009,width+.011],.003)
  b.box(m.trim,[x+r*.476,start+height+.011,z],[.015,.009,width+.014],.002)
}

// Canvas has a soft cross-section, valleys under the tiedowns and
// irregular stitching. The coil end shows the spiral of the rolled mat.
function kitRoll(b,m,x,z,colour){
  const mat=material('Proofed canvas',colour,.82,.014),r=.088,l=.506
  const surface=(a,t,d=0)=>{
    const press=.008*Math.exp(-(((Math.abs(t)-.58)/.065)**2))
    const fold=.0014*Math.cos(21*a-t*6)+.0023*Math.sin(13*a+t*7)
    return [x+(r+fold-press+d)*Math.cos(a),
      1.588+(.079+fold-press+d)*Math.sin(a),z+l*t]
  }
  b.grid(mat,seq(34,0,tau),seq(56,-1,1),surface)
  b.line(m.seals,seq(25,-1,1).map(t=>surface(.88,t,.003)),.0023,5,32)
  for(const s of [-1,1]){
    b.cyl(mat,[x,1.588,z+s*(l-.007)],.08,.016,'z',24)
    const end=seq(43,0,tau*2.7).map(a=>[x+(.018+a*.0035)*Math.cos(a),
      1.588+(.018+a*.0035)*Math.sin(a),z+s*(l+.001)])
    b.line(m.rubber,end,.0016,5,46)
    strap(b,m,x,z+s*.58*l,.094,.033,.161,m.rubber)
  }
}

function rescueEquipment(b,m){
  const red=material('Rescue red enamel',0xbc1b0e,.447,.116)
  const orange=material('Rescue orange',0xf48627,.627,.023)
  // Two nested rigid ski tips, strapped flat beside the canvas roll.
  for(const x of [-.495,-.376]){
    const ski=(u,t,d=0)=>{
      const up=Math.max(0,(-.824-t)/.176)
      return [x+u*(.044+.009*t*t-.015*up**4),1.516+.102*up*up+.019*(1-t*t)-.003*u*u+d,.715+.896*t]
    }
    const length=seq(39,-1,1)
    b.grid(orange,seq(6,-1,1),length,(u,t)=>ski(u,t,.009))
    b.grid(m.steel,seq(6,-1,1),length,(u,t)=>ski(u,t))
    for(const s of [-1,1])b.grid(m.trim,1,length,(u,t)=>ski(s,t,.009*u))
    for(const z of [.673,.914]){
      b.box(m.steel,[x,1.564,z],[.076,.046,.09],.008)
      b.box(m.trim,[x,1.589,z],[.061,.012,.055],.006)
    }
  }
  for(const z of [.268,1.213])strap(b,m,-.434,z,.129,.033,.05,m.rubber)
  kitRoll(b,m,-.156,.737,0xb02c17)
  const x=.243,z=.708
  b.box(red,[x,1.583,z],[.452,.144,.907],.029)
  b.box(m.rubber,[x,1.611,z],[.458,.012,.91],.006)
  b.box(orange,[x,1.641,z],[.455,.049,.908],.016)
  for(let i=-2;i<=2;i++)b.box(orange,[x+i*.073,1.667,z],[.026,.008,.728],.004)
  for(const k of [-1,1]){
    strap(b,m,x,z+k*.287,.236,.038,.168,m.rubber)
    b.box(m.trim,[x+k*.147,1.602,z+.455],[.049,.057,.013],.006)
  }
  b.box(m.steel,[x,1.576,z+.463],[.163,.031,.03],.009)
}

function pack(body,m,rescue){
  if(rescue)rescueEquipment(body,m)
  else{
    kitRoll(body,m,-.429,.726,0x897456)
    kitRoll(body,m,.429,.726,0x4e5e41)
    const bag=luggageFinish('Waxed holdall',0xb39156,'canvas')
    body.box(bag,[0,1.602,.744],[.545,.19,.765],.078)
    body.box(m.seals,[0,1.635,.744],[.553,.012,.767],.006)
    for(const k of [-1,1])strap(body,m,0,.744+k*.248,.283,.042,.192,m.steel)
  }
}

// Separate the rubber feet from the removable basket. Render a released
// rack in world space while keeping it in the car's resource lifecycle.
export function luggageCarrier(pads,m,frame,root,entry){
  const basket=batch('Gutter rack'),load=batch('Strapped equipment')
  const rescue=m.rack==='salvamont'
  carrier(basket,m,frame,rescue,pads)
  if(entry.wild==='lup')familyLuggage(load,m,entry,{strap,kitRoll})
  else if(!entry.kegs)pack(load,m,rescue)
  const pivot=new Group(),secured=new Group(),gear=load.finish(),rails=basket.finish()
  const [x,y,z]=rackCentre
  pivot.name='Break roof carrier'
  rails.position.set(-x,-y,-z)
  gear.position.copy(rails.position)
  secured.add(gear)
  pivot.add(rails,secured)
  const inverse=new Quaternion()
  function update(shell,c){
    carrierPose(c,pivot,secured)
    if(c?.body){
      if(pivot.parent!==root)root.add(pivot)
      const b=c.body
      inverse.copy(root.quaternion).invert()
      pivot.position.copy(b.x).sub(root.position).applyQuaternion(inverse)
      pivot.quaternion.copy(inverse).multiply(b.q)
    }else if(pivot.parent!==shell)shell.add(pivot)
  }
  return {update,gear}
}

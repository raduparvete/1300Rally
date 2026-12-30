import {BufferAttribute,LatheGeometry,Vector2} from 'three'
import {deckSeam,panelY,windscreen} from '../dacia1300/extBody.js'
import {mix,seq,tau,smooth} from '../dacia1300/extSurface.js'
import {pressParts} from '../dacia1300/deformation.js'
import {spareCentre} from './wheels.js'
import {loganBoot} from '../logan/boot.js'
import {noseLoad} from '../wild/coasta/road.js'

const sides=[-1,1]

// A wheel laid flat in a stripped competition car. The tyre shoulder,
// ventilated steel dish and folded bead have separate highlights even
// from the shallow angle of the chase camera.
export function spare(b,m,x,y,z,r,compact,entry){
  const at=(u,h,d)=>[x+r*u,y+h,z+r*d]
  function turn(mat,path,n=compact?20:40){
    b.add(mat,new LatheGeometry(path.map(([a,h])=>new Vector2(a*r,h)),n),[x,y,z])
  }
  turn(m.rubber,[[.565,.014],[.836,.009],[.949,.024],[.992,.046],[1,.064],
    [1,.119],[.99,.136],[.942,.157],[.849,.169],[.677,.17],[.579,.156],[.565,.137]])
  turn(m.slats,[[.845,.169],[.84,.172],[.821,.172],[.815,.169]])
  if(entry?.battle){
    spareCentre(b,m,entry,compact,x,y,z,r)
    if(!compact)for(let i=0;i<48;i++){
      const a=i*tau/48
      for(const row of sides)b.box(m.rubber,at(.991*Math.sin(a),.09+row*.026,.991*Math.cos(a)),
        [.079*r,.05,.016],0,[0,a,.23*row,'YXZ'])
    }
  }else{
    turn(m.trim,[[.579,.119],[.605,.144],[.621,.159],[.615,.167],[.577,.166],
      [.551,.151],[.523,.119],[.476,.118],[.318,.153],[.247,.157],[.173,.137],[0,.137]])
    turn(m.steel,[[.587,.166],[.567,.165],[.547,.151]])
    b.cyl(m.grille,at(0,.14,0),.033,.008,'y',18)
    for(let i=0;i<10;i++){
      const a=tau*i/10
      b.blob(m.grille,at(.426*Math.sin(a),.13,.426*Math.cos(a)),[.031,.006,.014],[.22,a,0,'YXZ'],10)
    }
    for(const a of seq(5,0,tau).slice(1))b.cyl(m.steel,at(.236*Math.sin(a),.156,.236*Math.cos(a)),.011,.013,'y',6)
  }
  // Three tensioned lengths of racing webbing meet in a ratchet.
  for(const a of [-.24,2.01,3.966]){
    const u=Math.sin(a),d=Math.cos(a)
    const belt=[[0,.18],[.78,.177],[.919,.17],[.986,.148],[1.025,.105],[1.068,.011]]
    const strap=(v,[span,h])=>at(u*span+.154*(v-.5)*d,h,d*span-.154*(v-.5)*u)
    b.grid(m.red,1,belt,strap)
    if(!compact)for(const edge of [.08,.92])b.line(m.rubber,belt.map(row=>strap(edge,row)),.0012,4,10)
    b.box(m.trim,at(u*1.05,.014,d*1.05),[.064,.021,.036],.004,[0,a,0])
  }
  b.box(m.steel,at(0,.189,0),[.081,.02,.095],.004,[0,-.24,0])
  for(const s of sides)b.box(m.trim,at(s*.127,.201,s*.031),[.011,.028,.089],.002,[0,-.24,0])
  b.rod(m.trim,at(-.132,.21,.045),at(.12,.21,.108),.009,8)
}

export function serviceTools(b,m,x,y,z,front){
  // Scissor jack on a retained base, handle and a small extinguisher.
  const pt=(h,d)=>[x,y+h,z+d]
  b.box(m.slats,pt(.009,0),[.133,.021,.367],.01)
  for(const s of sides){
    const lower=pt(.024,.158*s),upper=pt(.111,0)
    b.rod(m.steel,lower,upper,.025,5)
    b.rod(m.steel,lower,pt(.022,0),.019,5)
    b.cyl(m.trim,lower,.018,.104,'x',9)
  }
  b.box(m.trim,pt(.116,0),[.112,.024,.088],.005)
  b.rod(m.trim,pt(.039,-.2),pt(.039,.201),.009,8)
  const f=(h,d)=>[-x-(front?0:.042),y+h,z+d]
  b.cyl(m.red,f(.066,0),.058,.285,'z',16)
  b.blob(m.red,f(.066,.14),[.058,.058,.042])
  b.cyl(m.steel,f(.066,.178),.025,.046,'z',9)
  b.rod(m.red,f(.086,.193),f(.142,.146),.01)
  for(const d of [-.088,.093])b.cyl(m.trim,f(.066,d),.061,.014,'z',16)
  b.box(m.trim,f(.122,0),[.054,.004,.101],.002)
}

// Work in the same unformed coordinates as the outer steel. The inner
// sill rolls inward at the lamp rail and steps round the fuel filler.
// It must stay behind the pressed registration pocket even under load.
export function luggageWell(b,gear,m,p,compact=false,entry){
  if(p?.logan)return loganBoot(b,gear,m,compact,entry,spare)
  const front=!!p?.eleven,sport=!!p?.sport,sign=front?-1:1
  const stop=front?p.nose:(p?.tail??2.172)
  const half=z=>front?.59:sport?p.boot[0]:deckSeam(z)
  const cap=(x,z)=>p?p.top(z,x):panelY(x,z)
  const base=x=>front?p.hoodEdge(x):p?p.lidEdge(x/p.ledge(p.back[0]))+.003:windscreen(1,x/.714,0)[2]
  const depth=front?.54:sport?.497:.54
  const lip=front?.686:sport?.703:.705
  const z0=base(0)-sign*.04,z1=stop-sign*.068
  const z=front?-1.298:sport?1.686:1.79
  // The 1100 carries the spare between the front wheelhouses. Press
  // flat shoulders for the jack and extinguisher either side of it.
  const rise=(x,d)=>front?.143*smooth((Math.abs(x)-.278)/.044)*
    smooth((p.frontArch[0]+.124-Math.max(z-d,d+p.axle))/.201):0
  const floor=(x,z)=>depth+rise(x,z)+.023*smooth((Math.abs(x)-.378)/.19)+.011*smooth((sign*(z-z1)+.078)/.089)
  b.grid(m.ivory,44,24,(u,t)=>{
    const x=(1-2*u)*.611*sign,z=mix(z0,z1,t)
    return [x,floor(x,z),z]
  })
  for(const s of sides){
    const inside=z=>half(z)-.016
    const zAt=t=>mix(base(s*half(z0))-sign*.028,stop-sign*.003,t)
    // Radiused wheel housings rising out of the side floor pressing.
    const tub=(t,[inset,f])=>{
      const z=zAt(t),end=smooth((t-.815)/.185),w=inside(z)
      const dome=.131*Math.exp(-(((t-(front?.363:.098))/.251)**2))
      const hem=mix(cap(w,z)-.014,lip-.012,end)
      const shoulder=rise(w-inset,z)
      return [s*(w-inset),mix(depth-.006+shoulder,hem,f)+dome*(1-shoulder/.172)*Math.sin(f*Math.PI),z]
    }
    const profile=[[.146,0],[.142,.103],[.117,.318],[.078,.445],[.042,.53],
      [.026,.657],[.019,.855],[.022,.945],[.028,.987],[.013,1],[-.021,1]]
    b.grid(m.ivory,22,profile,tub)
    if(front)b.grid(m.ivory,22,5,(t,a)=>{
      const [x,y,z]=tub(t,[-.021,1])
      return [mix(x,s*p.sideWidth(z,p.shut),a),mix(y,p.shut-.004,a),z]
    })
    if(front){
      // The clamshell wraps farther aft along each wing than at the
      // centre. Turn the scuttle down and in to meet the tub and seal.
      const fold=p.bonnet[1]-.008
      const edge=(z,v)=>{
        const y=mix(p.shut-.008,p.belt(z),v)
        return [s*(p.sideWidth(z,y)-.003),y,z]
      }
      b.grid(m.ivory,4,5,(u,v)=>edge(mix(fold,p.front[0]-.034,u),v))
      b.grid(m.ivory,5,5,(u,v)=>{
        const [x,y,z]=edge(fold,v)
        return [mix(x,s*.578,u),y,z+.005*u]
      })
    }
    const edge=seq(24).map(t=>tub(t,[.02,1]))
    b.line(m.rubber,edge,.008,6,26)
    for(const span of [.095,.231,.377])b.line(m.ivory,profile.slice(0,7).map(a=>tub(span,a)),.008)
    for(const inset of [.415,.47])b.line(m.ivory,seq(9,z0,z1).map(z=>[s*inset,floor(inset,z),z]),.009)
    // The failed hinge stays attached to the parcel shelf.
    const x=s*(half(z0)-.111),z=base(x)+sign*.038,y=cap(x,z)-.038
    b.rod(m.steel,[x,y-.116,z+sign*.012],[x,y-.034,z+sign*.041],.017,7)
    b.rod(m.trim,[x,y-.034,z+sign*.041],[x,y,z],.014,7)
    b.cyl(m.steel,[x,y,z],.015,.066,'x',12)
  }
  // A ribbed seat-back bulkhead closes the cabin. The front well on
  // the rear-engined 1100 follows its shorter and broader scuttle.
  b.grid(m.ivory,44,10,(u,t)=>{
    const x=(2*u-1)*.674*sign,z=base(x)
    const swage=.015*Math.sin(Math.PI*t)*Math.sin(21*x)**4
    return [x,mix(depth-.015,cap(x,z)-.006,t),z+sign*(swage+.033-.029*t)]
  })
  b.line(m.rubber,seq(32,-.642,.642).map(x=>{
    const z=base(x)
    return [x,cap(x,z)-.012,z+sign*.003]
  }),.008,6,34)
  const cross=(u,[drop,setback])=>{
    const x=(2*u-1)*half(stop)
    const corner=smooth((Math.abs(x)-.555)/.107)
    const y=lip-drop+.006*corner
    return [x,y,stop-sign*(setback+.041*corner)]
  }
  b.grid(m.ivory,42,[[lip-depth+.011,.113],[.092,.076],[.051,.066],[.027,.049],[.017,.043],
    [.009,.041],[.006,.032],[.007,.014],[.002,.002],[.009,.003]],cross)
  b.line(m.rubber,seq(36).map(u=>cross(u,[.004,.036])),.007,6,38)
  const catchZ=stop-sign*.053
  b.box(m.steel,[0,lip-.009,catchZ],[.102,.045,.04],.006)
  b.box(m.trim,[0,lip+.009,catchZ],[.091,.012,.038],.003)
  b.box(m.grille,[0,lip+.015,catchZ],[.051,.004,.019])
  // The wheel's cradle is bolted to a pair of angle rails. The smaller
  // tools have their own mounts on the fixed sides of the well.
  for(const s of sides){
    gear.box(m.steel,[.041+s*.108,depth+.009,z],[.025,.018,.483],.003)
    gear.rod(m.trim,[.041+s*.108,depth+.017,z-.234],[.041+s*.108,depth+.017,z+.234],.006)
  }
  const radius=front?.25:sport?.252:.267
  if(p?.wild)noseLoad(gear,m,.041,depth+.012,z)
  else spare(gear,m,.041,depth+.012,z,radius,compact,entry)
  serviceTools(b,m,-.364,depth+(front?.145:.012),z,front)
  return {z,depth,sign,radius,stop,lip}
}

// Bake the occlusion of the folded joints, tools and spare into the
// interior paint. The same colours work in shade, rain and sun.
function shadowPaint(well,m,{depth,z,light:shade}){
  for(const mesh of well.children){
    const g=mesh.geometry,points=g.attributes.position
    let c=g.attributes.color
    if(!c){
      if(mesh.material!==m.ivory&&mesh.material!==m.felt)continue
      c=new BufferAttribute(new Uint8Array(3*points.count).fill(255),3,true)
      g.setAttribute('color',c)
    }
    for(let i=0;i<points.count;i++){
      const x=points.getX(i),h=points.getY(i)-depth,d=points.getZ(i)-z
      const tyre=1-smooth((Math.hypot(x-.041,d)-.24)/.08)
      const tool=(1-smooth((Math.abs(Math.abs(x+.021)-.343)-.052)/.064))*(1-smooth((Math.abs(d)-.15)/.081))
      const edges=Math.min(.59-Math.abs(x),.303-Math.abs(d))
      const cavity=.32+.68*smooth((edges+.077)/.191)
      const light=shade?shade(points.getX(i),points.getY(i),points.getZ(i)):mix(cavity*(.13+.87*(1-tyre)*(1-tool)),.86,smooth(h/.304))
      c.setXYZ(i,light*c.getX(i),light*c.getY(i),light*c.getZ(i))
    }
  }
}

// Follow the actual pressed sill. The bottom of the cradle slopes upwards
// towards the hit, so the rising edge can clear the registration panel
// without flattening the tyre or pushing the spare through the back seat.
export function secureLoad(well,gear,m,seat,entry){
  shadowPaint(well,m,seat)
  const crease=pressParts([...well.children],1,entry)
  const {depth,z,sign,radius,stop,lip}=seat
  // The aft tray hinges on its two steel rails. In the 1100 the longer
  // centre strap foot reaches the floor before those rails do.
  const support=sign>0?.483*.5:1.04*radius
  const rim=[]
  for(const mesh of well.children){
    const p=mesh.geometry.attributes.position
    for(let i=0;i<p.count;i++){
      if(Math.abs(p.getX(i)-.041)>radius||p.getY(i)<lip-.025||sign*(stop-p.getZ(i))>.06)continue
      rim.push({p,i,rest:p.getZ(i)})
    }
  }
  let history
  well.add(gear)
  return c=>{
    if(history===c?.strikes)return
    history=c?.strikes
    crease(c)
    let angle=0
    if(history?.length)for(const {p,i,rest} of rim){
      const gap=(p.getZ(i)-z)*sign-.015
      const height=p.getY(i)-depth+.018
      const travel=sign*(rest-p.getZ(i))
      if(travel<=0||gap>=radius+.055)continue
      // Height under the cradle at the sill is support sin(a) + gap tan(a).
      // Once the rubber sidewall has yielded, raise it just enough to clear.
      let lo=0,hi=1.16
      for(let j=0;j<8;j++){
        const mid=(lo+hi)*.5
        if(support*Math.sin(mid)+gap*Math.tan(mid)<height)lo=mid
        else hi=mid
      }
      const engage=smooth(Math.min(travel/.044,(radius+.055-gap)/.086))
      angle=Math.max(angle,engage*hi)
    }
    const rot=-sign*angle,a=Math.cos(rot),b=Math.sin(rot)
    gear.rotation.x=rot
    gear.position.set(0,depth*(1-a)+b*z+support*Math.abs(b),z*(1-a)-b*depth+.024*b)
  }
}

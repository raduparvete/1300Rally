import {mix,seq,smooth,tau} from '../dacia1300/extSurface.js'
import {dye} from './weave.js'

// Trim of the driver's view, carried over to the seat backs and the bench.
// Pleats are pressed into the surface. The shade in the seam is stored
// with the vertices, so it stays put when a car is dented.
export function hides(family,raid){
  const panel=(color,rough,seams,plain=0)=>{
    const pleat=(u,v)=>{
      const a=Math.abs(2*u-1),b=Math.abs(2*v-1)
      const inside=a<plain?1:0
      const seam=(.5-.5*Math.cos((2*u-1)*seams*tau/2+Math.PI))**6
      return (1-.42*seam*inside)*(1-.25*a**14)*(1-.25*b**12)
    }
    return dye(color,rough,.02,pleat)
  }
  if(raid)return {panel:panel(0x302f2e,.7,0),side:dye(0x232221,.62,.03),pipe:dye(0x9e2015,.6),seams:0,plain:0}
  if(family==='eleven')return {panel:panel(0x3b3a3a,.46,10,.8),side:dye(0x2b2a2b,.5,.03),pipe:dye(0x19191a,.55),seams:10,plain:.8}
  if(family==='sport')return {panel:panel(0x7d8493,.82,18,.52),side:dye(0x3a3e48,.72,.02),pipe:dye(0x24262c,.6),seams:18,plain:.52}
  if(family==='pickup')return {panel:panel(0x6c6e72,.84,0),side:dye(0x2b2d31,.7,.02),pipe:dye(0x1c1d20,.6),stripe:dye(0x17181b,.8),seams:0,plain:0}
  // Black cloth with pale stitches, grey from a step away.
  if(family==='cn4')return {panel:panel(0x55575b,.86,0),side:dye(0x2c2e31,.8,.02),pipe:dye(0x1b1c1e,.6),seams:0,plain:0}
  return {panel:panel(0x9b9b9f,.42,18,.56),side:dye(0x85858a,.47,.03),pipe:dye(0x55555a,.5),seams:18,plain:.56}
}

// A stuffed pad: two sheets meeting along a rounded rim. The front sheet
// carries the pleats. place() bends the flat pad into the car.
const dense=[-1,-.997,-.988,-.97,-.94,-.89]
const across=n=>[...dense,...seq(n,-.82,.82),...dense.map(v=>-v).reverse()]
// Five samples to a pleat, none wasted on the smooth part of the cover.
const pleated=(seams,plain)=>[...dense,...seq(2,-.82,-plain-.04),...seq(Math.round(seams*plain*5),-plain,plain),
  ...seq(2,plain+.04,.82),...dense.map(v=>-v).reverse()]
export function pad(b,{w,d,t,back=t,mat,rim=mat,place,seams=0,plain=.5,deep=.0045,bolster=0,n=6,cols=14,rows=9}){
  const round=(u,v)=>((1-Math.abs(u)**n)*(1-Math.abs(v)**n))**(1/n)
  const press=(u,v)=>{
    const a=Math.abs(u)
    const inside=smooth((plain-a)/.03)*smooth((.93-Math.abs(v))/.08)
    const seam=(.5-.5*Math.cos(u*seams*tau/2+Math.PI))**5
    return (seams?-deep*seam*inside-.004*smooth(1-Math.abs(a-plain-.02)/.022)*smooth((.93-Math.abs(v))/.08):0)+
      bolster*smooth((a-.55)/.3)*smooth((1.02-a)/.12)
  }
  const front=(u,v)=>place([w*u,t*round(u,v)+press(u,v),d*v])
  b.grid(mat,seams?pleated(seams,plain):across(cols),across(rows),front,(u,v)=>[.5+.5*u,.5+.5*v])
  b.grid(rim,across(4).reverse(),across(4),(u,v)=>place([w*u,-back*round(u,v),d*v]))
  return {front,edge:(k=.985,lift=.002)=>{
    // Piping sewn around the rim.
    const ring=[]
    for(let i=0;i<56;i++){
      const a=tau*i/56,q=(Math.abs(Math.cos(a))**9+Math.abs(Math.sin(a))**9)**(-1/9)
      ring.push(place([w*k*q*Math.cos(a),lift,d*k*q*Math.sin(a)]))
    }
    return ring
  }}
}

// Turn a flat pad upright. Local Y becomes the side facing the occupant.
const upright=(x,y,z,lean,bow=0)=>([a,h,v])=>{
  const c=Math.cos(lean),s=Math.sin(lean),q=h-bow*(a/.24)**2
  return [x+a,y+v*c+q*s,z+v*s-q*c]
}
const flat=(x,y,z,tilt)=>([a,h,v])=>{
  const c=Math.cos(tilt),s=Math.sin(tilt)
  return [x+a,y+h*c-v*s,z+v*c+h*s]
}

const black=dye(0x141416,.68,.03),steel=dye(0x4a4d50,.42,.55),chrome=dye(0xd9d8d2,.2,.85)
const plastic=dye(0x1a1a1b,.4,.05),belt=dye(0x9e1c14,.72),buckle=dye(0xa5a49c,.3,.8),amber=dye(0x7c5a36,.8)

export function frontSeat(b,k,x,[y,z],{floor,headrest,rally,width=1}){
  // Height of the cushion follows the crew's legs (doors/occupants.js).
  const low=.065,w=.255*width,c=y-low
  // Cushion on a skirted frame, sprung on two runners.
  const seat=pad(b,{w,d:.252,t:.05,back:.07,mat:k.panel,rim:k.side,seams:k.seams,plain:k.plain,
    bolster:rally?.018:.004,place:flat(x,.592+c,.004+z,.093),rows:6})
  b.line(k.pipe,seat.edge(),.0034,5,72,true)
  pad(b,{w:w*.95,d:.236,t:.05,back:.05,mat:k.side,place:flat(x,.518+c,.004+z,.06),cols:6,rows:6})
  b.box(black,[x,.462+c,.01+z],[w*1.72,.05,.41],.01)
  for(const s of [-1,1]){
    const rail=x+s*w*.76
    b.box(steel,[rail,floor+.018,.012+z],[.034,.018,.5],.004)
    b.box(chrome,[rail,floor+.03,.012+z],[.02,.01,.47],.003)
    for(const d of [-.17,.18])b.rod(steel,[rail,floor+.03,d+z],[rail-s*.014,.45+c,d*.9+z],.0115,7)
    // Recliner bracket with its knurled knob.
    b.box(steel,[x+s*w*.985,.6+y,.215+z],[.008,.12,.05],.003,[.2,0,0])
    b.cyl(plastic,[x+s*(w+.012),.606+y,.212+z],.029,.022,'x',18)
    b.cyl(chrome,[x+s*(w+.024),.606+y,.212+z],.017,.004,'x',16)
  }
  b.rod(chrome,[x-.09,floor+.045,-.235+z],[x+.09,floor+.045,-.235+z],.006,7)
  // Backrest. Its front face stays where the crew leans on it.
  const h=(rally?.262:.238)+low*.5,mid=(rally?.835:.812)+y-low*.5,lean=.225
  const place=upright(x,mid,.206+z+.229*(mid-y-.812),lean,.012)
  const back=pad(b,{w:w*.965,d:h,t:.05,back:.052,mat:k.panel,rim:k.side,seams:k.seams,plain:k.plain,
    bolster:rally?.046:.012,place,rows:7})
  b.line(k.pipe,back.edge(),.0034,5,76,true)
  // Moulded shell, map pocket and its elastic hem.
  pad(b,{w:w*.8,d:h*.78,t:.004,back:.009,mat:black,place:p=>place([p[0],p[1]-.05,p[2]]),cols:6,rows:6})
  const hem=u=>place([w*.68*u,-.064-.005*(1-u*u),-h*.02])
  b.grid(k.side,seq(10,-1,1),6,(u,t)=>place([w*.68*u,-.058-.011*Math.sin(t*2.6)*(1-u**4),mix(-h*.66,-h*.02,t)]))
  b.line(k.pipe,seq(10,-1,1).map(hem),.0045,6,20)
  if(k.stripe)for(const s of [-1,1]){
    b.grid(k.stripe,2,seq(14,-.9,.9),(u,v)=>{const p=back.front(s*mix(.52,.7,u),v);return [p[0],p[1]+.0007,p[2]-.0016]})
    b.grid(k.stripe,2,seq(14,-.92,.92),(u,v)=>{const p=seat.front(s*mix(.52,.7,u),v);return [p[0],p[1]+.0016,p[2]]})
  }
  if(headrest){
    const top=place([0,-.004,h]),head=[top[0],top[1]+.112,top[2]+.026]
    for(const s of [-1,1])b.rod(chrome,[x+s*.062,top[1]-.02,top[2]-.004],[x+s*.062,head[1],head[2]],.0062,8)
    const rest=pad(b,{w:.128,d:.07,t:.036,back:.034,mat:k.panel,rim:k.side,place:upright(...head,.19),cols:10,rows:8})
    b.line(k.pipe,rest.edge(),.0028,5,48,true)
  }
  if(rally){
    // Four-point harness: over the shoulder, back to the floor, and the
    // two lap straps folded over the bolsters.
    for(const s of [-1,1]){
      const strap=(route,wide,mat=belt)=>b.grid(mat,1,route.map((_,i)=>i),(u,i)=>{
        const p=route[i]
        return [p[0]+(u-.5)*wide,p[1],p[2]]
      })
      const on=(v,lift)=>place([s*.1,.05+lift,v*h])
      strap([on(-.72,.006),on(-.4,.006),on(0,.006),on(.5,.006),on(.86,.002),place([s*.1,.02,h*1.02]),
        place([s*.1,-.045,h*1.02]),[x+s*.12,.86+y,.41+z],[x+s*.14,floor+.03,.62+z]],.046)
      const [bx,by,bz]=on(-.05,.012)
      b.box(buckle,[bx,by,bz],[.056,.046,.01],.003,[.225,0,0])
      const lap=[[x+s*(w+.012),.5+c,.17+z],[x+s*(w+.004),.6+c,.1+z],[x+s*w*.8,.655+c,.05+z],[x+s*.04,.657+c,.015+z]]
      b.grid(belt,lap.map((_,i)=>i),1,(i,t)=>[lap[i][0],lap[i][1]-.004*t,lap[i][2]+(t-.5)*.046])
    }
    b.cyl(buckle,[x,.662+c,.012+z],.03,.018,'y',18)
    b.cyl(belt,[x,.673+c,.012+z],.019,.006,'y',14)
  }
}

// Rear bench. The back leans against the parcel shelf.
export function bench(b,k,{half,front,foot,top,shelf,seat,deep=.44}){
  const lean=Math.atan2(shelf-foot,top-seat+.03),tall=.5*Math.hypot(shelf-foot,top-seat+.03)
  const cushion=pad(b,{w:half,d:deep*.5,t:.055,back:.05,mat:k.panel,rim:k.side,seams:k.seams*2.2,plain:.8,
    cols:20,rows:4,place:p=>{
      const q=flat(0,seat-.05,front+deep*.5,.075)(p)
      return [q[0],q[1]-.012*Math.exp(-((p[0]/.05)**2)),q[2]]
    }})
  b.line(k.pipe,cushion.edge(.992),.0034,5,90,true)
  b.box(black,[0,seat-.13,front+.06],[half*1.94,.12,.05],.012)
  const place=upright(0,mix(seat-.03,top,.5),mix(foot,shelf,.5)+.03,lean)
  const back=pad(b,{w:half*.985,d:tall,t:.06,back:.05,mat:k.panel,rim:k.side,seams:k.seams*2.2,plain:.8,
    cols:20,rows:4,place:p=>place([p[0],p[1]-.012*Math.exp(-((p[0]/.05)**2)),p[2]])})
  b.line(k.pipe,back.edge(.992),.0034,5,90,true)
}

export function tunnel(b,k,{y,z,floor,rear,raid,four,late}){
  // Carpeted tunnel, lever in a folded gaiter, handbrake between the seats.
  const top=floor+.105
  b.grid(dye(0x232224,.93),[[-.105,floor-.02],[-.1,floor+.04],[-.085,top-.022],[-.055,top-.004],[0,top],
    [.055,top-.004],[.085,top-.022],[.1,floor+.04],[.105,floor-.02]],seq(8,-.62+z,rear),([x,h],d)=>[x,h,d])
  const base=[0,top,-.165+z],knob=[0,.806+y,-.106+z]
  const at=t=>[mix(base[0],knob[0],t),mix(base[1],knob[1],t),mix(base[2],knob[2],t)]
  if(late){
    b.box(dye(0x2a2c2f,.7,.02),[0,top+.012,-.15+z],[.128,.03,.262],.008)
    for(let i=0;i<7;i++){
      const s=1-i*.052,h=top+.033+i*.0155,d=base[2]-.002*i
      b.box(plastic,[0,h,d],[.086*s,.0095,.094*s],.002)
      b.box(black,[0,h+.0075,d],[.07*s,.008,.077*s])
    }
  }else for(const [t,r] of [[.01,.062],[.05,.056],[.09,.047],[.13,.04],[.17,.031],[.21,.025]]){
    const p=at(t)
    b.cyl(plastic,p,r*.86,.017,'y',18,r)
  }
  b.rod(late?steel:chrome,at(.18),at(.96),.006,9)
  b.blob(plastic,knob,[.024,.028,.024],null,18)
  b.cyl(late?plastic:chrome,[knob[0],knob[1]+.026,knob[2]],.012,.003,'y',16)
  if(four)b.rod(plastic,[.06,top,-.1+z],[.066,top+.17,-.075+z],.008,8),b.blob(amber,[.066,top+.185,-.073+z],[.017,.02,.017],null,12)
  if(raid)return
  b.box(plastic,[0,top+.012,.15+z],[.05,.03,.15],.01)
  b.rod(steel,[0,top+.02,.19+z],[0,top+.095,-.03+z],.011,8)
  b.rod(plastic,[0,top+.066,.055+z],[0,top+.103,-.053+z],.0165,12)
  b.cyl(chrome,[0,top+.106,-.06+z],.008,.012,[1.9,0,0],10)
}

// Sun visors on their pivots, against the header rail.
export function visors(b,pane,color=0x9a917d){
  const mat=dye(color,.8)
  for(const s of [-1,1]){
    const p=pad(b,{w:1,d:1,t:1,mat,cols:8,rows:6,place:([u,h,v])=>{
      const q=pane(-1,s*(.5+.33*u),.885+.052*v,-.026)
      return [q[0],q[1]-.006*h,q[2]+.008*h+.012]
    }})
    b.line(dye(0x6f6858,.8),p.edge(.99,0),.0022,5,50,true)
    const a=pane(-1,s*.86,.95,-.03),c=pane(-1,s*.8,.93,-.03)
    b.rod(chrome,[a[0],a[1],a[2]+.012],[c[0],c[1],c[2]+.012],.004,6)
  }
}

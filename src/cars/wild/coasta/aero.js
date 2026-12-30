import {CylinderGeometry,Group,Mesh,Vector3} from 'three'
import {mix,seq,smooth,inset,outline,material} from '../../dacia1300/extSurface.js'
import {face,plate} from '../../coachworks/hardware.js'
import {wrap,skin,duct} from '../mouldings.js'

const sides=[-1,1]
const nose=[[0,-1.872],[.2,-1.868],[.4,-1.85],[.55,-1.813],[.66,-1.752],[.732,-1.672],[.769,-1.6],[.783,-1.545],[.784,-1.49]]
// One low spoiler from arch to arch in place of the chrome bumper. The radiator
// stands right behind its mouth, ahead of the nose panel.
export function coastaFront(b,fore,hood,m,p){
  const form=wrap(nose,-1),n=p.nose
  const rows=[[.452,-.085],[.451,-.05],[.446,-.022],[.435,-.005],[.418,.003],[.36,.007],[.25,.01],[.165,.015],[.145,.0155],[.136,.008],[.132,-.012]]
  const mouth={from:-.37,to:.37,low:.176,top:.374}
  const point=skin(fore,m.skirt,form,rows,[mouth])
  duct(fore,m,form,point,mouth,0,.026)
  // Hoses to the front brakes start in two round holes.
  for(const s of sides){
    const u=form.uOf(s*.53),[x,y,z]=point(u,.275,.001),[a,,c]=point(u,.275,-.05)
    fore.rod(m.grille,[a,y,c],[x,y,z],.046,26)
    fore.line(m.trim,seq(24,0,Math.PI*2).slice(0,-1).map(t=>point(form.uOf(s*.53+.046*Math.cos(t)),.275+.046*Math.sin(t),.002)),.0042,6,40,true)
    for(const [q,h] of [[.752,.41],[.756,.24]]){
      const [x,y,z]=point(form.uOf(s*q),h,.002)
      fore.cyl(m.steel,[x,y,z],.010,.005,'x',14);fore.cyl(m.slats,[x+s*.003,y,z],.0045,.005,'x',8)
    }
  }
  fore.line(m.seals,seq(50,.02,.98).map(u=>point(u,.4515,-.05)),.003,5,60)
  const [x,,z]=point(form.uOf(-.44),.4,.003)
  fore.line(m.red,[[x,.412,z],[x,.407,z-.032],[x,.384,z-.046],[x,.362,z-.028],[x,.36,z]],.0075,6,14)
  core(b,m)
  plate(b,m,-1,.52,n-.016,0,.36)
  // Two leather straps hold the lid of the front boot.
  const leather=material('Leather straps',0x4a2a18,.72),half=.0145
  for(const s of sides){
    const x=s*.352,path=[[-1.62,.004],[-1.67,.005],[-1.72,.005],[-1.76,.006],[-1.781,.009]].map(([z,d])=>[p.top(z,x)+d,z])
    const top=p.top(n,x),front=[[top+.006,n-.018],[top-.008,n-.034],[top-.03,n-.036],[top-.05,n-.022],[top-.075,n-.013],[top-.125,n-.009]]
    const all=[...path,...front]
    const strap=(mat,rows,w,out)=>hood.grid(mat,[1,-1],rows,(u,[y,z])=>[x+u*w,y+out*(z>-1.78?1:0),z-out*(z>-1.78?0:1)])
    strap(leather,all,half,0)
    // Buckle and the loop behind it.
    hood.box(m.trim,[x,top-.063,n-.022],[.041,.03,.006],.003)
    hood.box(leather,[x,top-.063,n-.026],[.024,.017,.006],.002)
    hood.box(m.steel,[x,top-.063,n-.0295],[.004,.022,.003],.001)
    hood.cyl(m.trim,[x,p.top(-1.62,x)+.0075,-1.622],.0085,.005,'y',14)
  }
}
// Flat tubes with fins between them, a tank on each side and two hoses.
function core(b,m){
  const z=-1.822,low=.186
  b.box(m.steel,[0,.279,z+.014],[.68,.2,.012],.002)
  for(let i=0;i<=10;i++)b.box(m.trim,[0,low+.0186*i,z-.004],[.68,.0052,.026],.0015)
  for(const x of seq(70,-.334,.334))b.box(m.steel,[x,.279,z+.002],[.0014,.19,.014])
  for(const s of sides)b.box(m.trim,[s*.359,.279,z],[.04,.212,.038],.01)
}

// Behind the engine: two meshed vents under the lamps, a tubular bar where the
// bumper was, and the engine in plain sight above and below.
export function coastaTail(b,aft,m,p){
  const t=p.tail
  for(const s of sides){
    const at=face(s*.415,.487,t+.0032,.275,.108,1)
    inset(b,m.grille,at,.07,.16,3,18)
    b.line(m.trim,outline((u,v)=>at(u,v),.07,.16,.0025,3,10),.0042,6,60,true)
    // Expanded metal in the openings.
    const wire=(u0,v0,u1,v1)=>b.rod(m.steel,add(at(u0,v0),.003),add(at(u1,v1),.003),.0013,4)
    for(let i=-4;i<16;i++)for(const d of [-1,1]){
      const from=i/15,rise=.4
      let a=d>0?from:from+rise,c=d>0?from+rise:from,v0=.03,v1=.97
      if(a<.02&&c<.02||a>.98&&c>.98)continue
      const cut=(u,o,v,w)=>u<.02?[.02,mix(v,w,(.02-u)/(o-u))]:u>.98?[.98,mix(v,w,(.98-u)/(o-u))]:[u,v]
      const [a1,va]=cut(a,c,v0,v1),[c1,vc]=cut(c,a,v1,v0)
      wire(a1,va,c1,vc)
    }
  }
  const tube=material('Cage paint',0xc9c9c2,.36,.08)
  const y=.41,z=t+.078
  aft.line(tube,[[-.592,y+.005,t-.09],[-.59,y+.004,t-.02],[-.565,y,z-.03],[-.515,y,z-.002],[-.3,y,z+.012],[0,y,z+.016],[.3,y,z+.012],[.515,y,z-.002],[.565,y,z-.03],[.59,y+.004,t-.02],[.592,y+.005,t-.09]],.0165,12,90)
  for(const s of sides){
    aft.rod(tube,[s*.2,y,z+.012],[s*.2,.392,t-.03],.0115,10)
    aft.box(m.steel,[s*.2,.392,t+.006],[.05,.04,.006],.002)
  }
  aft.box(m.steel,[.45,y-.026,z+.006],[.022,.046,.008],.002)
  aft.box(m.trim,[.45,y-.062,z+.012],[.094,.05,.036],.011)
  aft.box(m.reverse,[.45,y-.062,z+.031],[.082,.038,.01],.005)
  aft.line(m.red,[[-.4,y,z+.004],[-.4,y-.012,z+.046],[-.4,y-.04,z+.056],[-.4,y-.06,z+.034],[-.4,y-.05,z+.004]],.0075,6,16)
}
const add=([x,y,z],d)=>[x,y,z+d]

// Two rods hold the engine cover open. They follow it when it is lifted further
// and slide out of their sleeves, and vanish with a cover that has flown off.
const foot=[.505,.742,1.862],eye=[.505,-.158,.545]
export function coverStays(shell,m,p){
  const rods=sides.map(s=>{
    const rod=new Group()
    rod.name='Cover stay'
    const thin=new Mesh(new CylinderGeometry(.0048,.0048,1,10).translate(0,.5,0),m.trim)
    const wide=new Mesh(new CylinderGeometry(.0085,.0085,.17,12).translate(0,.085,0),m.steel)
    rod.add(thin,wide)
    rod.position.set(s*foot[0],foot[1],foot[2])
    shell.add(rod)
    return {rod,thin}
  })
  const up=new Vector3(0,1,0),way=new Vector3()
  return (angle,there)=>{
    // Where the bracket on the cover is now. The hinge lies along x.
    const [,y,z]=eye,c=Math.cos(angle),q=Math.sin(angle)
    way.set(0,p.boot[2]+y*c+z*q-foot[1],p.boot[1]+z*c-y*q-foot[2])
    const long=way.length()
    for(const {rod,thin} of rods){
      rod.visible=there
      thin.scale.y=long
      rod.quaternion.setFromUnitVectors(up,way.clone().normalize())
    }
  }
}

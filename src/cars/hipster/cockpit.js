import * as T from 'three'
import {batch,material,texture,seq,pi} from '../dacia1300/extSurface.js'
import {mount,driverEye} from '../../drivingViews.js'

export function createCockpit(){
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(60,1,.015,5)
  scene.add(new T.HemisphereLight(0xe6f1ff,0x716879,1.15))
  const b=batch('Hipster fascia'),rim=batch('Yoke')
  const black=material('Charcoal',0x151a23,.63),trim=material('Blue grey',0x414958,.65)
  const cream=material('Pearl',0xb8bcca,.37),plum=material('Plum',0x9d3569,.52)
  const rubber=material('Grip',0x222630,.91)
  b.box(rubber,[.34,-.806,0],[1.4,.062,1.45],.025)
  for(const x of [-.091,.073]){
    b.rod(black,[x,-.468,-.497],[x,-.659,-.366],.015)
    b.box(trim,[x,-.676,-.37],[.088,.095,.018],.006,[-.34,0,0])
    for(let j=-2;j<3;j++)b.box(rubber,[x,-.676+j*.015,-.358-j*.005],[.073,.006,.006])
  }
  b.box(black,[.34,-.52,-.583],[1.34,.576,.247],.055)
  b.box(trim,[.34,-.294,-.546],[1.339,.139,.288],.044)
  b.box(black,[.34,-.214,-.655],[1.336,.069,.265],.024)
  b.box(cream,[.34,-.186,-.767],[1.37,.035,.073],.014)
  b.box(plum,[.345,-.387,-.478],[1.285,.018,.027],.008)
  for(const x of [-.24,.729]){
    b.box(black,[x,-.278,-.408],[.184,.091,.033],.016)
    for(let j=-5;j<=5;j++)b.box(trim,[x+j*.014,-.278,-.392],[.006,.067,.007],.002)
  }
  for(const s of [-1,1]){
    const x=.34+s*.683
    b.box(black,[x,-.486,-.038],[.055,.58,1.44],.022)
    b.box(plum,[x-.031*s,-.38,-.112],[.059,.07,.412],.023)
    b.rod(trim,[x,-.195,-.863],[x-s*.056,.19,-.591],.04)
    b.rod(black,[x,.17,-.621],[x,.17,.498],.03)
  }
  b.box(black,[.34,.201,-.041],[1.39,.047,1.21],.022)
  b.box(trim,[0,-.239,-.49],[.17,.087,.291],.031)
  // Rounded square steering rim with pale upper moulding and webbing spokes.
  function point(angle){
    const f=x=>Math.sign(x)*Math.abs(x)**.735
    return [.161*f(Math.cos(angle)),.153*f(Math.sin(angle)),0]
  }
  for(const i of [0,1]){
    rim.line(i?rubber:cream,seq(42,i*pi,(i+1)*pi).map(point),.019,10,52)
    rim.box(plum,[(i-.5)*.224,0,0],[.119,.016,.019],.004)
  }
  rim.box(black,[0,0,0],[.148,.123,.071],.027)
  rim.box(trim,[0,0,.03],[.131,.108,.027],.013)
  for(const s of [-1,1]){
    rim.box(trim,[0,s*.096,-.019],[.077,.092,.025],.009)
    for(const y of [-1,1]){
      rim.rod(cream,[0,0,.045],[s*.012,y*.009,.045],.0025)
      rim.rod(cream,[s*.012,y*.009,.045],[s*.035,y*.009,.045],.0025)
    }
  }
  const wheel=rim.finish(),column=new T.Group()
  column.position.set(-.023,-.252,-.339);column.rotation.x=-.4
  column.add(wheel);scene.add(column)
  let display
  const face=texture(256,400,g=>{display=g})
  const screen=new T.MeshBasicMaterial({map:face,toneMapped:false})
  let powerDisplay
  const meter=texture(256,400,g=>{powerDisplay=g})
  const phone=new T.MeshBasicMaterial({map:meter,toneMapped:false})
  const angle=-.29
  for(const [x,y,z,k] of [[-.014,-.137,-.625,1],[.317,-.241,-.354,1.15]]){
    b.box(black,[x,y,z],[.092*k,.148*k,.019],.008,[angle,0,0])
    b.add(x>0?phone:screen,new T.PlaneGeometry(.082*k,.132*k),[x,y+.003,z+.01],[angle,0,0])
  }
  b.box(trim,[.317,-.257,-.423],[.048,.069,.124],.016)
  scene.add(b.finish())
  function reflection(x,y,z,w,h){
    const mirror=new T.Group(),m=new T.MeshBasicMaterial({color:0xd6dce2})
    mirror.add(new T.Mesh(new T.BoxGeometry(w+.012,h+.012,.016),black))
    const panel=new T.Mesh(new T.PlaneGeometry(w,h),m)
    panel.position.z=.009;panel.scale.x=-1;m.side=T.DoubleSide
    mirror.add(panel);mirror.position.set(x,y,z);scene.add(mirror)
    return mirror
  }
  const mirror=reflection(.148,.103,-.328,.163,.052),outside=reflection(-.462,-.163,-.594,.165,.086)
  outside.rotation.y=.25
  function setMirror(centre,door){
    for(const [o,map] of [[mirror,centre],[outside,door]]){
      const m=o.children[1].material
      m.map=map;m.needsUpdate=true
    }
  }
  function resize(aspect){
    camera.aspect=aspect||16/9;camera.updateProjectionMatrix()
  }
  let last=''
  function update({speed=0,throttle=0,steeringAngle=0,gear=1,shoulder=false,look=0,aspect=camera.aspect}){
    const eye=shoulder?mount:driverEye
    camera.position.set(eye.x,eye.y,eye.z)
    camera.rotation.set(-eye.pitch,shoulder?-eye.yaw:-look,0,'YXZ')
    camera.fov=shoulder?mount.fov:60.5
    resize(aspect)
    wheel.rotation.z=-steeringAngle
    const n=Math.round(speed),power=Math.round(100*throttle),key=n+'/'+gear+'/'+power
    if(last===key)return
    last=key
    const g=display
    g.fillStyle='#101e2d';g.fillRect(0,0,256,400)
    g.strokeStyle='#86d5fb';g.lineWidth=11;g.beginPath()
    g.arc(128,136,102,.77*pi,(.77+1.46*Math.min(1,n/120))*pi)
    g.stroke();g.fillStyle='white';g.textAlign='center'
    g.font='bold 92px Arial';g.fillText(('0'+n).slice(-Math.max(2,String(n).length)),128,164)
    g.font='22px Arial';g.fillText('km/h',128,203)
    g.fillStyle='#86d5fb';g.fillRect(25,256,206,2)
    g.font='bold 42px Arial';g.fillText(gear<0?'R':'D',128,316)
    g.font='bold 20px Arial';g.fillText('H I P S T E R',128,372)
    face.needsUpdate=true
    const p=powerDisplay
    p.fillStyle='#233445';p.fillRect(0,0,256,400)
    p.fillStyle='#101b28';p.beginPath();p.arc(128,125,96,0,2*pi);p.fill()
    p.fillStyle=power?'#93dcfa':'#b65088';p.beginPath();p.moveTo(128,125)
    p.arc(128,125,96,-pi/2,-pi/2+pi*2*(power||Math.min(n,15))/100);p.fill()
    p.fillStyle='#18222c';p.beginPath();p.arc(128,125,62,0,2*pi);p.fill()
    p.textAlign='center';p.font='bold 26px Arial';p.fillStyle='white'
    p.fillText(power?'PWR':n?'REGEN':'READY',128,135)
    p.font='bold 46px Arial';p.fillText(power+'%',128,295)
    p.fillStyle='#93dcfa';p.fillRect(28,337,200*power/100,14)
    meter.needsUpdate=true
  }
  return {scene,camera,update,resize,mirror,outside,setMirror}
}

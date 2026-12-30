import * as T from 'three'
import {axial,block,canvasMap,group,mesh,ring,surface,tube} from '../../dacia1300/cabParts.js'
import {wildInstruments} from '../gauges.js'
import {maxiSpec,varfSpec,coastaSpec} from '../setup.js'

const {lerp,smoothstep}=T.MathUtils
export const tint=(base,color,more)=>Object.assign(base.clone(),more,{color:new T.Color(color)})
// What the cars with a bare cabin have of their own.
const looks={
  maxi:{plaque:'DACIA 1410 MAXI   •   GRUPA B',spec:maxiSpec,zones:{rpm:[maxiSpec.redline,9000],boost:[1.6,2]}},
  varf:{plaque:'DACIA 1304 VÂRF   •   4 × 4',spec:varfSpec,zones:{rpm:[varfSpec.redline,8000],boost:[1.8,2.5]}},
  // No turbo, so the pressure of the oil gets the third big dial.
  coasta:{plaque:'DACIA 1100 S COASTĂ   •   1,8',spec:coastaSpec,zones:{rpm:[coastaSpec.redline,9000]},third:'oil',
    small:[['temperature',-.045,.031,.0302],['fuel',.045,.031,.0302]]}
}
export const cagePaint=m=>m.cage??=tint(m.bakelite,0xc9c9c2,{roughness:.36,metalness:.08})
export const alloyOf=m=>m.sheet??=tint(m.metal,0xaeb2b4,{roughness:.43,metalness:.46})
// Woven aramid under a thin clear resin. The weave only shows from the seats.
export function aramid(m){
  if(m.aramid)return m.aramid
  // Golden aramid, or carbon in the Vârf.
  const carbon=m.carbon,[a,b,c1,d,e]=carbon?['#c6cacf','#6e7277','#dfe3e8','#565a5f','#22252966']:['#f3e6bd','#9d8a5b','#fff6d8','#7f6e46','#4a3f2466']
  const cloth=tint(m.bakelite,carbon?0x4b4e53:0xb08f3f,{roughness:.36,metalness:carbon?.12:.03})
  if(m.padded.map){
    const map=canvasMap(64,64,c=>{
      for(let i=0;i<8;i++)for(let j=0;j<8;j++){
        const over=(i+j)%4<2,x=i*8,y=j*8
        c.fillStyle=over?a:b;c.fillRect(x,y,8,8)
        c.fillStyle=over?c1:d
        if(over)c.fillRect(x+3,y,2,8);else c.fillRect(x,y+3,8,2)
        c.fillStyle=e;c.fillRect(x+7,y,1,8);c.fillRect(x,y+7,8,1)
      }
    })
    map.wrapS=map.wrapT=T.RepeatWrapping
    map.repeat.set(15,13)
    cloth.map=map
  }
  return m.aramid=cloth
}

const legends=['POMPĂ 1','POMPĂ 2','VENTIL.','FARURI','INTERF.']
function engraved(plaque){
  const map=canvasMap(1024,192,c=>{
    c.textAlign='center';c.textBaseline='middle'
    c.fillStyle='#15181a';c.font='bold 40px Arial, sans-serif'
    legends.forEach((t,i)=>c.fillText(t,102+205*i,34,186))
    c.fillStyle='#17191a';c.fillRect(0,68,1024,124)
    c.strokeStyle='#cfcdc4';c.lineWidth=5;c.strokeRect(9,77,1006,106)
    c.fillStyle='#e6e3d8';c.font='bold 62px Arial, sans-serif'
    c.fillText(plaque,512,131,950)
  })
  return new T.MeshStandardMaterial({map,alphaTest:.3,roughness:.5,metalness:.15})
}
// `row` 0 is the line of legends, 1 the plaque.
function label(parent,mat,row,w,h,x,y,z){
  const plane=new T.PlaneGeometry(w,h),{uv}=plane.attributes,[lo,hi]=row?[0,.645]:[.66,.99]
  for(let i=0;i<uv.count;i++)uv.setY(i,lo+(hi-lo)*uv.getY(i))
  mesh(parent,plane,mat,x,y,z)
}
function rivet(root,m,x,y,z=.004){axial(root,m.bright,.0036,.0022,x,y,z,.0044,8)}
function toggle(root,m,x,y,up,guard){
  axial(root,m.metal,.0092,.0045,x,y,.0035,.0092,6)
  axial(root,m.bright,.0062,.008,x,y,.008,.0062,14)
  const bat=group(root,x,y,.011,up?-.5:.5)
  tube(bat,m.bright,.0026,[[0,0,0],[0,0,.012],[0,0,.024]],3,8)
  mesh(bat,new T.SphereGeometry(.0042,10,8),m.bright,0,0,.026)
  if(!guard)return
  for(const s of [-1,1])block(root,m.lacquer,.0022,.031,.021,x+s*.0105,y+.002,.0125,.0008)
  block(root,m.lacquer,.023,.0025,.021,x,y+.0185,.0125,.0008)
}

// One hood in black flock runs over the driver's dials and the centre panel,
// which is turned towards the wheel.
const rise=x=>smoothstep(x,-.322,-.279)*(1-smoothstep(x,.462,.508))
const bow=x=>.05*smoothstep(x,.19,.46)
const section=[[-.213,-.79,1],[-.212,-.744,1],[-.206,-.729,1],[-.195,-.72,1],[-.182,-.726,1],[-.174,-.746,1],
  [-.1695,-.79,.97],[-.168,-.87,.72],[-.183,-.965,.14],[-.201,-1.007,0],[-.23,-1.035,0]]
const driver=[[-.045,-.231,-.704],[-.197,0,0]],centre=[[.322,-.231,-.6765],[-.197,-.2,0]]

export function maxiDash(shell,dynamic,m,wild='maxi'){
  const {plaque,spec,zones,third='boost',small}=looks[wild]
  const alloy=alloyOf(m),flock=tint(m.padded,0x1c1d1f,{roughness:.98,metalness:0}),print=engraved(plaque)
  surface(shell,flock,170,section.length-1,(u,v,i,j)=>{
    const x=lerp(-.437,1.11,u),r=rise(x),[y,z,f]=section[j]
    return [x,y+.067*r*f,z+(.043+bow(x))*r*f+.007*Math.cos(x*3.7)*(1-r)]
  })
  // Driver's panel with its dials, then the turned one.
  const pod=group(shell,...driver[0],...driver[1])
  block(pod,m.black,.472,.17,.05,0,0,-.036,.016)
  block(pod,alloy,.45,.152,.006,0,0,-.004,.0025)
  block(pod,flock,.03,.17,.088,-.242,0,-.008,.013,0,0,.08)
  block(pod,flock,.5,.021,.086,.002,-.086,-.012,.009)
  for(const x of [-.216,.216])for(const y of [-.066,.066])rivet(pod,m,x,y,0)
  const turned=group(shell,...centre[0],...centre[1])
  block(turned,m.black,.262,.17,.05,0,0,-.036,.016)
  block(turned,alloy,.246,.152,.006,0,0,-.004,.0025)
  block(turned,flock,.03,.17,.096,.141,0,-.014,.013,0,0,-.08)
  block(turned,flock,.29,.021,.086,.006,-.086,-.012,.009)
  for(const x of [-.115,.115])for(const y of [-.068,.068])rivet(turned,m,x,y,0)
  label(turned,print,0,.218,.0135,0,-.0635,.0002)
  for(let i=0;i<5;i++)toggle(turned,m,-.0875+.0437*i,-.037,i!==2,i===4)

  // Plain sheet in front of the co-driver, with the fuses under a clear lid.
  const sheet=group(shell,.79,-.277,-.756,-.115)
  block(sheet,alloy,.61,.126,.007,0,0,0,.003)
  block(sheet,m.rubber,.62,.018,.03,0,-.067,-.008,.008)
  for(let i=0;i<7;i++)for(const y of [-.053,.053])rivet(sheet,m,-.29+i*.0967,y)
  label(sheet,print,1,.17,.0204,.2,.036,.0045)
  const box=group(sheet,.2,-.014,.004)
  block(box,m.black,.172,.052,.018,0,0,.004,.004)
  const fuse=[0xd0322a,0x3370c4,0xe6c431,0xe6c431,0x3370c4,0xd0322a,0x49a24a,0xe6c431].map(c=>tint(m.bakelite,c,{roughness:.32,metalness:0}))
  for(let i=0;i<8;i++)block(box,fuse[i],.0125,.022,.012,-.0665+.019*i,.004,.015,.0015)
  for(const s of [-1,1])axial(box,m.graphite,.006,.006,s*.079,-.017,.014,.006,12)

  // Below the centre panel: isolator, starter and the brake balance.
  const lower=group(shell,.322,-.366,-.752,-.1)
  block(lower,m.black,.25,.094,.05,0,0,-.026,.008)
  block(lower,alloy,.24,.084,.005,0,0,.001,.002)
  axial(lower,m.black,.026,.012,-.074,.002,.009,.027,32)
  axial(lower,m.metal,.009,.018,-.074,.002,.02,.009,16)
  const key=group(lower,-.074,.002,.031,0,0,.62)
  block(key,m.lacquer,.044,.012,.011,0,0,0,.004);block(key,m.lacquer,.013,.03,.009,0,-.012,0,.004)
  axial(lower,m.bright,.017,.007,.002,.002,.006,.0185,28)
  axial(lower,m.bakelite,.0125,.01,.002,.002,.012,.0125,24)
  ring(lower,m.metal,.0105,.0008,.002,.002,.0172,24)
  axial(lower,m.lacquer,.0195,.02,.075,.002,.014,.021,28)
  for(let i=0;i<14;i++){const a=Math.PI*2*i/14;block(lower,m.seam,.0022,.0022,.019,.075+.0202*Math.cos(a),.002+.0202*Math.sin(a),.014)}
  axial(lower,m.metal,.0075,.004,.075,.002,.0255,.0075,16)
  for(const x of [-.112,.112])for(const y of [-.034,.034])rivet(lower,m,x,y,.0035)

  // The loom runs along the bar of the cage.
  tube(shell,m.rubber,.0125,[[-.36,-.392,-.848],[.05,-.396,-.846],[.5,-.391,-.848],[.86,-.398,-.846],[1.03,-.44,-.85]],40,9)
  for(let i=0;i<11;i++)block(shell,m.seam,.006,.03,.03,-.3+i*.125,-.394,-.848,.003)
  for(const x of [-.105,.015])block(shell,alloy,.007,.14,.09,x,-.36,-.84,.002)

  return wildInstruments(shell,dynamic,m,{key:wild,stations:[driver,centre],shiftAt:spec.redline-350,
    large:[['kph',-.1345,-.001,.05],['rpm',0,.001,.064],[third,.1345,-.001,.05]],
    small:small||[['oil',-.0775,.031,.0302],['temperature',0,.031,.0302],['fuel',.0775,.031,.0302]],
    zones:{...zones,oil:[0,1.5],temperature:[107,130],fuel:[0,8]},
    lamps:[['oil lamp',0,-.207,.05,0xff3a1c,.0074],['temperature lamp',0,.207,.05,0xff4a20,.0074],
      ['lights lamp',0,-.207,-.052,0x5fb2ff,.0062],['parking brake lamp',0,.207,-.052,0xffa42a,.0062],
      ['Shift light',0,.0725,.0605,0xff2414,.0105]]})
}

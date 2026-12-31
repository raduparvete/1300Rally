import * as T from 'three'
import {axial,block,canvasMap,group,mesh,ring,seeded,surface,tube} from '../dacia1300/cabParts.js'
import {fittedInstruments} from './gauges.js'

const {smoothstep,lerp}=T.MathUtils
const tinted=(base,color)=>{
  const finish=base.clone()
  finish.color.setHex(color)
  return finish
}

function veneer(){
  // Longitudinal grain under a thin warm varnish, cut full width. Straight
  // streaks and denser figuring follow the same warped growth rings.
  const map=canvasMap(2048,256,(c,w,h)=>{
    const rand=seeded(1108),data=c.createImageData(w,h)
    const strips=Array.from({length:710},()=>rand())
    for(let i=0;i<w;i++){
      const bend=5*Math.sin(i*.012)+1.4*Math.sin(i*.031)
      for(let j=0;j<h;j++){
        const d=(j+.21*bend+1.6*Math.sin(i*.007+j*.036)+2*Math.sin(i*.004-j*.017))
        const layer=strips[Math.floor(d*2.15+90)]-.5
        const grain=Math.sin(d*.95)+Math.sin(d*3.1)*.52+Math.sin(d*.076)*1.5
        const shade=rand()*11+layer*31+grain*6.5+Math.cos(i*.0034+j*.024)*6
        const k=(i+j*w)*4
        data.data[k]=162+shade
        data.data[k+1]=119+shade*.9
        data.data[k+2]=73+shade*.72
        data.data[k+3]=255
      }
    }
    c.putImageData(data,0,0)
  })
  return new T.MeshStandardMaterial({map,roughness:.48,metalness:.08})
}

function badge(panel,m,early){
  const mat=tinted(m.bakelite,0x1f2020)
  const map=canvasMap(768,106,(c,w,h)=>{
    c.textAlign='center'
    c.textBaseline='middle'
    c.font='italic bold 90px cursive'
    for(const [dy,col] of [[5,'#2d2925'],[0,'#e4e0ce']]){
      c.fillStyle=col
      c.fillText(early?'Dacia':'Dacia Sport',w/2,h*.506+dy,w*.956)
      c.fillRect(w*.08,86+dy,w*.84,4)
    }
  })
  const chrome=new T.MeshStandardMaterial({map,alphaTest:.28,roughness:.33,metalness:.41,
    emissiveMap:map,emissive:0x505054})
  const width=early?.123:.249
  if(!early)block(panel,mat,width+.011,.041,.004,0,0,0,.002)
  mesh(panel,new T.PlaneGeometry(width,early?.022:.035),chrome,0,0,.0022)
}

function facePlate(shell,m,profile,start,end){
  surface(shell,m,1,profile.length-1,(u,v,i,j)=>[lerp(start,end,u),...profile[j]])
}
function spindle(panel,m,x,y,r){
  const knob=group(panel,x,y,0)
  axial(knob,m.graphite,r*1.12,.007,0,0,.004,r*1.13,32)
  axial(knob,m.bakelite,r,.022,0,0,.014,r*.91,32)
  ring(knob,m.black,r-.002,.0016,0,0,.025,32)
  block(knob,m.metal,.003,r*.76,.003,0,r*.44,.025,.001)
}
function pushKey(root,m,x,y,w,h,top,symbol){
  const button=group(root,x,y,.004,-.18)
  block(button,m.seam,w+.005,h+.005,.013,0,0,-.006,.002)
  block(button,top,w,h,.014,0,0,.005,.003)
  if(symbol==='hazard'){
    tube(button,m.metal,.0013,[[0,h*.314,.0123],[w*.31,-h*.23,.0123],[-w*.31,-h*.23,.0123],[0,h*.314,.0123]],4,6)
  }else if(symbol)block(button,m.metal,w*.38,.002,.0012,0,-.001,.012,.0006)
}
function demister(shell,m,truck){
  const duct=group(shell,.329,-.175,-.97,-.24)
  const span=truck?1.06:1.24
  block(duct,m.seam,span+.034,.032,.066,0,0,0,.009)
  block(duct,m.black,span,.025,.063,0,.006,.003,.006)
  for(let i=-72;i<=72;i++){
    const x=i*span/145
    block(duct,m.graphite,.0026,.033,.052,x,.009,.012)
  }
  block(duct,m.bakelite,span+.008,.004,.012,0,.025,.034)
}

function ledge(shell,m,x,y,z,width){
  const shelf=group(shell,x,y,z)
  block(shelf,m.black,width,.022,.206,0,0,-.1,.008)
  block(shelf,m.rubber,width,.05,.024,0,.013,.002,.008)
  for(const s of [-1,1])block(shelf,m.padded,.029,.091,.224,s*(width*.5-.008),.04,-.096,.014)
  block(shelf,m.graphite,width-.018,.004,.005,0,.033,.013,.002)
}

// The early car's square passenger pocket is open above a second, deeper
// shelf. The instrument rings and barrel vents sit on the same veneer strip.
function earlyDash(shell,m){
  const face=group(shell,.335,-.246,-.77,-.204)
  block(face,m.seam,1.554,.255,.116,0,0,-.081,.031)
  block(face,m.veneer||veneer(),1.474,.147,.019,0,0,-.009,.008)
  block(face,m.bakelite,1.501,.044,.08,0,-.078,.011,.021)
  block(face,m.black,1.513,.037,.08,0,.087,.013,.018)
  for(const s of [-1,1]){
    const vent=group(face,s*.603,-.004,0)
    axial(vent,m.black,.056,.016,0,0,.005,.059)
    ring(vent,m.bright,.0555,.0031,0,0,.013)
    axial(vent,m.padded,.051,.003,0,0,.013)
    ring(vent,m.graphite,.049,.0015,0,0,.015)
    for(let j=-11;j<=11;j++){
      const y=j*.0038
      block(vent,m.rubber,2*Math.sqrt(.046**2-y*y),.002,.003,0,y,.0154)
    }
    block(vent,m.bakelite,.032,.007,.01,0,-.029,.018,.003)
  }
  const pocket=group(face,.342,0,.002)
  block(pocket,m.black,.317,.123,.014,0,0,0,.007)
  block(pocket,m.seam,.291,.102,.008,0,0,.005,.004)
  block(pocket,m.rubber,.299,.028,.03,0,-.039,.014,.006)
  for(const s of [-1,1])block(pocket,m.padded,.011,.109,.024,.15*s,0,.01,.004)
  badge(group(face,.088,-.018,.001),m,true)
  spindle(face,m,.084,.024,.0096)
  ledge(shell,m,.77,-.435,-.678,.659)
  block(face,m.black,.291,.078,.099,.009,-.116,-.042,.024)
  for(const x of [-.09,-.028,.034,.096]){
    const stem=group(face,x,-.116,.01)
    axial(stem,m.metal,.009,.018,0,0,0)
    tube(stem,m.bright,.003,[[0,0,0],[0,-.012,.025]])
    block(stem,x>.09?m.lacquer:m.bakelite,.012,.013,.015,0,-.012,.024,.004)
  }
  pushKey(face,m,-.516,-.027,.049,.025,m.bakelite,true)
  facePlate(shell,m.padded,[[-.163,-.731],[-.151,-.761],[-.153,-.804],[-.168,-.944],[-.197,-1.014],[-.232,-1.041]],-.441,1.114)
  for(const s of [-1,1]){
    const slit=group(shell,.333+s*.364,-.167,-.939,-.22)
    block(slit,m.black,.343,.009,.036,0,0,0,.004)
    for(let j=-27;j<=27;j++)block(slit,m.graphite,.002,.008,.031,j*.006,.002,0)
  }
  return [-.042,-.245,-.764,-.204]
}

function warmAir(shell,m){
  const panel=group(shell,.377,-.265,-.734,-.105)
  const cream=tinted(m.padded,0xbca475)
  block(panel,m.bakelite,.169,.079,.014,0,0,0,.006)
  block(panel,m.metal,.162,.051,.01,0,-.012,.006,.003)
  for(let i=-1;i<2;i++){
    const y=-.012+i*.0145
    block(panel,m.seam,.146,.004,.003,0,y,.011,.0013)
    const x=[-.055,-.008,.061][i+1]
    block(panel,cream,.014,.011,.028,x,y,.02,.004)
    for(let j=-2;j<3;j++)block(panel,m.graphite,.00074,.009,.001,x+.002*j,y,.034)
  }
  for(let i=-1;i<2;i++)pushKey(panel,m,i*.052,.026,.046,.019,i===-1?m.lacquer:m.black,i===-1?'hazard':true)
  spindle(panel,m,.115,-.012,.019)
  spindle(panel,m,.179,-.012,.018)
}

function sportDash(shell,m){
  const silver=tinted(m.metal,0xd4d8da)
  const plate=group(shell,.326,-.26,-.753,-.115)
  block(plate,m.black,1.542,.112,.063,0,0,-.029,.014)
  block(plate,silver,1.526,.101,.017,0,0,.006,.008)
  block(plate,m.rubber,1.55,.043,.082,0,-.069,-.01,.021)
  block(plate,m.seam,.487,.111,.022,-.36,0,.017,.007)
  badge(group(plate,.566,.001,.015),m,false)
  for(const x of [-.7,-.064])pushKey(plate,m,x,0,.032,.059,m.bakelite,true)
  const cut=tinted(m.padded,0x818287)
  ledge(shell,m,.67,-.432,-.713,.758)
  warmAir(shell,m)
  demister(shell,m,false)
  return binnacle(shell,m,cut,false)
}

function vent(panel,m,x,y,w=.132,h=.074){
  const frame=group(panel,x,y,.008)
  block(frame,m.padded,w+.021,h+.018,.025,0,0,-.006,.011)
  block(frame,m.bakelite,w+.009,h+.01,.013,0,0,.005,.006)
  block(frame,m.seam,w,h,.007,0,0,.01,.003)
  for(let i=-3;i<=3;i++)block(frame,m.graphite,.0029,h-.004,.013,i*w/8,0,.016,.001,-.07,.22)
  for(let i=-1;i<=1;i++)block(frame,m.padded,w-.003,.0039,.014,0,i*h/4,.021,.001,-.23)
  block(frame,m.bakelite,w*.29,.013,.009,-.009,.004,.028,.003)
  block(frame,m.graphite,w*.21,.0018,.003,-.009,.005,.033)
}

function utilityDash(shell,m){
  const trim=tinted(m.padded,0x44464b)
  block(shell,m.black,1.52,.403,.076,.326,-.387,-.831,.035)
  block(shell,trim,1.526,.203,.117,.326,-.272,-.787,.048)
  block(shell,m.rubber,.545,.166,.057,.746,-.419,-.785,.021)
  block(shell,m.graphite,.108,.036,.008,.738,-.382,-.754,.004)
  block(shell,m.black,.098,.031,.015,.738,-.38,-.75,.007)
  const ends=group(shell,0,0,-.725,-.04)
  for(const x of [-.349,.964])vent(ends,m,x,-.264,.114)
  const console=group(shell,.332,-.355,-.726,-.124)
  block(console,trim,.324,.41,.105,0,0,-.022,.031)
  block(console,m.black,.297,.392,.062,0,0,.011,.019)
  const stack=group(console,0,0,.043)
  for(let j=0;j<4;j++)pushKey(stack,m,-.106+j*.05,.157,.041,.034,j===1?m.lacquer:m.bakelite,j===1?'hazard':true)
  block(stack,m.graphite,.265,.053,.015,0,.096,.002,.006)
  for(let j=0;j<2;j++){
    const y=.085+.022*j
    block(stack,m.black,.199,.006,.012,.022,y,.009,.002)
    block(stack,m.bakelite,.032,.013,.026,.066-j*.081,y,.026,.006)
  }
  for(const x of [-.069,.069])vent(stack,m,x,.018,.116,.077)
  for(const x of [-.102,.102])spindle(stack,m,x,-.08,.031)
  for(let j=-1;j<2;j++)pushKey(stack,m,.036*j,-.078,.032,.052,m.padded,true)
  block(stack,m.seam,.166,.057,.032,.03,-.144,.01,.01)
  block(stack,trim,.159,.014,.042,.03,-.167,.026,.006)
  const radio=group(stack,0,-.224,.022)
  block(radio,m.bakelite,.229,.074,.071,0,0,0,.009)
  block(radio,m.graphite,.209,.061,.014,0,0,.034,.006)
  block(radio,m.seam,.142,.008,.015,.024,.012,.039,.003)
  spindle(radio,m,-.076,0,.022)
  for(let i=-2;i<=2;i++)block(radio,m.bakelite,.023,.013,.015,.025+i*.028,-.014,.042,.004)
  demister(shell,m,true)
  return binnacle(shell,m,trim,true)
}

// A continuous crash pad rising over the instruments. The brow projects
// over the separate dial cards rather than intersecting their needles.
function binnacle(shell,m,pad,truck){
  const x0=-.045,w=truck?.216:.222
  const shoulder=x=>1-smoothstep(Math.abs(x-x0),w-.005,w+.035)
  const path=[
    [-.208,-.787,1],[-.21,-.739,1],[-.205,-.728,1],
    [-.192,-.72,1],[-.179,-.732,1],[-.174,-.75,1],
    [-.17,-.786,.933],[-.169,-.87,.67],[-.184,-.972,.122],[-.201,-1.007,0],[-.23,-1.035,0]
  ]
  surface(shell,pad,143,path.length-1,(u,v,i,j)=>{
    const x=lerp(-.437,1.11,u),rise=shoulder(x),[y,z,f]=path[j]
    return [x,y+(truck?.063:.068)*rise*f+(truck?.017:0)*(1-rise)*f,
      z+.044*rise*f+.009*Math.cos(x*3.7)]
  })
  const pod=group(shell,x0,-.231,-.709,-.197)
  block(pod,m.black,.426,.16,.054,0,0,-.031,.02)
  block(pod,m.seam,.408,.144,.009,0,0,-.002,.004)
  for(const s of [-1,1]){
    block(pod,pad,.029,.162,.079,s*.215,0,-.001,.014,0,0,-s*.098)
    axial(pod,m.graphite,.0049,.017,s*.07,-.057,.011)
    axial(pod,m.metal,.0017,.009,s*.07,-.057,.021)
  }
  block(pod,pad,.438,.019,.083,0,-.081,-.009,.009)
  return [x0,-.231,-.704,-.197]
}

export function driverStation(shell,dynamic,m,key,raid){
  if(key==='m461'){
    const plate=group(shell,.335,-.246,-.77,-.204)
    block(plate,m.paint,1.555,.316,.118,0,0,-.079,.019)
    block(plate,m.rubber,1.55,.018,.08,0,.143,-.022,.007)
    block(plate,m.paint,1.545,.036,.134,0,-.141,-.015,.015)
    block(plate,m.seam,.435,.169,.03,.367,0,-.013,.009)
    block(plate,m.paint,.425,.16,.034,.367,0,-.013,.007)
    block(plate,m.bright,.076,.009,.013,.367,.051,.012,.004)
    for(const x of [-.695,-.642,-.056,.006,.068])spindle(plate,m,x,-.025,.012)
    const map=canvasMap(640,112,c=>{
      c.fillStyle='#191b19';c.fillRect(0,0,640,112)
      c.fillStyle='#eee6c6';c.font='bold 73px Arial';c.fillText('I M S   M-461',42,83)
    })
    mesh(plate,new T.PlaneGeometry(.203,.036),new T.MeshStandardMaterial({map}),.367,-.009,.005)
    return fittedInstruments(shell,dynamic,m,key,[-.039,-.245,-.746,-.204],raid)
  }
  const station=key==='eleven'?earlyDash(shell,m):key==='sport'?sportDash(shell,m):utilityDash(shell,m)
  return fittedInstruments(shell,dynamic,m,key,station,raid)
}

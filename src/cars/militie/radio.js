import * as T from 'three'
import {axial,block,canvasMap,group,mesh,ring,tube} from '../dacia1300/cabParts.js'

// The two-way radio of the patrol cars stood on the parcel shelf, within reach
// of both seats, with its microphone hung beside the console. No clear picture
// of one in a 1300 has turned up, so the set follows the plain grey steel
// boxes of the time: loudspeaker slots, volume, channel and a call lamp.
function legend(){
  return new T.MeshStandardMaterial({name:'Radio legend',roughness:.52,metalness:.18,map:canvasMap(512,192,(c,w,h)=>{
    c.fillStyle='#2a2e2d';c.fillRect(0,0,w,h)
    c.strokeStyle='#8c948f';c.lineWidth=2.5;c.strokeRect(9,9,w-18,h-18)
    c.fillStyle='#cfd4cd';c.textAlign='center';c.textBaseline='middle'
    const word=(t,x,y,size)=>{c.font='bold '+size+'px Arial, sans-serif';c.fillText(t,x,y)}
    word('RADIOTELEFON',345,34,25)
    word('VOLUM',262,166,18);word('CANAL',380,166,18);word('APEL',467,166,16)
    c.lineWidth=2
    for(let i=0;i<=8;i++){
      const a=Math.PI*(.8+1.4*i/8),x=380,y=102
      c.beginPath();c.moveTo(x+40*Math.cos(a),y+40*Math.sin(a));c.lineTo(x+48*Math.cos(a),y+48*Math.sin(a));c.stroke()
      word(String(i+1),x+59*Math.cos(a),y+59*Math.sin(a),13)
    }
  })})
}
const steel=()=>new T.MeshStandardMaterial({name:'Hammered radio case',color:0x68736d,roughness:.47,metalness:.32})

function handset(parent,m){
  const mic=group(parent,.497,-.352,-.652,-.1,-.16,.05)
  block(mic,m.bakelite,.05,.081,.03,0,0,0,.011)
  block(mic,m.black,.038,.034,.004,0,.016,.0145,.0015)
  for(let i=0;i<6;i++)block(mic,m.graphite,.033,.0016,.002,0,.004+i*.0052,.0168)
  block(mic,m.graphite,.006,.036,.016,-.0265,.008,0,.002)
  axial(mic,m.metal,.003,.003,0,-.026,.0155,undefined,10)
  block(parent,m.metal,.022,.026,.004,.497,-.315,-.674,.001)
  tube(parent,m.metal,.0022,[[.489,-.32,-.671],[.489,-.333,-.66],[.489,-.33,-.648]],8,6)
  tube(parent,m.metal,.0022,[[.505,-.32,-.671],[.505,-.333,-.66],[.505,-.33,-.648]],8,6)
  // The coiled lead sags between the microphone and the front of the set.
  const path=new T.CatmullRomCurve3([[.499,-.393,-.655],[.506,-.442,-.632],[.542,-.468,-.606],[.582,-.452,-.612],[.594,-.421,-.638]].map(p=>new T.Vector3(...p)))
  const turns=34,steps=turns*9,side=new T.Vector3(),up=new T.Vector3(0,1,.3).normalize(),across=new T.Vector3()
  const points=Array.from({length:steps+1},(_,i)=>{
    const t=i/steps,a=t*turns*Math.PI*2,loose=.0056*Math.min(1,14*t,14*(1-t)),p=path.getPointAt(t)
    side.crossVectors(path.getTangentAt(t),up).normalize()
    across.crossVectors(side,path.getTangentAt(t))
    return p.addScaledVector(side,loose*Math.cos(a)).addScaledVector(across,loose*Math.sin(a)).toArray()
  })
  tube(parent,m.black,.0016,points,steps,5)
}

// The shelf is at y -.458. The box keeps its own legs and mounting straps.
export function radioSet(parent,m){
  const box=group(parent,.7,-.4085,-.715,-.05),grey=steel()
  block(box,grey,.264,.084,.17,0,0,0,.006)
  mesh(box,new T.PlaneGeometry(.252,.0745),legend(),0,0,.0856)
  block(box,m.black,.079,.058,.003,-.077,.001,.0862,.002)
  for(let i=0;i<9;i++)block(box,m.graphite,.071,.0022,.003,-.077,-.0225+i*.0058,.0876)
  for(const [x,r] of [[.0025,.0098],[.0607,.0118]]){
    axial(box,m.metal,r+.0024,.003,x,-.0025,.0868,undefined,24)
    axial(box,m.bakelite,r,.015,x,-.0025,.094,r*1.07,24)
    block(box,m.ivory,.0014,r*.8,.0008,x,-.0025+r*.52,.1019)
  }
  const call=new T.MeshStandardMaterial({name:'Radio call lamp',color:0x1b5a34,emissive:0x2ee07a,emissiveIntensity:.55,roughness:.2})
  axial(box,call,.0046,.004,.103,.006,.0872,undefined,16)
  ring(box,m.metal,.0054,.0012,.103,.006,.088,18)
  for(const x of [-.121,.121])for(const y of [-.031,.031])axial(box,m.metal,.0026,.002,x,y,.0864,undefined,8)
  for(const s of [-1,1]){
    block(box,m.graphite,.004,.092,.026,s*.135,-.002,-.02,.001)
    block(box,m.graphite,.02,.004,.026,s*.143,-.0475,-.02,.001)
  }
  handset(parent,m)
  // Switch for the roof lamp and the siren, under the edge of the dash.
  const panel=group(parent,.212,-.312,-.722,-.18)
  block(panel,m.black,.086,.034,.03,0,0,0,.004)
  block(panel,m.graphite,.08,.028,.002,0,0,.0155,.001)
  const pilot=new T.MeshStandardMaterial({name:'Beacon pilot lamp',color:0x0c2a86,emissive:0x2f63ff,emissiveIntensity:0,roughness:.18})
  axial(panel,m.metal,.0066,.003,-.022,0,.0172,undefined,20)
  axial(panel,pilot,.0052,.005,-.022,0,.0192,.0052,16)
  axial(panel,m.metal,.0062,.005,.018,0,.018,undefined,6)
  const lever=group(panel,.018,0,.02)
  axial(lever,m.bright,.0021,.017,0,0,.0085,.0033,10)
  return on=>{
    pilot.emissiveIntensity=on?5.5:0
  }
}

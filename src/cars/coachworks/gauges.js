import * as T from 'three'
import {axial,block,group,mesh,ring} from '../dacia1300/cabParts.js'
import {distanceWindow,lensFinish} from '../dacia1300/cabDials.js'
import {installations} from '../../mass.js'
import {printDial,scales,reading} from './gaugeFaces.js'

const basic=color=>new T.MeshBasicMaterial({color,toneMapped:false})

// The two groups share a datum. The outer bezels and silkscreened dial
// cards are batched with the shell. Only pointers, drums and bulbs change.
function buildDial(fixed,moving,m,key,type,x,r,glass){
  const early=key==='eleven'||key==='m461',truck=key==='pickup'
  const root=group(fixed,x,0,0),live=group(moving,x,0,0)
  const size=r/.059
  root.scale.setScalar(size)
  live.scale.setScalar(size)
  axial(root,m.black,.064,.022,0,0,-.003,.067)
  if(early){
    ring(root,m.black,.064,.005,0,0,.012)
    ring(root,m.bright,.062,.0034,0,0,.017)
    ring(root,m.metal,.059,.0013,0,0,.016)
  }else{
    block(root,m.bakelite,.127,.123,.02,0,0,-.004,.01)
    ring(root,m.graphite,.0597,.0017,0,0,.014)
  }
  const enamel=basic(0xffffff)
  enamel.map=printDial(key,type)
  mesh(root,new T.CircleGeometry(.059,60),enamel,0,0,.0083)
  const lens=new T.CircleGeometry(.0586,60)
  const uv=lens.attributes.uv
  const idx=type==='panel'?(early?0:2):type==='kph'?1:0
  for(let i=0;i<uv.count;i++)uv.setX(i,(uv.getX(i)+idx)/3)
  mesh(root,lens,glass,0,0,.021)
  const pointers={}
  function needle(id,y,len,color){
    const spoke=group(live,0,y,.0154)
    spoke.name=id+' pointer'
    const profile=new T.Shape()
    profile.moveTo(-.0021,-.008)
    profile.lineTo(-.00072,len)
    profile.lineTo(.00072,len)
    profile.lineTo(.0021,-.008)
    profile.closePath()
    const cut=new T.ShapeGeometry(profile)
    mesh(spoke,cut,m.seam,.0007,-.0006,-.0017)
    mesh(spoke,cut,basic(color))
    axial(root,m.bakelite,.0054,.004,0,y,.017,.007,18)
    ring(root,m.graphite,.0053,.00077,0,y,.018,18)
    axial(root,m.metal,.0014,.0014,0,y,.019,.0015,10)
    pointers[id]=spoke
  }
  let counter
  if(type==='kph'){
    const drum=group(root,0,.006,-.003)
    counter=distanceWindow(drum)
    needle(type,0,.048,truck?0xf9a347:early?0xf0e3c9:0xeada89)
  }else if(type==='rpm')needle(type,0,.0476,early?0xff7c50:0xf0e583)
  else if(type==='panel'){
    // Canvas has its vertical axis pointing down. Face radius is 256 units.
    if(!truck)needle('temperature',.059*62/256,.025,0xeae3b4)
    needle('fuel',-.059*(truck?88:60)/256,.0247,truck?0xfc9b45:0xffe6b2)
  }
  return {enamel,counter,pointers}
}

export function fittedInstruments(fixed,dynamic,m,key,station,raid){
  const early=key==='eleven'||key==='m461',truck=key==='pickup'
  const staticFrame=group(fixed,...station),frame=group(dynamic,...station)
  const glass=lensFinish()
  const capacity=installations[key].shell.tank.capacity
  const step=early?.141:.131
  const middle=early?.065:0
  const dials=[]
  function dial(type,x,r=.0565){
    const dial=buildDial(staticFrame,frame,m,key,type,x,r,glass)
    dials.push(dial)
    return dial
  }
  const speed=dial('kph',middle)
  const cluster=dial('panel',early?middle-step:step)
  const tach=early?null:dial(truck&&!raid?'name':'rpm',-step)
  const bulbs={}
  function lamp(name,x,y,color,r=.0037){
    const lens=basic(color)
    const lamp=mesh(frame,new T.CircleGeometry(r,20),lens,x,y,.0196)
    lamp.name=name+' lamp'
    ring(staticFrame,m.graphite,r+.0003,.00072,x,y,.019,16)
    const shade=new T.Color(color).multiplyScalar(.106)
    const bright=new T.Color(color)
    bulbs[name]=on=>{lens.color.copy(on?bright:shade)}
  }
  lamp('lights',early?-.017:-.147,early?.03:-.037,0x77bdff)
  lamp('parking brake',early?-.017:.066,early?-.03:.028,0xff4834)
  lamp('temperature',early?-.037:.166,early?0:.001,0xff5532,.0042)
  lamp('oil',early?-.104:.096,early?0:.001,0xff4416,.0042)
  if(truck){
    lamp('4×4',.131,-.022,0xffb330,.0045)
    lamp('charge',.131,.037,0xf43e16,.0036)
    lamp('reserve',.106,-.04,0xffa92e,.003)
  }
  let previous,speedKmh=0,rev=0
  const fuelRange=[0,capacity,233,127],heatRange=[40,120,-52,52]
  const scale=scales[key]
  const distance=truck?122970.3:early?30258.8:60240.2
  return (time,speedNow,rpm,throttle,roll,metres,lights,handbrake,litres=18,c={},fourWheelDrive=false)=>{
    const dt=time-previous
    previous=time
    const reset=!(dt>0&&dt<.5)
    speedKmh+=(speedNow-speedKmh)*(reset?1:1-Math.exp(-13*dt))
    rev+=(rpm-rev)*(reset?1:1-Math.exp(-27*dt))
    speed.pointers.kph.rotation.z=-reading(scale.kph,speedKmh)
    speed.counter(distance+metres*.001)
    if(tach?.pointers.rpm)tach.pointers.rpm.rotation.z=-reading(scale.rpm,rev)
    const gauges=cluster.pointers
    gauges.fuel.rotation.z=-reading(fuelRange,litres+T.MathUtils.clamp(roll,-.12,.12)*capacity*.08)
    if(gauges.temperature)gauges.temperature.rotation.z=-reading(heatRange,c.temperature??83)
    for(const dial of dials)dial.enamel.color.setHex(lights?0xffdaa1:0xe2e1dc)
    bulbs.lights(lights&&((c.lamps||0)&3)!==3)
    bulbs.oil(c.pressure<.52||!!c.failure)
    bulbs.temperature(c.temperature>107)
    bulbs['parking brake'](handbrake||c.linePressure<.6||c.corners?.some(w=>w.hose>.84))
    if(truck){
      bulbs['4×4'](fourWheelDrive)
      bulbs.reserve(litres<5)
      bulbs.charge(rpm<455&&!!c.failure)
    }
  }
}

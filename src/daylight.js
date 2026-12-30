import * as T from 'three'
import {smooth,coverAt} from './surface.js'
import {forecastAt} from './forecast.js'

// Follow the stage in whole shadow texels. Quantising world X/Z instead
// would still slide the sampling grid across fences and tree crowns when
// the sun is low or when the car climbs a slope.
export function alignSun(sun,direction){
  const at=sun.target.position,{camera,mapSize}=sun.shadow
  const side=new T.Vector3().crossVectors(camera.up,direction).normalize()
  const high=new T.Vector3().crossVectors(direction,side).normalize()
  function align(axis,step){
    const p=at.dot(axis)
    at.addScaledVector(axis,Math.round(p/step)*step-p)
  }
  align(side,(camera.right-camera.left)/mapSize.x)
  align(high,(camera.top-camera.bottom)/mapSize.y)
  sun.position.copy(at).add(direction)
}

// Keep the shadow texels fixed between updates. The centre of the fade
// follows the car smoothly in those same light-space coordinates, even
// when the light has to move in a single frame on a hairpin.
export function shadowWindow(sun,direction,centre){
  const {camera}=sun.shadow
  const width=camera.right-camera.left,height=camera.top-camera.bottom
  const side=new T.Vector3().crossVectors(camera.up,direction).normalize()
  const high=new T.Vector3().crossVectors(direction,side).normalize()
  const travel=.05*Math.min(width,height),delta=new T.Vector3()
  return (focus,reset=false)=>{
    const at=sun.target.position
    const refresh=reset||focus.distanceToSquared(at)>travel*travel
    if(refresh){
      at.copy(focus)
      alignSun(sun,direction)
    }
    delta.subVectors(focus,at)
    centre.set(.5+delta.dot(side)/width,.5+delta.dot(high)/height)
    return refresh
  }
}

// Horizontal breaks between rain bands over the Cindrel forest. The sun
// stays in one place. A given stretch has the same light on every run.
export function cloudBreak(s){
  const creek=smooth(672,966,s)*(1-smooth(1009,1212,s))
  const clearing=smooth(1280,1460,s)*(1-smooth(1460,1635,s))
  const spur=smooth(1590,1734,s)*(1-smooth(1755,1870,s))
  const end=smooth(1800,2300,s)
  return Math.min(1,.018+.112*creek+.252*clearing+.58*spur+.982*end)
}

export class Daylight{
  constructor(track,profile,scene,sun,bounce){
    this.scene=scene
    this.track=track
    this.base=profile
    this.sun=sun
    this.bounce=bounce
    this.live={...profile,seconds:0,opening:0,mist:0,mistLift:0,mistSun:0}
    this.cold=new T.Color(profile.sunColor)
    this.warm=new T.Color(0xffc674)
    this.rainFog=new T.Color(profile.fog)
    this.afterFog=new T.Color(0x978c77)
    this.blue=new T.Color(profile.sky)
    this.fill=new T.Color(0xe4e4ee)
    this.overcast=new T.Color(0xacbdc9)
    this.dim=new T.Color(0xb9c6d9)
    this.sunny=new T.Color(0xffdfad)
    this.sample(0)
  }
  sample(s,seconds=0,conditions=null){
    const fog=this.scene.fog
    const a=this.live,b=this.base
    // Reset the local light before combining terrain and weather. Seeking
    // backwards must not repeatedly tint or multiply the last frame.
    if(b.dynamic){
      Object.assign(a,b,{opening:0,mist:0,mistSun:0})
      fog.color.copy(this.rainFog)
      fog.density=b.density
      this.sun.color.copy(this.cold)
      this.bounce.color.copy(this.blue)
    }
    a.seconds=seconds
    const p=this.track.sample(s)
    a.mistLift=p.y
    if(this.track.id==='transalpina'){
      // The road dips into cold air, leaves the trees and passes through
      // a higher shelf of cloud. The volume itself stays in world space.
      const bank=1-smooth(15,48,p.y)
      const shelf=smooth(62,95,p.y)*(1-smooth(111,153,p.y))
      const air=bank+.74*shelf
      a.mistLift=0
      a.inversion=true
      a.opening=1-air
      a.sun=b.sun*(1-.32*air)
      a.bounce=b.bounce+.19*air
      a.environment=b.environment+.043*air
      a.mist=.0174
      a.mistSun=.98+.2*a.opening
      this.scene.environmentIntensity=a.environment
      this.sun.intensity=a.sun
      this.bounce.intensity=a.bounce
      fog.color.lerpColors(this.rainFog,this.afterFog,.24*a.opening)
    }else if(this.track.id==='santa'&&!this.track.layby){
      const o=a.opening=cloudBreak(s)
      const ray=Math.sqrt(o)
      const creek=smooth(696,954,s)*(1-smooth(1082,1357,s))
      const hollow=smooth(1960,2150,s)*(1-smooth(2310,2440,s))
      a.sun=b.sun+o*4.37
      a.bounce=b.bounce-.27*o
      a.environment=b.environment-.114*o
      a.shaft=.042+.047*o
      a.leaf=b.leaf+.076*o
      a.mist=.00123+.0022*creek+.0046*o+.0057*hollow
      a.mistSun=.075+1.62*o
      this.scene.environmentIntensity=a.environment
      fog.color.lerpColors(this.rainFog,this.afterFog,ray*.91)
      fog.density=b.density*(1.-.49*o)
      this.sun.color.lerpColors(this.cold,this.warm,Math.min(1,ray*1.38))
      this.sun.intensity=a.sun
      this.bounce.intensity=a.bounce
      this.bounce.color.lerpColors(this.blue,this.fill,ray)
    }else if(this.track.id==='bicaz'){
      const ravine=smooth(1010,1230,s)*(1-smooth(2710,2950,s))
      const passage=smooth(316,336,s)*(1-smooth(392,411,s))
      a.opening=.54*(1-passage)
      a.mist=(.00046+.00117*ravine)*(1-.97*passage)
      a.mistSun=.89+ravine*.33
    }else if(this.track.id==='vidraru'){
      // The gorge still holds a little of the night's damp. The air over
      // the lake is clear, and no sun reaches into the tunnels.
      const gorge=1-smooth(1500,2560,s),dry=1-.97*coverAt(this.track,s)
      a.opening=.5*dry
      a.mist=(.00024+.00052*gorge)*dry
      a.mistSun=.9
    }else if(this.track.id==='costila'){
      a.opening=.4
      a.mist=.00006
      a.mistSun=.8
    }else if(this.track.id==='apuseni'){
      a.opening=.52
      a.mist=.00079
      a.mistSun=.95
    }else if(this.track.id==='balea'){
      a.mist=.00032
      a.mistSun=.28
    }
    if(b.dynamic)this.front(s,conditions?.plan?conditions:forecastAt(b,seconds))
    return a
  }
  front(s,now){
    const a=this.live,b=this.base,fog=this.scene.fog
    const {rain,snow,wetness,wind,air,drying,ridgeSoak,cloud,fogBank,drift}=now
    const over=cloud*.86+(rain+snow)*.14
    const sunbreak=(1-over)**2
    const valley=this.track.id==='santa',low=b.density>.003
    const clearSun=Math.max(a.sun,valley?4.65:3.98)
    Object.assign(a,{rain,snow,wetness,wind,air,drying,ridgeSoak,cloud,fogBank,drift})
    a.sun=clearSun*(1-.896*over)
    a.bounce=a.bounce*(1-.21*over)+.12*cloud
    a.environment=a.environment*(1-.31*over)
    a.lamps=Math.max(.14,b.lamps*.64)+.86*over
    a.shaft=Math.max(a.shaft,.15)*(1-.96*over)
    a.leaf=a.leaf*(1-.29*over)
    if(valley)a.opening=Math.max(a.opening,sunbreak*.84)
    if(a.inversion)a.mist*=.93+.47*fogBank
    else{
      a.mist=Math.max(.00028,a.mist*(1-.39*sunbreak))+.0056*fogBank
      a.mist*=1-.96*(coverAt(this.track,s))
    }
    a.mistSun=(a.mistSun||.92)*(1-.88*over)
    fog.color.lerp(this.overcast,.61*over)
    // The haze of a winter stage already holds its usual snowfall.
    fog.density=b.density*(1-(low?.64:.23)*sunbreak)+.0023*fogBank+.0013*Math.max(rain,snow-(b.snow||0))
    this.sun.intensity=a.sun
    this.sun.color.lerp(this.sunny,sunbreak*.33).lerp(this.fill,.84*over)
    this.bounce.intensity=a.bounce
    this.bounce.color.lerp(this.dim,.77*over)
    this.scene.environmentIntensity=a.environment
  }
}

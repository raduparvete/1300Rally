import {localWeather,onGlass} from './climate.js'
import {clamp,mix} from './stages.js'
import {smooth} from './surface.js'

// Each road has a repeatable weather window starting at GO. Fronts are
// [arrival, peak, trailing edge, end, intensity]. The cloud shadow arrives
// before the rain. Spray and the road surface respond more slowly.
const windows={
  balea:['Drizzle → Sun → Rain',[[0,5,9,23,.54],[67,90,116,137,.96],[168,183,187,209,.41]]],
  santa:['Rain → Mist → Sun',[[0,9,16,34,.97],[104,124,141,161,.68]]],
  apuseni:['Sun → Rain → Sun',[[14,35,53,75,.93],[137,155,164,188,.55]]],
  bicaz:['Cloud → Rain → Mist',[[18,36,62,81,.78],[118,131,150,184,.59]]],
  dobrogea:['Sun → Squall → Sun',[[17,31,42,58,1],[144,162,165,184,.43]]],
  transalpina:['Fog → Rain → Sun',[[24,45,63,86,.88],[107,120,128,141,.36]]],
  vidraru:['Sun → Shower → Sun',[[27,46,61,82,.86],[139,158,171,193,.62]]],
  costila:['Sun → Cloud and rain → Sun',[[31,52,68,91,.72],[148,166,178,199,.5]]],
  poiana:['Sun → Cold rain → Sun',[[26,44,60,81,.8],[141,158,170,190,.52]]],
  brasov:['Showers → Sun → Rain',[[0,18,33,51,.88],[93,109,129,150,.76],[206,224,237,254,.57]]],
  sighisoara:['Flurries → Heavy snow → Sun',[[0,9,27,48,.5],[71,98,131,158,1],[183,197,205,221,.52]]],
  berca:['Sun → Rain → Cloud',[[12,29,53,72,.97],[117,136,149,178,.68],[223,244,251,274,.41]]]
}
export const forecastLabel=track=>windows[track.id]?.[0]??'Sun → Rain → Sun'
const plans=new WeakMap(),tables=new WeakMap()
const fields=['rain','cloud','fogBank','wetness','drying','ridgeSoak','wind','drift','air','snow']
const stride=fields.length,rate=4
function build(profile,track){
  const fronts=windows[track.id]?.[1]??windows.apuseni[1]
  const cycle=track.circuit?316:258,falling=track.winter?profile.snow:profile.rain
  const days=Array.from({length:Math.floor(1800/cycle)+2},(_,i)=>fronts.map(f=>f.map((n,j)=>j<4?n+cycle*i:n))).flat()
  const data=new Float32Array((1804*rate+1)*stride)
  let water=profile.wetness,ridge=0,draining=0,drift=0,cooling=0,i=0
  for(let n=0;n<data.length;n+=stride){
    const t=n/(rate*stride)
    while(i<days.length-1&&days[i][3]+32<t)i++
    let rain=0,cloud=0,fogBank=0
    for(let j=i;j<days.length&&days[j][0]<t+27;j++){
      const [a,b,c,d,peak]=days[j]
      const rise=a===0?mix(falling,peak,smooth(0,b,t)):peak*smooth(a,b,t)
      rain=Math.max(rain,rise*(1-smooth(c,d,t)))
      cloud=Math.max(cloud,(.67+.33*peak)*smooth(a-19,a+6,t)*(1-smooth(c-2,d+14,t)))
      fogBank=Math.max(fogBank,peak*smooth(a+1,b+3,t)*(1-smooth(d-4,d+32,t)))
    }
    const gust=Math.sin(.94*t+.037*track.length)+.45*Math.sin(2.44*t)
    rain=clamp(rain*(1+.061*gust*smooth(0,7,t)),0,1)
    // Below freezing the same fronts bring snow. It lies where it falls, so
    // the thaw water already on the road neither rises nor dries.
    const snow=track.winter?rain:0
    if(track.winter)rain=0
    const wind=profile.wind+(1.46+.61*gust)*cloud+.73*rain
    if(n){
      const evaporation=(.0041+profile.air*.00022+wind*.0017)*(1-.76*cloud)
      if(!track.winter)water=clamp(water+(rain*(1.12-water)*.179-evaporation*water)/rate,0,1)
      // Thin film on the exposed crown evaporates first. Cut banks, ruts
      // and the crossing above Rânca keep their water between showers.
      ridge=clamp(ridge+(rain*(1.11-ridge)*.136-.047*ridge*(1-.79*cloud))/rate,0,1)
      draining+=((1-cloud)*(1-rain)-draining)*(rain>.05?.45:.037)/rate
      cooling+=(2.3*(rain+snow)+.93*cloud-cooling)*.052/rate
      drift+=wind/rate
    }
    const drying=.79*draining*(1-smooth(.62,.95,water))
    data.set([rain,cloud,fogBank,water,drying,ridge,wind,drift,profile.air-cooling,snow],n)
  }
  return data
}

// Keep the table off the vehicle and its replay snapshots. Sampling is
// independent of frame rate, seeking, time penalties and the grid countdown.
export function raceWeather(track,dynamic=false){
  if(!dynamic)return localWeather(track)
  if(!plans.has(track)){
    const plan=Object.freeze({id:track.id})
    const weather={...localWeather(track),dynamic:true,plan}
    tables.set(plan,build(weather,track))
    plans.set(track,Object.freeze(forecastAt(weather,0)))
  }
  return plans.get(track)
}
export function forecastAt(profile,seconds,out={...profile}){
  if(!profile.plan)return profile
  const data=tables.get(profile.plan)
  const t=clamp(seconds*rate,0,data.length/stride-1)
  const index=Math.min(Math.floor(t),data.length/stride-2)
  for(let j=0;j<stride;j++){
    const n=index*stride+j
    out[fields[j]]=mix(data[n],data[n+stride],t-index)
  }
  return out
}
export function updateConditions(vehicle){
  const c=vehicle.climate
  if(!c?.plan)return
  forecastAt(c,vehicle.elapsed,c)
  vehicle.wiper.rain=onGlass(c)
  for(const wheel of vehicle.tyres)wheel.ambient=c.air
}

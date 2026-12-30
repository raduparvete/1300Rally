import {gorgeBays,laybys,passBays} from '../spectators.js'
import {mix,smooth} from './core.js'

// Graded strips for the timing crew and spectators. Staking out the
// plot once keeps trees, verge growth and scree out of the service area.
export function controlArea(track){
  const half=track.width*.5
  const alpine=track.id==='balea',forest=track.id==='santa'
  const start=track.sample(0),finish=track.sample(track.length)
  const sites=alpine?laybys:track.id==='transalpina'?passBays:track.dam?gorgeBays:[]
  const bays=sites.map(([s,side,,awning],i)=>({...track.sample(s),s,side,awning,
    reach:7.85+.48*Math.cos(i*23),span:7.84+Math.sin(i*37)}))
  function bank(near){
    for(const bay of bays){
      if(near.lateral*bay.side>0&&Math.abs(near.s-bay.s)<26)return bay
    }
  }
  function nearby(x,z){
    for(const bay of bays)if(Math.abs(x-bay.x)<42&&Math.abs(z-bay.z)<42)return true
    return Math.abs(x-start.x)<55&&Math.abs(z-start.z)<55||
      Math.abs(x-finish.x)<55&&Math.abs(z-finish.z)<55
  }
  function extent(near){
    const bay=bank(near)
    if(bay)return Math.max(near.d-half-bay.reach,Math.abs(near.s-bay.s)-bay.span)
    const end=near.s>track.length*.5
    const station=near.s-(end?track.length:0)
    const right=near.lateral>0
    const depth=right?(forest?6.27:6.74):alpine?3.11:forest?4.8:5.86
    const before=end?18:right?23:19
    const after=end?29:right?23:24
    return Math.max(near.d-half-depth,-station-before,station-after)
  }
  function grade(x,z,h,find){
    if(!nearby(x,z))return h
    const road=find(x,z)
    const edge=road.d-half
    if(edge<.72)return h
    const blend=smooth(.72,1.56,edge)*(1-smooth(.03,alpine?7:4,extent(road)))
    // A small rising gravel bench cut into the uphill side of the pass.
    // Blend it back into the stone well beyond the running area.
    const bay=bank(road)
    if(bay){
      const rise=Math.max(0,edge-1.6)
      const shoulder=road.y-.096+.236*rise+.115*Math.sin(road.s*.61+edge*.72)
      // The stallholders pitch on a level cut at the back of the pull-off.
      // Keep the outside lip tied to the road grade through the bend.
      const pad=bay.awning?smooth(1.75,4.1,edge)*(1-smooth(5.48,7.23,Math.abs(road.s-bay.s))):0
      return mix(h,mix(shoulder,bay.y+.47+.024*rise,pad),blend)
    }
    return mix(h,road.y-.099+.008*edge,blend)
  }
  return {nearby,extent,grade,bays}
}

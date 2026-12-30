// Most stages have a single surface. A town stage changes along its length.
// Each section lists [from, to, kind, street]. Every reader asks for the
// surface at a station, so a wheel, its sound and the mesh change together.
export const paved=new Set(['asphalt','setts','cobbles'])

export function surfaceAt(track,s){
  const list=track.sections
  if(!list)return track
  let lo=0,hi=list.length-1
  while(lo<hi){
    const mid=(lo+hi+1)>>1
    if(list[mid][0]<=s)lo=mid
    else hi=mid-1
  }
  return list[lo]
}
export const surfaceKind=(track,s)=>track.sections?surfaceAt(track,s)[2]:track.surface
export const isGravel=(track,s)=>track.sections?surfaceAt(track,s)[2]==='gravel':track.surface==='gravel'
// The car's own grip figures are given for dry asphalt and dry gravel.
export const gripSurface=(track,s)=>isGravel(track,s)?'gravel':'asphalt'
export const streetAt=(track,s)=>track.sections?surfaceAt(track,s)[3]:''

// Gravel spills a little way over the first stones of a paved street. Fade
// the two beds over a car's length instead of leaving a step in the road.
const seam=1.6
export function gravelShare(track,s){
  if(!track.sections)return track.surface==='gravel'?1:0
  const here=isGravel(track,s)?1:0
  for(const edge of track.seams){
    const d=s-edge
    if(d>-seam&&d<seam){
      const t=.5+d/(2*seam),blend=t*t*(3-2*t)
      return isGravel(track,edge+seam)?blend:1-blend
    }
  }
  return here
}
export function seams(sections){
  return sections.slice(1).filter((p,i)=>(p[2]==='gravel')!==(sections[i][2]==='gravel')).map(p=>p[0])
}

const names={asphalt:'Asphalt',gravel:'Gravel'}
export function surfaceName(track){
  if(!track.sections)return names[track.surface]
  return track.winter?'Snow, gravel, cobbles':'Gravel and paving'
}

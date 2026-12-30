import {readFileSync} from 'node:fs'
import {openTiff} from '../sighisoara/tiff.mjs'
// The valley in metres: x east, z south. The west end of the dam is the
// origin of the survey. It is moved so that the 9.2 km height grid used by
// every stage reaches well up the lake.
const R=6371008.8,rad=Math.PI/180,lat0=45.3663,lon0=24.6298
export const shift=[-30,-464]
const east=R*rad*Math.cos(lat0*rad),north=R*rad
export const toLocal=p=>[(p.lon-lon0)*east+shift[0],-(p.lat-lat0)*north+shift[1]]
export const toWorld=(x,z)=>({lon:lon0+(x-shift[0])/east,lat:lat0-(z-shift[1])/north})
export const elements=(dir,name)=>JSON.parse(readFileSync(`${dir}/osm/${name}.json`)).elements
export function heights(dir){
  const dem=openTiff(dir+'/dem/n45e024.tif')
  return (x,z)=>{const p=toWorld(x,z);return dem.sample(p.lon,p.lat)}
}
// Published figures: full lake 830 m above sea level, a dam 166 m high.
export const waterLevel=830,crest=834.5,foot=crest-166
export const lakeId=519227097,riverIds=[130882261,418090428],streamId=289523630

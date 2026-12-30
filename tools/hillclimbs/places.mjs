import {readFileSync} from 'node:fs'
import {openTiff} from '../sighisoara/tiff.mjs'
// The two hillclimb courses on the map. A place has its own metre grid:
// x east, z south, with the origin moved so that the 9.2 km height grid
// used by every stage has the course in its middle.
const R=6371008.8,rad=Math.PI/180

// Courses are chains of OpenStreetMap ways in driving order. A way may be
// joined at its middle: `to` and `from` name the way it meets there.
export const places={
  costila:{
    lat:45.40658,lon:25.47158,shift:[-480,-40],name:'Coștila',
    // Up from the Babele cable car, past the chalet, Babele and the Sphinx on
    // the tracks that lead there, then the service road of the relay station
    // and the yard around it.
    ways:[518597250,226886490,691594337,691594338,71500783,518336182,242312880,242389724,
      {id:691582075,to:691594340},{id:691594340,from:691582075},242389714,242391136,86260880,242389721,230823904],
    start:[45.404740,25.473397],finish:[45.42762,25.48399],
    // Gravel over open rock: it follows the ground closely.
    tightest:11.5,trees:false,follow:9e4,climb:[-.115,.155],waves:[.16,31,.05,11.7],
    grade:v=>v
  },
  poiana:{
    lat:45.64757,lon:25.58462,shift:[965,-1704],name:'Poiana',
    // The championship course on the DN1E: Șirul Livezii, Calea Poienii,
    // Strada Stejerișului and on into the forest.
    ways:[361364496,694476740,23362417,855939145,855939146,855939147,23362422,855939148,23362419,855939150,694476749,1184479297,
      1526333633,1526333631,694476750,361364489,1084985166,361364491,694476755,361418350],
    start:[45.64757,25.58462],finish:[45.632417,25.559767],
    tightest:13,trees:true,follow:4e6,climb:[-.05,.085],waves:[.1,37,.04,13.1]
  }
}
export function frame(id){
  const p=places[id],east=R*rad*Math.cos(p.lat*rad),north=R*rad,[sx,sz]=p.shift
  return {...p,
    toLocal:q=>[(q.lon-p.lon)*east+sx,-(q.lat-p.lat)*north+sz],
    toWorld:(x,z)=>({lon:p.lon+(x-sx)/east,lat:p.lat-(z-sz)/north})}
}
export const elements=(dir,id,name)=>JSON.parse(readFileSync(`${dir}/${id}/${name}.json`)).elements
export function heights(dir,at){
  const dem=openTiff(dir+'/dem/n45e025.tif')
  return (x,z)=>{const p=at.toWorld(x,z);return dem.sample(p.lon,p.lat)}
}

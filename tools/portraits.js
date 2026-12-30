// Look at the loading screen without loading a stage.
//   portraits.html
//   await portraits.show('sport','')          a car, by its id, and paint
//   await portraits.parts()                   the pictures it is made of
//   await portraits.speed()                   milliseconds for each picture
import {RallyRenderer} from '../src/render.js'
import {raceCars} from '../src/carGroups.js'
import {inLivery} from '../src/cars/index.js'
import {takePortrait} from '../src/carPortrait.js'
import {loadingDrive,fetchRoad} from '../src/loadingDrive.js'

const ui=document.getElementById('ui')
const view=new RallyRenderer(document.getElementById('view'))
let shot,took
async function show(id=raceCars[0].id,paint='',weather='',settle=600){
  let car=raceCars.find(c=>c.id===id)
  if(paint)car=inLivery(car,paint)
  await view.setCar(car)
  await view.cover()
  view.drawCover(0)
  if(settle)await new Promise(r=>setTimeout(r,settle))
  const began=performance.now()
  shot=takePortrait(view,mark=>console.log(mark,Math.round(performance.now()-began)))
  took=Math.round(performance.now()-began)
  ui.innerHTML=`<section class="loading"><h2>Transfăgărășan</h2><div class="loadingBar"><i style="transform:scaleX(.4)"></i></div><p>Loading SS 01 · 3.30 km · asphalt</p></section>`
  ui.prepend(loadingDrive().show(shot,weather))
  await fetchRoad(weather==='snow')
  return {car:car.id,took,size:shot&&[shot.body.width,shot.body.height]}
}
function parts(){
  const sheet=document.createElement('div')
  sheet.style.cssText='position:fixed;inset:0;background:#6b7a88;display:flex;flex-wrap:wrap;gap:8px;align-content:start'
  for(const o of [shot.body,shot.arch,...shot.wheels.map(w=>w.picture),shot.mirrored]){
    const c=document.createElement('canvas')
    c.width=o.width;c.height=o.height
    c.getContext('2d').drawImage(o,0,0)
    c.style.width=o.width/2+'px'
    sheet.append(c)
  }
  ui.replaceChildren(sheet)
  return shot.wheels.map(({x,y,radius})=>[x,y,radius])
}
window.portraits={show,parts,view,cars:raceCars.map(c=>c.id),get shot(){return shot}}

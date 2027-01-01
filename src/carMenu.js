import {carGroups,groupOf,carLabel,carTitle} from './carGroups.js'
import {powerText,engineSize} from './power.js'
import {tr} from './language.js'
import {icon,flag,badge} from './icons.js'

// The three lists, here and in the garage. The tabs change the list, the
// rows change the car.
export function carLists(car){
  const group=groupOf(car)
  return `<nav class="carGroups" aria-label="${tr('Category')}">${carGroups.map(g=>
      `<button data-act="group:${g.id}" aria-pressed="${g===group}">${g.name}</button>`).join('')}</nav><nav class="carPicker" aria-label="${tr('Car')}">${group.cars.map(c=>
      `<button data-act="model:${c.id}" aria-pressed="${c.id===car.id}">${carLabel(c)}<small>${powerText(c)}</small></button>`).join('')}</nav>`
}
// The line above the name: what a Battle car was built from, or the paint.
export const carLine=car=>car.battle?car.name:car.livery.family?tr(car.era)+' · '+car.livery.name:car.engineCode||car.livery.name
export const carFigures=car=>[[car.electric?'Motor':'Engine',engineSize(car)],['Power',powerText(car)],['Drive',tr(car.layout)],['Gearbox',tr(car.gears)],['With crew',car.weight]]
  .map(([name,value])=>`<span><small>${tr(name)}</small>${value}</span>`).join('')
const sheet=car=>`<span>${flag} <b>#${car.number}</b> ${carLine(car)}</span><h2>${carTitle(car)}</h2>
      <div class="garageStats">${carFigures(car)}</div>`

export function carScreen(car,full){
  return `<section class="carPage">
    <header>${badge}<h2>${tr('Choose a car')}</h2><p>${tr(full?'Full rally':'Time trial')}</p></header>
    <div class="carLists">${carLists(car)}</div>
    <div class="carSheet" aria-live="polite">${sheet(car)}</div>
    <button class="gold" data-act="stages"><span>${tr('Choose a stage')} ${icon('go')}</span></button>
  </section>`
}
// Another car or paint. Only the figures change, so nothing slides in again.
export function showCar(ui,car){
  ui.querySelector('.carLists').innerHTML=carLists(car)
  ui.querySelector('.carSheet').innerHTML=sheet(car)
}

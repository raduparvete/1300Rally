import {rallyCars as cars} from './cars/index.js'
import {battleCars} from './battle/cars.js'

// The three lists of the car screen and the garage. Belonging to one is only a
// label. The field `wild` of a car also selects its bodywork, its exhaust and
// its brakes, so the 1304 R and Hipster stand among the wild cars without it.
const guests=new Set(['1304-r','hipster'])
const wild=car=>!!car.wild||guests.has(car.id)
// These names stay English in Romanian too, as the owner wants.
export const carGroups=[
  {id:'legacy',name:'Legacy',cars:cars.filter(c=>!wild(c))},
  {id:'battle',name:'Battle',cars:battleCars},
  {id:'wild',name:'Wild',cars:cars.filter(wild)}
]
export const raceCars=carGroups.flatMap(group=>group.cars)
export const groupOf=car=>carGroups.find(group=>group.cars.some(c=>c.id===car.id))??carGroups[0]
// The short name in a list, and the full one on a heading.
export const carLabel=car=>car.battleName??car.trim
export const carTitle=car=>car.battleName??car.name
// One step to the next car of the same list, or to the next list.
export function stepCar(car,step){
  const list=groupOf(car).cars
  return list[(list.findIndex(c=>c.id===car.id)+step+list.length)%list.length]
}
export const stepGroup=(group,step)=>carGroups[(carGroups.indexOf(group)+step+carGroups.length)%carGroups.length]

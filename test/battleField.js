import {lineUp} from '../src/battle/race.js'

// Opponents are drawn from every Battle car, so a new model changes who a seed
// brings to the grid. A recorded incident needs the field it was recorded with:
// this finds a seed that lines those numbers up behind the car, in this order.
export function seedFor(car,numbers){
  const rivals=numbers.split(' ')
  for(let seed=1;seed<1e6;seed++){
    const field=lineUp(car,seed)
    if(rivals.every((n,i)=>field[i+1].number===n))return seed
  }
  throw new Error('No seed lines up '+numbers+' behind '+car.number)
}

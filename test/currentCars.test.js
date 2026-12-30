import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {stages} from '../src/stages.js'
import {cars} from '../src/cars/index.js'
import {trace} from './unchangedStages.test.js'

// Recorded on 29 December 2026, before the tuned cars were added. They are
// derived from these ten, which must keep driving exactly the same way.
// A deliberate change to one of the ten needs a new recording:
//   node test/currentCars.test.js --record
const file=new URL('./currentCars.json',import.meta.url)
const ids=['1300-17','1300-r100','1300-807','1300-break','1410-sport','1100-s','1304-4x4','1304-r','logan','logan-cupa']
const roads=['balea','bicaz',stages.find(t=>t.winter).id]
const drive=id=>Object.fromEntries(roads.map(road=>[road,
  trace(stages.find(t=>t.id===road),cars.find(c=>c.id===id).dynamics)]))

if(process.argv.includes('--record')){
  const {writeFileSync}=await import('node:fs')
  writeFileSync(file,'{\n'+ids.map(id=>JSON.stringify(id)+':'+JSON.stringify(drive(id))).join(',\n')+'\n}\n')
}
const recorded=JSON.parse(readFileSync(file))

test('the ten current cars come first in the garage',()=>
  assert.deepEqual(cars.slice(0,10).map(c=>c.id),ids))

for(const id of ids)test(`${id} drives as it did before the tuned cars`,()=>{
  const now=drive(id)
  for(const road of roads)now[road].forEach((row,i)=>row.forEach((x,j)=>{
    const then=recorded[id][road][i][j]
    assert.ok(Math.abs(x-then)<=1e-9*Math.max(1,Math.abs(then)),
      `${id} on ${road} after ${5*(i+1)} s: value ${j} was ${then}, now ${x}`)
  }))
})

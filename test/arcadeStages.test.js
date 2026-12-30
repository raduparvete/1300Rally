import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {stages} from '../src/stages.js'
import {cars} from '../src/cars/index.js'
import {driveStage} from '../tools/pilot.js'

test('the five Arcade files drive every stage',()=>{
  const driven=[1,2,3,4,5].flatMap(n=>[...readFileSync(new URL(`./arcadeStages${n}.test.js`,import.meta.url),'utf8').matchAll(/'(\w+)'/g)].map(m=>m[1]))
  assert.deepEqual(driven.sort(),stages.map(t=>t.id).sort())
})

test('the same driver is in trouble on the snow of Sighișoara in Simulation, which stays as hard as it was',()=>{
  const run=driveStage(stages.find(t=>t.winter),cars[0].dynamics,{reaction:.32,limit:200})
  assert.ok(run.resets>=3,`only ${run.resets} resets`)
})

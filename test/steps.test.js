import test from 'node:test'
import assert from 'node:assert/strict'
import {whole,inSteps,Pace} from '../src/steps.js'

function* tower(log,height){
  for(let i=0;i<height;i++){log.push(i);yield}
  return log.length
}

test('work in steps ends with the same result as work in one go',async()=>{
  const once=[],paced=[]
  assert.equal(whole(tower)(once,40),40)
  assert.equal(await inSteps(tower(paced,40),new Pace(0)),40)
  assert.deepEqual(paced,once)
})

test('long work rests along the way, short work does not wait',async()=>{
  class Counted extends Pace {
    rests=0
    async rest(){this.rests++;await super.rest()}
  }
  const quick=new Counted(Infinity),slow=new Counted(0)
  await inSteps(tower([],30),quick)
  await inSteps(tower([],30),slow)
  assert.equal(quick.rests,0)
  assert.equal(slow.rests,30)
})

test('an error inside a step reaches the caller',async()=>{
  function* broken(){yield;throw Error('no road')}
  await assert.rejects(inSteps(broken(),new Pace(0)),/no road/)
})

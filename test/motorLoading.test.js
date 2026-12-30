import test from 'node:test'
import assert from 'node:assert/strict'

// Stand-ins for the browser's audio thread. The recordings are left out.
async function load(protocol,refuses){
  const tried=[],warned=[],before={}
  const stand={
    location:{protocol},
    AudioWorkletNode:class{constructor(ctx,name){tried.push(name)}}
  }
  for(const k of Object.keys(stand)){before[k]=Object.getOwnPropertyDescriptor(globalThis,k);Object.defineProperty(globalThis,k,{value:stand[k],configurable:true,writable:true})}
  const warn=console.warn;console.warn=(...m)=>warned.push(m.join(' '))
  try{
    const {loadMotor}=await import('../src/motorSound.js')
    const ctx={audioWorklet:{addModule:async url=>{const kind=url.split(':')[0];tried.push(kind);if(refuses.includes(kind))throw new Error('refused '+kind)}}}
    return {ready:await loadMotor(ctx,async()=>({})),tried,warned}
  }finally{
    console.warn=warn
    for(const k of Object.keys(stand))before[k]?Object.defineProperty(globalThis,k,before[k]):delete globalThis[k]
  }
}

test('the engine player loads from a web server, from disk and from the offline file on a web server',async()=>{
  const site=await load('https:',['data']),disk=await load('file:',['blob']),served=await load('http:',['blob'])
  assert.deepEqual(site,{ready:true,tried:['blob','rally-shelf'],warned:[]})
  assert.deepEqual(disk,{ready:true,tried:['data','rally-shelf'],warned:[]})
  assert.deepEqual(served,{ready:true,tried:['blob','data','rally-shelf'],warned:[]})
})

test('a browser that refuses both gets the recorded loops',async()=>{
  const {ready,warned}=await load('https:',['blob','data'])
  assert.equal(ready,false)
  assert.equal(warned.length,1)
})

import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,existsSync} from 'node:fs'
import {loadingScreen} from '../src/menus.js'
import {loadingBattle} from '../src/battle/menu.js'
import {nextMark,loadingProgress} from '../src/loadingDrive.js'
import {roadStrips,shrink} from '../src/roadCamera.js'
import {stages} from '../src/stages.js'
import {cars} from '../src/cars/index.js'

const read=file=>readFileSync(new URL('../'+file,import.meta.url),'utf8')

test('every loading screen names what is loading and has a bar that can be moved',()=>{
  for(const [i,t] of stages.entries())assert.match(loadingScreen(t,i,cars[0]),new RegExp(t.name))
  for(const html of [loadingScreen(stages[0],0,cars[0]),loadingScreen(null,0,cars[0]),loadingBattle()]){
    assert.match(html,/<div class="loadingBar"><i><\/i><\/div>/)
    assert.match(html,/role="status"/)
  }
})

test('the bar follows finished work, only ever forwards, and stays behind the next mark',()=>{
  const bar={style:{},offsetWidth:1},before=globalThis.getComputedStyle
  const at=()=>Number(/scaleX\(([\d.]+)\)/.exec(bar.style.transform)[1])
  // A browser would answer with the place that the bar has reached.
  globalThis.getComputedStyle=()=>({transform:bar.style.transform?`matrix(${at()}, 0, 0, 1, 0, 0)`:'none'})
  try{
    const progress=loadingProgress({querySelector:()=>bar})
    let last=at()
    assert.ok(last>0&&last<nextMark(0))
    for(const share of [.3,.51,.4,.585,.76,.8,.82,.86,.95,.97]){
      progress(share)
      assert.ok(at()>=last,`back from ${last} to ${at()}`)
      assert.ok(at()<1)
      if(share>.4)assert.ok(at()<nextMark(share))
      last=at()
    }
    progress(1)
    assert.equal(at(),1)
    // A bar that has left the page is no reason to stop the loading.
    loadingProgress({querySelector:()=>null})(.5)
  }finally{globalThis.getComputedStyle=before}
})

test('the marks of a stage come in the order of its work and end at one',()=>{
  const source=read('src/render.js'),from=source.indexOf('  async race(')
  const race=source.slice(from,source.indexOf('\n  }\n',from))
  const marks=[...race.matchAll(/\bat\((1|\.\d+)\)/g)].map(m=>Number(m[1]))
  assert.deepEqual(marks,[...marks].sort((a,b)=>a-b))
  assert.equal(marks.at(-1),1)
  const world=[...read('src/world/index.js').matchAll(/^  at\((\.\d+)\);$/gm)].map(m=>Number(m[1]))
  assert.equal(world.length,3)
  assert.deepEqual(world,[...world].sort((a,b)=>a-b))
})

test('the night road is there for both seasons and repeats without a seam in time',()=>{
  const source=read('src/loadingDrive.js')
  const files=[...source.matchAll(/'(\/loading\/[^']+)'/g)].map(m=>m[1])
  assert.equal(files.length,2*Object.keys(roadStrips).length)
  for(const file of files)assert.ok(existsSync(new URL('../public'+file,import.meta.url)),file)
  // What is further away is smaller and so passes more slowly.
  const pace=Object.values(roadStrips).map(({at})=>shrink(at))
  assert.deepEqual(pace,[...pace].sort((a,b)=>a-b))
})

test('only movements that a browser can carry on by itself are used while loading',()=>{
  const css=read('src/loading.css')
  for(const [,,body] of css.matchAll(/@keyframes (\w+)\{((?:[^{}]*\{[^{}]*\})*)\}/g))
    for(const [,rules] of body.matchAll(/\{([^{}]*)\}/g))assert.match(rules,/^transform:[^;]*;?$/)
  assert.match(css,/prefers-reduced-motion:reduce\)\{\.drive \*\{animation:none!important\}/)
})

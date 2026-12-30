import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {before,mainMenu,menuRow,onTitle,steps} from '../src/menuFlow.js'
import {carScreen} from '../src/carMenu.js'
import {carGroups,raceCars,carTitle} from '../src/carGroups.js'
import {controlsFooter,garageScreen,home,stagesScreen} from '../src/menus.js'
import {setupScreen} from '../src/setupMenu.js'
import {stages} from '../src/stages.js'

const main=readFileSync(new URL('../src/main.js',import.meta.url),'utf8')
const acts=html=>[...html.matchAll(/data-act="([^"]+)"/g)].map(m=>m[1])
test('driving mode, main menu, car, stage and setup follow each other, and Esc goes back the same way',()=>{
  assert.deepEqual(steps,['mode','home','cars','stages','setup'])
  assert.deepEqual(['setup','stages','cars','home','mode'].map(before),['stages','cars','home','mode',undefined])
  for(const act of ['trial','rally'])assert.match(main,new RegExp(`case '${act}':carMenu\\(${act==='rally'}\\)`))
  const car=raceCars[0]
  assert.ok(acts(carScreen(car,false)).includes('stages'))
  assert.ok(acts(stagesScreen(false,{},car)).includes('start'))
  assert.match(main,/case 'start':case 'setup':openSetup\(\)/)
  assert.ok(acts(setupScreen({car,track:stages[0],index:0,go:'stages'})).includes('drive'))
})
test('leaving a screen selects the row of the main menu that opened it',()=>{
  const rows=[...home(raceCars[0]).matchAll(/data-act="(.*?)" data-option/g)].map(m=>m[1])
  assert.deepEqual(rows,mainMenu)
  assert.equal(rows[menuRow('garage')],'garage')
  assert.equal(rows[menuRow('settings')],'settings')
  assert.equal(rows[menuRow('battle')],'battle')
  assert.equal(rows[menuRow('cars',true)],'rally')
  assert.equal(rows[menuRow('cars')],'trial')
})
test('the first three screens share the live picture of the car',()=>{
  assert.deepEqual(steps.filter(onTitle),['mode','home','cars'])
  const css=readFileSync(new URL('../src/title.css',import.meta.url),'utf8')
  assert.equal((css.match(/\[data-screen=mode\]/g)).length,(css.match(/\[data-screen=cars\]/g)).length)
})
test('the car screen and the garage show the list of the chosen car, with HP and never PS',()=>{
  for(const car of raceCars)for(const html of [carScreen(car,false),carScreen(car,true),garageScreen(car)]){
    const group=carGroups.find(g=>g.cars.includes(car))
    assert.ok(!/undefined|NaN|null/.test(html),car.id)
    assert.ok(!/\bPS\b/.test(html))
    assert.deepEqual(acts(html).filter(a=>a.startsWith('group:')),['group:legacy','group:battle','group:wild'])
    assert.deepEqual(acts(html).filter(a=>a.startsWith('model:')),group.cars.map(c=>'model:'+c.id))
    assert.ok(html.includes(`data-act="group:${group.id}" aria-pressed="true"`))
    assert.ok(html.includes(`data-act="model:${car.id}" aria-pressed="true"`))
    assert.ok(html.includes(`<h2>${carTitle(car)}</h2>`))
  }
  assert.match(controlsFooter('cars',false,raceCars[0]),/Category[\s\S]*Car[\s\S]*Stage[\s\S]*Previous livery/)
})

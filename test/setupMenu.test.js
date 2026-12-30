import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {cars,inLivery} from '../src/cars/index.js'
import {stages} from '../src/stages.js'
import {rowKeys,setupScreen,setupChoice,setupHelp,showSetup,starts} from '../src/setupMenu.js'
import {controlsFooter} from '../src/menus.js'
import {cleanSetup,gripOn,limits,presetOf,presets,setupKeys,stockSetup,tune,tuneValue,withPreset} from '../src/setup.js'
import {stockTyre,treadLook,tyreKeys} from '../src/tyreSets.js'
import {SetupBench} from '../src/setupBench.js'

const winter=stages.find(t=>t.winter),base=cars[0].dynamics
test('the setup screen offers every tyre, ready-made setting and figure for all cars and stages',()=>{
  const source=readFileSync(new URL('../src/main.js',import.meta.url),'utf8')
  // Every way of opening the screen that the game uses has a start button.
  const used=[...source.match(/const go=from.+/)[0].matchAll(/'(\w+)'/g)].map(m=>m[1])
  for(const go of used)if(go!=='stages'&&go!=='pause')assert.ok(starts[go],go)
  for(const base of cars)for(const [index,track] of stages.entries()){
    const car=inLivery(base,base.liveries[0].id)
    for(const go of Object.keys(starts)){
      const html=setupScreen({car,track,index,go})
      assert.ok(!/undefined|NaN|null/.test(html),go+' on '+track.name)
      assert.ok(html.includes(starts[go])&&html.includes(track.name)&&html.includes(car.name))
      const rows=[...html.matchAll(/data-option class="[^"]+" data-tune="([^"]+)"/g)].map(m=>m[1])
      assert.deepEqual(rows,rowKeys)
      for(const set of tyreKeys)assert.ok(html.includes(`data-act="tyres:${set}"`))
      for(const name of Object.keys(presets))assert.ok(html.includes(`data-act="preset:${name}"`))
      for(const key of rowKeys.slice(2))assert.ok(html.includes(`data-act="less:${key}"`)&&html.includes(`data-act="more:${key}"`))
    }
    for(const key of rowKeys)assert.ok(setupHelp(stockSetup(track),key,track).length>20)
    assert.match(setupHelp(stockSetup(track),'tyres',track),/Standard for this stage/)
  }
  for(const pad of [false,true])assert.ok(controlsFooter('setup',false,cars[0],false,pad).includes('data-act="standard"'))
})

test('the results screen names the setup saved for the next stage',()=>{
  const [first]=stages
  assert.match(setupChoice(stockSetup(first)),/setupChoice[\s\S]*Road tyres<\/span><strong>Standard</)
  assert.match(setupChoice(withPreset({...stockSetup(first),tyres:'studded'},'snow',first)),/Studded tyres<\/span><strong>Snow</)
  assert.match(setupChoice(cleanSetup({tyres:'gravel',height:5},first)),/Gravel tyres<\/span><strong>Custom</)
})
test('weather and co-driver stand below the suspension, and the weather of a stage under way stays',()=>{
  const track=stages[0],car=inLivery(cars[0],cars[0].liveries[0].id)
  const html=setupScreen({car,track,index:0,go:'stages'})
  assert.match(html,/Dynamic weather[\s\S]*Co-driver<small>Romanian only for now/)
  assert.deepEqual(rowKeys.slice(-2),['weather','copilot'])
  const nodes={}
  const node=()=>({textContent:'',names:new Set(),parts:{},querySelector(s){return this.parts[s]??=node()},
    classList:{toggle(name,on){this.on={...this.on,[name]:on}}}})
  const ui={querySelector:s=>nodes[s]??=node(),querySelectorAll:()=>[]}
  const show=(key,run)=>showSetup(ui,{car,track,setup:stockSetup(track),key,run})
  show('weather',{weather:true,copilot:false})
  assert.equal(nodes['[data-tune="weather"]'].parts.b.textContent,'On')
  assert.equal(nodes['[data-tune="copilot"]'].parts.b.textContent,'Off')
  assert.equal(nodes['[data-tune="weather"]'].classList.on.missing,false)
  assert.match(nodes['.setupHelp'].textContent,/best times/)
  show('weather',{weather:true,copilot:false,fixed:true})
  assert.equal(nodes['[data-tune="weather"]'].classList.on.missing,true)
  assert.match(nodes['.setupHelp'].textContent,/until this stage is over/)
  show('copilot',{copilot:true})
  assert.match(nodes['.setupHelp'].textContent,/Romanian only for now/)
})

test('each press moves one row by one step and stops at its limit',()=>{
  let setup=stockSetup(winter)
  const seen=new Set()
  for(let i=0;i<tyreKeys.length;i++){seen.add(setup.tyres);setup=tune(setup,'tyres',1,winter,base)}
  assert.equal(seen.size,tyreKeys.length)
  assert.deepEqual(setup,stockSetup(winter))
  for(let i=0;i<Object.keys(presets).length;i++)setup=tune(setup,'preset',1,winter,base)
  assert.deepEqual(setup,stockSetup(winter))
  // Going back from a custom setup lands on the last one, forward on the first.
  const custom=tune(setup,'height',1,winter,base)
  assert.equal(custom.height,limits.height[2])
  assert.equal(presetOf(custom),undefined)
  assert.equal(presetOf(tune(custom,'preset',1,winter,base)),'standard')
  assert.equal(presetOf(tune(custom,'preset',-1,winter,base)),'snow')
  for(const key of setupKeys.slice(2)){
    let low=setup,high=setup
    for(let i=0;i<60;i++){low=tune(low,key,-1,winter,base);high=tune(high,key,1,winter,base)}
    const [name,axle]=key.split(':'),read=s=>axle===undefined?s[name]:s[name][axle]
    assert.deepEqual([read(low),read(high)],limits[name].slice(0,2))
    const others=JSON.stringify({...high,[name]:0})
    if(axle===undefined)assert.equal(others,JSON.stringify({...setup,[name]:0}))
    else assert.equal(high[name][1-axle],setup[name][1-axle])
  }
  assert.equal(tuneValue({...setup,height:-15},'height',base),'−15 mm')
  assert.equal(tuneValue({...setup,bar:[0,100]},'bar:0',base),'Off')
})

test('a car without a rear anti-roll bar says so and leaves the row alone',()=>{
  const bare=cars.filter(c=>c.dynamics.suspension&&!c.dynamics.suspension.rear.bar)
  assert.ok(bare.some(c=>c.id==='1100-s'))
  for(const car of bare){
    const setup=stockSetup(winter)
    assert.equal(tuneValue(setup,'bar:1',car.dynamics),'Not fitted')
    assert.deepEqual(tune(setup,'bar:1',1,winter,car.dynamics),setup)
    assert.notDeepEqual(tune(setup,'bar:0',1,winter,car.dynamics),setup)
  }
})

test('the grip table shows no set of tyres that wins everywhere in winter',()=>{
  for(const car of cars){
    const table=Object.fromEntries(tyreKeys.map(set=>[set,gripOn(car.dynamics,winter,set).map(row=>row[1])]))
    const best=gripOn(car.dynamics,winter,'snow').map((_,i)=>tyreKeys.reduce((a,b)=>table[b][i]>table[a][i]?b:a))
    assert.ok(new Set(best).size>=3,car.id+' '+best)
    for(const row of Object.values(table).flat())assert.ok(row>.05&&row<1)
    for(const track of stages.filter(t=>!t.winter)){
      const usual=gripOn(car.dynamics,track,stockTyre(track))
      assert.ok(Math.abs(usual[0][1]-(track.surface==='gravel'?car.dynamics.gravel:car.dynamics.asphalt))<1e-9)
    }
  }
})

test('only the usual tyre of a dry stage keeps the works tread',()=>{
  for(const track of stages)for(const set of tyreKeys)
    assert.equal(treadLook(track,set),!track.winter&&set===stockTyre(track)?'works':set)
})

test('the workshop car winds up to a new ride height and settles after a push',()=>{
  const bench=new SetupBench(cars[0]),run=(seconds,seen=()=>{})=>{
    let state
    for(let i=0;i<seconds*60;i++)seen(state=bench.update(1/60,false))
    return state
  }
  bench.fit(stockSetup(winter),winter)
  assert.ok(Math.abs(run(1).heave)<.004)
  const high=tune(stockSetup(winter),'height',1,winter,base)
  high.height=45
  bench.fit(high,winter,'height')
  const heights=[]
  run(.5,s=>heights.push(s.heave))
  assert.ok(heights[0]<.012,'the body jumped to '+heights[0])
  assert.ok(Math.abs(run(2).heave-.045)<.004)
  // Soft shock absorbers let the body bounce for longer.
  const swing=percent=>{
    bench.fit({...stockSetup(winter),damper:[percent,percent]},winter,'damper:0')
    run(3)
    bench.push(-.6,0)
    let sum=0
    run(1.5,s=>sum+=Math.abs(s.heave))
    return sum
  }
  assert.ok(swing(60)>swing(160)*1.04)
})
test('no controller button has two meanings on one screen',()=>{
  for(const kind of ['home','garage','stages','setup','settings','battle','podium','pause','results'])
    for(const full of [false,true])for(const retired of [false,true]){
      const caps=[...controlsFooter(kind,full,cars[0],retired,true).matchAll(/<kbd class="pad(?:Face|Button)">([^<]+)</g)].map(m=>m[1])
      assert.equal(new Set(caps).size,caps.length,`${kind}: ${caps.join(' ')}`)
    }
  const hint=controlsFooter('setup',false,cars[0],false,true)
  assert.match(hint,/data-act="controls"><kbd class="padButton">View</)
  assert.match(hint,/data-act="standard"[^>]*><kbd class="padFace">X</)
})
test('a damaged save never fits a tyre that does not exist',()=>{
  const track=stages.find(t=>t.winter)
  for(const tyres of [['studded'],{},7,null,'toString','__proto__',''])assert.equal(cleanSetup({tyres},track).tyres,'snow',JSON.stringify(tyres))
  assert.equal(cleanSetup({tyres:'studded'},track).tyres,'studded')
})

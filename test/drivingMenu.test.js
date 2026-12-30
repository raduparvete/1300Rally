import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {cars,inLivery} from '../src/cars/index.js'
import {stages} from '../src/stages.js'
import {Vehicle} from '../src/physics.js'
import {arcade,fitArcade} from '../src/arcade.js'
import {drivingModes,modeScreen,modeTable,drivingControl,startMode,rowsOf} from '../src/drivingMenu.js'
import {controlsFooter,controlsScreen,stagesScreen,resultsScreen,previewStage} from '../src/menus.js'
import {showSetup} from '../src/setupMenu.js'
import {stockSetup} from '../src/setup.js'
import {Controls} from '../src/controls.js'
import {setLanguage} from '../src/language.js'
import {battleMenu} from '../src/battle/menu.js'
import {battleTracks} from '../src/battle/tracks.js'
import {battleCars} from '../src/battle/cars.js'

const main=readFileSync(new URL('../src/main.js',import.meta.url),'utf8')
const car=inLivery(cars[0],cars[0].liveries[0].id)
const text=html=>html.replace(/<svg[\s\S]*?<\/svg>/g,'').replace(/<[^>]+>/g,' ').replace(/\s+/g,' ')

test('the game opens with the choice between Arcade and Simulation',()=>{
  assert.match(main,/\naskMode\(\);requestAnimationFrame\(frame\)\s*$/)
  const html=modeScreen()
  assert.deepEqual([...html.matchAll(/data-act="(mode:\w+)" data-option/g)].map(m=>m[1]),['mode:arcade','mode:simulation'])
  assert.match(text(html),/How do you want to drive/)
})

test('both cards list the same aids, and say which device they suit',()=>{
  const [easy,real]=drivingModes
  assert.match(easy.device,/keyboard/)
  assert.match(real.device,/controller/)
  assert.deepEqual(rowsOf(easy).map(r=>r[0]),rowsOf(real).map(r=>r[0]))
  assert.deepEqual(Object.fromEntries(rowsOf(easy)),{ABS:'On','Traction control':'On','Stability control':'On','Steering help':'On',
    Grip:`+${Math.round(arcade.grip*100-100)}%`,Damage:'Dents only'})
  assert.deepEqual(Object.fromEntries(rowsOf(real)),{ABS:'Off','Traction control':'Off','Stability control':'Off','Steering help':'Off',
    Grip:'Realistic',Damage:'Can end a run'})
  // The words come from the figures the car is fitted with.
  assert.equal(easy.aids,fitArcade(cars[0].dynamics).arcade)
  assert.equal(real.aids,undefined)
  for(const mode of drivingModes)for(const [name,value] of rowsOf(mode)){
    assert.ok(text(modeScreen()).includes(name)&&text(modeScreen()).includes(value))
    assert.ok(text(controlsScreen()).includes(name)&&text(controlsScreen()).includes(value),name+' on the controls page')
  }
})

test('the first time the device decides, afterwards the last choice',()=>{
  assert.equal(startMode(undefined,'keyboard'),'arcade')
  assert.equal(startMode(undefined,'arrows'),'arcade')
  assert.equal(startMode(undefined,'pad'),'simulation')
  for(const device of ['keyboard','arrows','pad'])for(const id of ['arcade','simulation'])assert.equal(startMode(id,device),id)
  assert.equal(startMode('nonsense','keyboard'),'arcade')
})

test('the stage list has the switch, and names the mode beside the best time',()=>{
  for(const [id,name] of [['arcade','Arcade'],['simulation','Simulation']]){
    const html=stagesScreen(false,{},car,false,{driving:id})
    assert.match(html,new RegExp(`class="drivingChoice"[^>]*data-act="mode"[^>]*aria-pressed="${id==='arcade'}"[\\s\\S]*<strong>${name}</strong>`))
    assert.match(text(html),new RegExp(`Personal best ${name}`))
    assert.match(text(stagesScreen(true,{},car,false,{driving:id})),new RegExp(`Rally best ${name}`))
  }
  // Without a choice, as in an older save, nothing changes.
  assert.match(text(stagesScreen(false,{},car)),/Personal best Simulation/)
  assert.match(drivingControl(true),/aria-keyshortcuts="D"/)
})

test('the result names Arcade, by the car that was driven and not by the setting',()=>{
  const score={times:[60],sectors:[],reference:[],previousSectors:[],total:60}
  const result=spec=>text(resultsScreen(Object.assign(new Vehicle(stages[0],spec),{elapsed:60}),false,score,0,90))
  assert.match(result(fitArcade(car.dynamics)),/Time trial · Arcade/)
  assert.doesNotMatch(result(car.dynamics),/Arcade/)
})

test('Rally Battle tells a player who chose Arcade that it is driven in Simulation',()=>{
  const options={track:battleTracks[0],car:battleCars[0],difficulty:1}
  assert.match(text(battleMenu(options,{},true)),/Simulation/)
  assert.doesNotMatch(text(battleMenu(options,{})),/Simulation|Arcade/)
})

test('a run takes its mode from the choice, and its times go by the car that drove them',()=>{
  assert.match(main,/easy\(\)\?fitArcade\(/)
  const finish=main.slice(main.indexOf('function finish(){'),main.indexOf('function showResults('))
  assert.equal((finish.match(/settings\.dynamic,aided\)/g)??[]).length,2)
  assert.match(finish,/const v=vehicle[\s\S]*aided=!!v\.spec\.arcade/)
  // Every other look at the stored times names the mode as well.
  for(const call of main.match(/(times|line)Key\([^;]*?settings\.dynamic[^)]*\)?\)/g))assert.match(call,/easy\(\)|aided/,call)
})

test('the footer of the first screen explains the keys and where to change the mode',()=>{
  for(const pad of [false,true]){
    const html=controlsFooter('mode',false,car,false,pad)
    assert.match(text(html),/Select/)
    assert.match(text(html),/stage list/)
  }
})

test('only the opening chooser shows the release and the translated X link',t=>{
  t.after(()=>setLanguage('en'))
  const {version}=JSON.parse(readFileSync(new URL('../package.json',import.meta.url),'utf8'))
  for(const [lang,call] of [['en','Follow me on X @theducuraducu for the latest updates'],['ro','Urmărește-mă pe X @theducuraducu pentru noutăți']]){
    setLanguage(lang)
    for(const pad of [false,true]){
      const footer=controlsFooter('mode',false,car,false,pad)
      const link=footer.match(/<a [^>]+>.*?<\/a>/g)
      assert.equal(link?.length,1)
      assert.match(link[0],/href="https:\/\/x\.com\/theducuraducu" target="_blank" rel="noopener noreferrer"/)
      assert.equal(text(link[0]).trim(),call)
      assert.ok(text(footer).includes('v.'+version.replace(/\.0$/,'')))
      assert.doesNotMatch(controlsFooter('home',false,car,false,pad),/theducuraducu/)
    }
  }
})

test('the setup screen shows the grip the car will have in this mode',()=>{
  const nodes={}
  const ui={querySelector:s=>nodes[s]??={textContent:'',querySelector:()=>({}),classList:{toggle(){}}},querySelectorAll:()=>[]}
  const figures=(track,easy)=>{
    showSetup(ui,{car,track,setup:stockSetup(track),key:'tyres',easy})
    const html=nodes['.gripTable'].innerHTML
    for(const [,share] of html.matchAll(/--(?:grip|usual):([\d.]+)/g))assert.ok(+share<=1,'a bar leaves its track')
    return [...html.matchAll(/<b>([\d.]+)<\/b>/g)].map(m=>+m[1])
  }
  for(const track of stages){
    const real=figures(track,false),easy=figures(track,true)
    assert.equal(easy.length,real.length)
    for(const [i,g] of easy.entries()){
      const times=!track.winter&&i===real.length-1?arcade.verge:arcade.grip
      assert.ok(Math.abs(g-real[i]*times)<.02,`${track.id} ${i}: ${real[i]} to ${g}`)
    }
  }
})

test('a controller chooses on the first screen and switches on the stage list',t=>{
  const events=new EventTarget(),actions=[]
  const pad={index:0,mapping:'standard',axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0}))}
  for(const [key,value] of [['window',events],['navigator',{getGamepads:()=>[pad]}]]){
    const saved=Object.getOwnPropertyDescriptor(globalThis,key)
    Object.defineProperty(globalThis,key,{value,configurable:true})
    t.after(()=>saved?Object.defineProperty(globalThis,key,saved):delete globalThis[key])
  }
  const controls=new Controls(code=>actions.push(code))
  const press=(i,screen)=>{
    actions.length=0
    controls.poll(screen,0)
    pad.buttons[i]={pressed:true,value:1}
    controls.poll(screen,20)
    pad.buttons[i]={pressed:false,value:0}
    controls.poll(screen,40)
    return [...actions]
  }
  assert.deepEqual(press(0,'mode'),['Enter'])
  assert.deepEqual(press(15,'mode'),['ArrowRight'])
  assert.equal(controls.device,'pad')
  assert.deepEqual(press(10,'stages'),['PadL3'])
  // On the road the same button still works the wipers.
  assert.deepEqual(press(10,'race'),['KeyV'])
})

test('each mode is a tip for the player who has that device, on the start screen and the controls page',()=>{
  const cards=modeScreen(),table=modeTable()
  assert.match(cards,/Arcade<[\s\S]*Playing with a keyboard\? This is your best option\.[\s\S]*Simulation<[\s\S]*Playing with a controller\? This is your best option\./)
  assert.match(table,/Choose it if you play with<\/td><td>A keyboard<\/td><td>A controller</)
  assert.doesNotMatch(cards+table,/best with/i)
})

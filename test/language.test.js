import test,{afterEach} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,globSync} from 'node:fs'
import {parseAst} from 'rollup/parseAst'
import {ro} from '../src/ro.js'
import {tr,setLanguage,untranslated,counted,decimal,languages} from '../src/language.js'
import * as menus from '../src/menus.js'
import {raceCars,carGroups,carLabel} from '../src/carGroups.js'
import {inLivery} from '../src/cars/index.js'
import {stages,rallyStages} from '../src/stages.js'
import {Vehicle} from '../src/physics.js'
import {carScreen} from '../src/carMenu.js'
import {modeScreen,modeTable} from '../src/drivingMenu.js'
import {starts,setupScreen,setupChoice,setupHelp,rowKeys} from '../src/setupMenu.js'
import {stockSetup,presets,withPreset,gripOn,tuneValue,setupKeys} from '../src/setup.js'
import {tyreKeys} from '../src/tyreSets.js'
import {itinerary,placeName,roadSurvey} from '../src/itinerary.js'
import {forecastLabel} from '../src/forecast.js'
import {battleMenu,battleFilm,podium,loadingBattle} from '../src/battle/menu.js'
import {battleTracks} from '../src/battle/tracks.js'
import {battleCars} from '../src/battle/cars.js'
import {guideMarkup} from '../src/stageGuide.js'
import {photoScreen,photoFooter} from '../src/photoMenu.js'
import {replayFooter} from '../src/replayMenu.js'
import {compositions,lensSettings,presets as planes} from '../src/still.js'
import {momentText} from '../src/momentText.js'
import {inspection} from '../src/service.js'
import {views} from '../src/drivingViews.js'
import {wiperModes} from '../src/wipers.js'
import {failureInfo} from '../src/boot.js'
import {classify} from '../src/timing.js'

const read=file=>readFileSync(new URL('../'+file,import.meta.url),'utf8')
const sources=globSync('src/**/*.js',{cwd:new URL('..',import.meta.url)}).filter(f=>!/language\.js$|ro\.js$/.test(f))
afterEach(()=>{setLanguage('en');untranslated.clear()})

test('every text in the code has its Romanian, with the same places to fill in',()=>{
  const missing=[]
  let count=0
  for(const file of sources){
    const source=read(file)
    if(!/\btr\(|\bcounted\(/.test(source))continue
    const check=node=>{
      if(!node)return
      if(node.type==='Literal'&&typeof node.value==='string'&&node.value){
        count++
        if(!Object.hasOwn(ro,node.value))missing.push(file+': '+node.value)
      }
      if(node.type==='ConditionalExpression'){check(node.consequent);check(node.alternate)}
      if(node.type==='LogicalExpression'){check(node.left);check(node.right)}
    }
    const walk=node=>{
      if(!node||typeof node!=='object')return
      if(Array.isArray(node))return node.forEach(walk)
      if(node.type==='CallExpression'&&node.callee.name==='tr')check(node.arguments[0])
      if(node.type==='CallExpression'&&node.callee.name==='counted'){check(node.arguments[1]);check(node.arguments[2])}
      for(const key in node)if(typeof node[key]==='object')walk(node[key])
    }
    walk(parseAst(source))
  }
  assert.ok(count>300)
  assert.deepEqual(missing,[])
  const places=text=>(text.match(/\{\w+\}/g)??[]).sort()
  for(const [english,romanian] of Object.entries(ro)){
    assert.deepEqual(places(romanian),places(english),english)
    // The old cedilla letters are not in the fonts and look wrong.
    assert.doesNotMatch(romanian,/[şţŞŢ]/,english)
  }
})

// What the game shows, as pages. Built again for each language.
function pages(){
  const html={},add=(name,text)=>{html[name]=text}
  const car=inLivery(raceCars[0],raceCars[0].liveries[0].id)
  add('mode',modeScreen()+modeTable())
  add('home',menus.home(car)+menus.home(car,true))
  for(const full of [false,true])add('cars '+full,carGroups.map(g=>g.cars.map(c=>carScreen(inLivery(c,c.liveries?.[0].id),full)).join('')).join(''))
  add('garage',raceCars.map(c=>menus.garageScreen(inLivery(c,c.liveries?.[0].id))).join(''))
  for(const full of [false,true])add('stages '+full,menus.stagesScreen(full,{},car,false,{driving:'arcade'}))
  for(const track of [...stages,...battleTracks]){
    if(!track.notes)continue
    add('survey '+track.id,roadSurvey(track)+roadSurvey(track,{rain:1,name:forecastLabel(track)}))
  }
  add('places',stages.map(t=>t.notes.map(n=>'<i>'+placeName(itinerary(t).location(n.s+4))+'</i>').join('')+'<i>'+placeName(itinerary(t).location(0))+'</i>').join(''))
  for(const [index,track] of stages.entries()){
    for(const go in starts)add('setup '+track.id+go,setupScreen({car,track,index,go}))
    const setup=stockSetup(track)
    add('help '+track.id,rowKeys.map(key=>'<p>'+setupHelp(setup,key,track)+'</p><p>'+setupHelp(setup,key,track,true)+'</p>').join(''))
    for(const tyres of tyreKeys)for(const preset in presets)add('choice '+tyres+preset,setupChoice({...withPreset(setup,preset,track),tyres}))
  }
  const usual=Object.fromEntries(menus.settingsRows.map(([key,,values])=>[key,values[0]]))
  add('settings',menus.settingsRows.map(([key,,values])=>values.map(v=>menus.settingsScreen({...usual,[key]:v})).join('')).join(''))
  add('controls',menus.controlsScreen()+menus.controlsScreen(true))
  add('guide',['pad','keys','arrows'].map(d=>guideMarkup(d,'manual')+guideMarkup(d,'automatic',true)).join(''))
  for(const kind of ['mode','home','cars','garage','stages','setup','settings','battle','podium','controls','results','pause'])
    for(const pad of [false,true])for(const full of [false,true])add('footer '+kind+pad+full,menus.controlsFooter(kind,full,car,true,pad))
  add('footers',photoFooter()+replayFooter())
  for(const phase of ['webgl','lost','render','car','lighting','title','stage','garage','texture','file','frame'])
    add('error '+phase,menus.errorScreen(failureInfo(Error('x'),phase),false)+menus.errorScreen(failureInfo(Error('x'),phase),true))
  add('loading',stages.map((t,i)=>menus.loadingScreen(t,i,car)).join('')+menus.loadingScreen(null,0,car)+loadingBattle())
  for(const track of battleTracks)for(const dynamic of [false,true])
    add('battle '+track.id+dynamic,battleCars.map((c,i)=>battleMenu({track,car:c,difficulty:i%3,dynamic},{runs:3,wins:i,lap:61.2})).join(''))
  // A run with every kind of damage, on its way and after the finish.
  const v=new Vehicle(stages[0],car.dynamics)
  add('pause whole',menus.pauseScreen(v.track,true,v)+menus.pauseScreen(v.track,false,v,false))
  Object.assign(v.condition,{radiator:.4,oil:.6,sump:.3,lamps:3,gearbox:.2,screen:.3,rearScreen:.4,exhaust:.2})
  v.condition.corners.forEach((w,i)=>Object.assign(w,[{puncture:.5,hose:.9},{joint:1},{arm:1},{rim:.4,toe:.03}][i]))
  add('pause hurt',menus.pauseScreen(v.track,true,v))
  const past={time:300,splits:[50,50,50,50,50,50]}
  for(const full of [false,true])for(const [i,track] of [stages[0],stages[5]].entries()){
    const run={track,time:43,splits:[14,30],climate:{dynamic:!!i},penalty:5,spec:car.dynamics,condition:v.condition,elapsed:43}
    const score=classify(run,{rally:past},full,i?[43,43,43,43,43,43,43,43]:[43],rallyStages.length,full?[!!i]:null)
    add('results '+full+i,menus.resultsScreen(run,full,score,i?5:0,124))
    for(const kind of ['start','finish'])add('film '+full+i+kind,menus.filmScreen(kind,run,i?5:0,car,score))
  }
  const list=words=>words.map(word=>'<i>'+tr(word)+'</i>').join('')
  add('views',list([...views,'Director',...wiperModes]))
  add('photo',list([...compositions.map(c=>c.name),...lensSettings.map(l=>l.label),...planes,'Focus','Camera','All in focus','Freeze']))
  add('regions',list([...stages,...battleTracks].map(t=>t.region)))
  return html
}
const nodes=html=>html.replace(/<(svg|b class="year")[\s\S]*?<\/(svg|b)>/g,m=>m.startsWith('<svg')?'':m)
  .replace(/(?:aria-label|title|alt)="([^"]*)"/g,'"><i>$1</i><i "').split(/<[^>]*>/)
  .map(t=>t.replace(/&nbsp;/g,' ').replace(/&amp;/g,'&').trim()).filter(Boolean)

test('no screen keeps an English word in Romanian',()=>{
  const english=pages()
  setLanguage('ro')
  const romanian=pages()
  assert.deepEqual([...untranslated],[])
  // Names and signs are the same in both languages, and so are these words.
  const names=new Set(['1300Rally','@theducuraducu','Arcade','Simulation','ABS','Start','Standard','Sector','Interior','Stereo','Club','Expert','Contact','Circuit',
    'English','Română','Contacte','Enter','Esc','Space','Backspace','Shift','D-pad','View','Menu','MSAA 2×','MSAA 4×','TAA','4×4','Raliul Carpaților','K4M RS','bar'])
  for(const group of carGroups)names.add(group.name)
  for(const c of raceCars)for(const n of [carLabel(c),c.name,c.battleName,c.fullName,c.engineCode,c.sign,...(c.liveries??[]).flatMap(l=>[l.name,l.colourName])])if(n)names.add(n)
  for(const t of [...stages,...battleTracks]){names.add(t.name);names.add('Tulcea • Raliul Deltei')}
  const free=[...names].sort((a,b)=>b.length-a.length)
  const left=new Set()
  for(const name in english){
    const a=nodes(english[name]),b=nodes(romanian[name])
    assert.equal(a.length,b.length,name)
    a.forEach((text,i)=>{
      if(text!==b[i])return
      let rest=text
      for(const word of free)rest=rest.split(word).join(' ')
      if(/\p{L}{3}/u.test(rest))left.add(text)
    })
  }
  assert.deepEqual([...left],[])
})

test('power is shown as HP or CP and nowhere as PS',()=>{
  for(const [id,unit,other] of [['en','HP','CP'],['ro','CP','HP']]){
    setLanguage(id)
    for(const [name,html] of Object.entries(pages())){
      const text=nodes(html).join(' ')
      // In Romanian PS 01 is a stage: a figure never stands before it.
      assert.doesNotMatch(text,new RegExp('\\d ?('+other+'|PS)\\b(?! \\d\\d)'),name)
      if(name.startsWith('cars'))assert.match(text,new RegExp('\\d '+unit))
    }
  }
})

test('failures, warnings and moments have their sentence in Romanian',()=>{
  setLanguage('ro')
  const failures=read('src/failures.js'),damage=read('src/damage.js')
  const wheels=['front left','rear left','front right','rear right']
  const words=[...failures.matchAll(/(?:stop\(v,|return )'([A-Z][^']+)'\)?/g),...damage.slice(damage.indexOf('export function warning')).matchAll(/'([A-Z][^']+)'/g)].map(m=>m[1])
    .flatMap(w=>w==='Collapsed '?wheels.map(x=>w+x+' suspension'):w==='Flat '?wheels.map(x=>w+x):[w])
  assert.ok(words.length>20)
  for(const word of words)assert.notEqual(tr(word),word,word)
  const samples={'Impact · 43 km/h':'Impact · 43 km/h','Slide · 23°':'Derapaj · 23°','Airborne · 1.02 s':'În aer · 1,02 s','Braking · 0.94 g':'Frânare · 0,94 g',
    '#12 · Out on lap 3':'#12 · Eliminat în turul 3','#12 · Passes #7 for P2':'#12 · Trece de #7, locul 2','#4 · 0.86 s airborne':'#4 · 0,86 s în aer','#4 · 31° slide':'#4 · Derapaj de 31°'}
  for(const [english,romanian] of Object.entries(samples))assert.equal(momentText(english),romanian)
  const titles=[...read('src/battle/highlights.js').matchAll(/(?:return |\?|:)'([A-Z][^']+?)'/g),...read('src/moments.js').matchAll(/:'([A-Z][^']+)'/g),...read('src/highlights.js').matchAll(/:'([A-Z][^']+)'/g)].map(m=>m[1])
  for(const title of titles)momentText(title.trim())
  untranslated.delete('Out on lap');untranslated.delete('Passes #')
  assert.deepEqual([...untranslated],[])
  setLanguage('en')
  for(const english in samples)assert.equal(momentText(english),english)
})

test('Romanian counts with "de" and writes a decimal comma, English stays as it was',()=>{
  assert.equal(counted(1,'corner','corners'),'1 corner')
  assert.equal(counted(31,'corner','corners'),'31 corners')
  assert.equal(decimal('5.42'),'5.42')
  setLanguage('ro')
  for(const [n,text] of [[1,'1 viraj'],[2,'2 viraje'],[19,'19 viraje'],[20,'20 de viraje'],[31,'31 de viraje'],[100,'100 de viraje'],[101,'101 viraje'],[119,'119 viraje'],[120,'120 de viraje']])
    assert.equal(counted(n,'corner','corners'),text)
  assert.equal(decimal('5.42'),'5,42')
})

test('the language is chosen in Settings and in the corner, and an unknown one falls back to English',()=>{
  assert.equal(menus.settingsRows[0][0],'language')
  assert.deepEqual(menus.settingsRows[0][2],Object.keys(languages))
  assert.match(read('index.html'),/<nav id="meta"[\s\S]*data-act="language"[\s\S]*data-act="sound"/)
  assert.match(read('src/main.js'),/language:'en'/)
  assert.equal(setLanguage('xx'),'en')
  assert.equal(setLanguage(undefined),'en')
  assert.equal(setLanguage('ro'),'ro')
})

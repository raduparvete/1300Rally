import {failureInfo,restartTarget} from './boot.js'
import {FrameRate,resolutions,aaModes} from './graphics.js'
import {textScale} from './textScale.js'
import {tr,language,setLanguage} from './language.js'
import {raceWeather} from './forecast.js'
import {RaceFilm,RetirementRoll} from './raceFilm.js'
import {HighlightFilm} from './highlights.js'
import './raceFilm.css'
import {legReport,enterLeg,service,serviceTime} from './damage.js'
import './service.css'
import {Workshop} from './workshop.js'
import './style.css'
import './title.css'
import './driving.css'
import './itinerary.css'
import './setup.css'
import './carMenu.css'
import './loading.css'
import {loadingDrive,loadingProgress,fetchRoad} from './loadingDrive.js'
import {portrait,takePortrait} from './carPortrait.js'
import './photo.css'
import './replay.css'
import './clip.css'
import './finish.css'
import './hud.css'
import './battle/menu.css'
import './battle/hud.css'
import {BattleSession} from './battle/session.js'
import {BattleReplay} from './battle/playback.js'
import {BattleFilm} from './battle/camera.js'
import {loadingBattle,battleFilm} from './battle/menu.js'
import {cars,inLivery,stepLivery} from './cars/index.js'
import {carGroups,groupOf,raceCars,stepCar,stepGroup} from './carGroups.js'
import {carLine,carScreen,showCar} from './carMenu.js'
import {before,menuRow,onTitle,steps} from './menuFlow.js'
import {stages,rallyStages} from './stages.js'
import {stageAfter} from './rally.js'
import {Vehicle,stepSize} from './physics.js'
import {Controls} from './controls.js'
import {StageGuide} from './stageGuide.js'
import {views,selectView,insideMode} from './drivingViews.js'
import {lookBack} from './lookBack.js'
import {saveFrame} from './photo.js'
import {PhotoSession,photoScreen,photoFooter} from './photoMenu.js'
import {RallyTape} from './replay.js'
import {fitArcade} from './arcade.js'
import {drivingModes,modeScreen,showDriving,startMode} from './drivingMenu.js'
import {classify,recordKey,timesKey,lineKey,packLine,unpackLine} from './timing.js'
import {FinishPhoto} from './finish.js'
import {ReplaySession,replayScreen,replayFooter} from './replayMenu.js'
import {Sound} from './audio.js'
import {Radio} from './copilotRadio.js'
import {Copilot} from './copilot.js'
import {outputs} from './acoustics.js'
import * as menus from './menus.js'
import {fitSetup,setupFor,setupKeys,sameSetup,stockSetup,tune,withPreset} from './setup.js'
import {runKeys,rowKeys,setupChoice,setupScreen,showSetup} from './setupMenu.js'
import {SetupBench} from './setupBench.js'
import {treadLook} from './tyreSets.js'
import {icon} from './icons.js'
import {washHint,showHUD,drawHUD,feedback} from './hud.js'
import {toggleBeacon} from './beacon.js'

const $=id=>document.getElementById(id)
textScale()
const session=new Map()
const store=(k,v)=>{
  try{
    localStorage.setItem('dr.v1.'+k,JSON.stringify(v))
    session.delete(k)
    return true
  }catch{session.set(k,v);return false}
}
const get=k=>{
  if(session.has(k))return session.get(k)
  try{return JSON.parse(localStorage.getItem('dr.v1.'+k))||{}}catch{return {}}
}
const settings={carId:import.meta.env.VITE_DEFAULT_CAR,quality:'auto',transmission:'automatic',sensitivity:1,vibration:.65,shake:.5,blur:1,comparison:'delta',films:'both',
  language:'en',dynamic:false,volume:.7,engineVolume:1,roadVolume:1,roadDetail:1,weatherVolume:1,
  copilot:true,copilotVolume:1,muted:false,...get('settings')}
if(!outputs.includes(settings.output))settings.output='Headphones Pro'
if(!resolutions.includes(settings.resolution))settings.resolution='auto'
if(!aaModes.includes(settings.antialias))settings.antialias='auto'
settings.fps=settings.fps===true
settings.language=setLanguage(settings.language)
// Respect an existing preference for softer (or muted) surface impacts.
settings.underbodyVolume??=settings.roadDetail
const lightMode=new URLSearchParams(location.search).get('light')==='1'
// A safe start must also bypass a saved high-resolution buffer. Leave the
// normal choices intact until the player changes each one explicitly.
const overrides=lightMode?{quality:'low',resolution:'auto',antialias:'auto'}:{}
const sessionSettings=()=>({...settings,...overrides})
const audio=new Sound(), controls=new Controls(key)
audio.prepare()
const radio=new Radio(audio),copilot=new Copilot(radio)
const getCar=base=>inLivery(base,settings.liveries?.[base.id])
// Arcade or Simulation, chosen when the game opens. A run keeps its own.
const easy=()=>settings.driving==='arcade'
let car=lightMode?cars[0]:getCar(raceCars.find(c=>c.id===settings.carId)||cars[0]), records=get(timesKey(car,settings.dynamic,easy()))
let bench,carry,movie,battle=null,briefing=false
let tuning=null,helpFor=null
let repainting=false,paintTarget=null,previewIndex=0
// Each list remembers the car that was last chosen from it.
const lastIn={}
let initializing, titleReady=false, takePhoto=false, photo=null
let tape=null,replay=null,results=''
let finishPhoto=null,reference=null,retirement=null
const ui=$('ui')
const fps=new FrameRate()
function resetCounter(){
  fps.reset()
  $('fps').hidden=!settings.fps
  $('frameRate').textContent='–'
  $('sceneSize').textContent=''
}
resetCounter()
const startGuide=new StageGuide($('startGuide'))
let screen='', selected=0, stageIndex=Math.max(0,stages.findIndex(t=>t.id===settings.stage)), mode=0, full=false, times=[], previous='home',returnTo='home'
let legForecasts=[],nextWeather=false
let raceState='count', menuBeforePause=0, menuBeforeHelp=0
let view, vehicle, countdown, stepBank=0, lastFrame=0, lastSplit=0, cueEnd=0
let toastTimer
function toast(message){
  $('toast').textContent=message
  $('toast').classList.add('show')
  clearTimeout(toastTimer)
  toastTimer=setTimeout(()=>$('toast').classList.remove('show'),1250)
}
function updateButtons(){
  audio.set(settings.muted,settings.volume,settings)
  radio.set(settings)
  const sound=settings.muted||!settings.volume
  $('sound').innerHTML=icon(sound?'off':'on')
  $('sound').setAttribute('aria-label',tr(sound?'Enable sound':'Mute sound'))
  $('sound').title=tr('Mute sound (M)')
  $('full').innerHTML=icon(document.fullscreenElement?'exit':'full')
  $('full').setAttribute('aria-label',tr(document.fullscreenElement?'Exit fullscreen':'Fullscreen'))
  $('full').title=tr('Fullscreen (F)')
  $('pause').innerHTML=icon('pause')
}
// The frame around the screens. Everything else is written with its screen.
function nameFrame(){
  $('view').setAttribute('aria-label',tr('1300Rally 3D view'))
  $('pause').setAttribute('aria-label',tr('Pause'))
  $('pause').title=tr('Pause (Esc)')
  $('startGuide').setAttribute('aria-label',tr('Stage controls'))
  $('meta').setAttribute('aria-label',tr('Display and sound'))
  // The switch says in the other language what it does.
  const other=language()==='ro'?'en':'ro'
  const button=$('language')
  button.lang=other
  button.title=other==='ro'?'Schimbă în română':'Switch to English'
  button.setAttribute('aria-label',button.title)
  button.innerHTML=['en','ro'].map(id=>`<span${id===other?'':' class="chosen"'}>${id.toUpperCase()}</span>`).join('')
}
nameFrame()
updateButtons()
document.addEventListener('fullscreenchange',updateButtons)
function select(i,blip=false){
  const list=ui.querySelectorAll('[data-option]')
  if(!list.length)return
  const idx=(i+list.length)%list.length
  if(blip&&idx!==selected)audio.ui('select')
  selected=idx
  list.forEach((b,j)=>b.classList.toggle('selected',j===idx))
  if(screen==='settings'||screen==='setup'){
    const row=list[idx]
    row.scrollIntoView({block:'nearest'})
    if(row.previousElementSibling?.tagName==='H3')row.previousElementSibling.scrollIntoView({block:'nearest'})
  }
  if(screen==='stages'){
    previewIndex=idx
    if(!full)stageIndex=idx
    menus.previewStage(ui,idx,full,records,settings.dynamic,easy())
  }
  if(screen==='setup'&&tuning&&tuning.key!==rowKeys[idx]){
    tuning.key=rowKeys[idx]
    tuning.rest=0
    showTuning()
  }
}
function panelSwitch(){
  const lid=view.panels.active,button=$('panelSwitch')
  button.hidden=!lid
  if(lid){
    const panel=car.pickup&&lid.name==='Hatch'?'tailgate':car.rearEngine||car.engineAt?'engine cover':lid.name.toLowerCase()
    button.querySelector('span').textContent=tr((lid.up?'Close ':'Open ')+panel)
  }
  const doors=$('doorSwitch'),ajar=view.panels.ajar
  doors.hidden=!doorsInView()
  doors.setAttribute('aria-pressed',String(ajar))
  doors.querySelector('span').textContent=tr(ajar?'Close doors':'Open doors')
}
// Under the car D steers, and the engine bay hides the doors.
const doorsInView=()=>view.fixed!==6&&view.fixed!==7
let padHints=false
function showHints(){
  padHints=controls.device==='pad'
  document.body.classList.toggle('usingPad',padHints)
  $('footer').innerHTML=screen==='photo'?photoFooter():screen==='replay'?replayFooter():
    menus.controlsFooter(screen,full,car,!!retirement,padHints)
  if(screen==='garage')panelSwitch()
  showMenuKeys()
}
function showMenuKeys(){
  const cap=(selector,key,button)=>{
    const label=ui.querySelector(selector+' kbd')
    if(label)label.textContent=padHints?button:key
  }
  if(screen==='settings')cap('[data-setting="fps"]','I','Y')
  if(screen==='battle')cap('.launchBattle','Enter','A')
  if(screen==='film')cap('.skipFilm','Enter','A')
  cap('.setupChoice','U','R3')
  cap('.drivingChoice','D','L3')
  if(screen==='battle'||screen==='results')cap('.forecastChoice','W',screen==='battle'?'Y':'View')
  if(screen==='setup')cap('[data-tune="weather"]','W','Y')
}
// The list of cars is longer than its place. Keep the chosen one and its
// neighbours in it, without moving the page around the list.
function showChosenCar(){
  const list=ui.querySelector('.carPicker'),chosen=list?.querySelector('[aria-pressed=true]')
  if(!chosen)return
  const a=list.getBoundingClientRect(),b=chosen.getBoundingClientRect()
  list.scrollTop+=b.top+b.height/2-a.top-a.height/2
  list.scrollLeft+=b.left+b.width/2-a.left-a.width/2
}
// A page is given as a function, so that it can be written again when the
// language changes. Screens without the switch may give their text at once.
let write=()=>''
function page(kind,html='',which=0){
  if(retirement&&!movie?.highlights&&!['pause','replay','photo'].includes(kind)){
    retirement=null
    audio.stop()
  }
  if(finishPhoto&&!movie?.highlights&&!['results','replay','photo'].includes(kind)){
    finishPhoto.dispose()
    finishPhoto=null
  }
  screen=kind
  if(settings.fps)resetCounter()
  titleReady=false
  if(kind!=='garage')audio.room(false)
  if(kind!=='setup')tuning=null
  const play=kind==='race'||kind==='count', film=kind==='film'
  // Nobody talks while the game stands still. Only the last words of a run
  // go on over its film and its result.
  if(!play&&!(!battle&&(vehicle?.finished||vehicle?.retired)&&['film','pause','results'].includes(kind)))copilot.hold()
  const overlay=kind==='pause'||kind==='results'||(kind==='settings'&&previous==='pause')||
      (kind==='controls'&&(returnTo==='pause'||returnTo==='settings'&&previous==='pause'))
  document.body.dataset.screen=kind
  const grid=kind==='battle'||kind==='podium'
  document.body.classList.toggle('render',play||film||overlay||grid||kind==='garage'||kind==='photo'||kind==='replay')
  document.body.classList.toggle('shade',!film&&!grid&&!onTitle(kind)&&!['race','count','garage','photo','replay','results','setup'].includes(kind))
  $('hud').hidden=!play
  $('meta').hidden=play||film||kind==='loading'
  write=typeof html==='function'?html:()=>html
  ui.innerHTML=write()
  complete(kind)
  if(!play&&!film){
    if(kind!=='pause'||!retirement?.playing)audio.stop()
    battle?.sound.dispose();controls.clear()
  }
  select(which)
}
// The parts of a page that depend on more than its own text.
function complete(kind){
  if(kind==='settings')showDisplaySettings()
  if(kind==='garage')showChosenCar()
  if(kind==='results'&&full&&ui.querySelector('.legWeather')){
    ui.querySelector('.legWeather').innerHTML=menus.legWeather(stages[stageIndex+1],nextWeather)
  }
  if(kind==='results')ui.querySelector('.legSetup').innerHTML=setupChoice(setupFor(settings,car.id,stages[nextStage()]))
  showHints()
}
// Write the same page in the other language, without its entrance and with
// the same row selected. The run, the sound and the car stay as they are.
function changeLanguage(id,row=selected){
  settings.language=setLanguage(id)
  store('settings',settings)
  nameFrame()
  updateButtons()
  if(vehicle){
    showHUD(vehicle,battle?0:stageIndex,battle?undefined:records[recordKey(vehicle.track)])
    if(battle?.race&&!battle.hud.el.hidden)battle.hud.write(battle.race)
    startGuide.device=null
  }
  const sectors=!!ui.querySelector('.showSectors')
  ui.innerHTML=write()
  for(const part of ui.children)part.style.animation='none'
  complete(screen)
  select(row)
  if(tuning)showTuning()
  if(sectors)details()
}
let graphicsLost=false
function failed(error,phase){
  if(graphicsLost&&phase!=='lost')return
  console.error(error)
  movie=null
  const issue=failureInfo(error,phase,location.protocol==='file:')
  page('error',menus.errorScreen(issue,lightMode))
  const report=$('diagnosis')
  report.textContent=issue.code+(issue.detail?' · '+issue.detail:'')
}
function restartGame(light){
  const href=restartTarget(location.href,light)
  if(href===location.href)location.reload()
  else location.replace(href)
}
async function prepare(at){
  at('render')
  if(!initializing)initializing=import('./render.js').then(({RallyRenderer})=>{
    const {quality,resolution,antialias}=sessionSettings()
    view=new RallyRenderer($('view'),lightMode,quality,resolution,antialias)
    view.garageSound=(cue,side)=>audio.latch(cue,side)
    view.blur=settings.blur
    view.hands=settings.hands!==false
    showDisplaySettings()
  })
  await initializing
  at('car')
  await fitCar()
}
// One car at a time. The last one that was asked for is the one that stays.
let fitting=Promise.resolve()
const fitCar=()=>fitting=fitting.catch(()=>{}).then(()=>view.setCar(car))
async function home(which=0){
  if(battle){
    battle.dispose()
    battle=null
  }
  vehicle=tape=replay=null;times=[];full=false;mode=0;results=''
  radio.drop()
  await titlePage('home',()=>menus.home(car,lightMode),which)
}
// The title picture with the driveable car, behind the first three screens.
const titled=()=>onTitle(screen)
// Between them the car already stands on its road.
async function titlePage(kind,html,which=0){
  const ready=titled()&&titleReady
  page(kind,html,which)
  if(ready){
    titleReady=true
    document.body.classList.add('render')
  }
  if(!ready||view.car!==car)await showCover()
}
// In portrait the choices fill the lower half on two of them.
const raised=()=>screen==='mode'||screen==='cars'
let cover=null
async function showCover(){
  if(cover)return
  let phase,lost=false
  try{
    cover=prepare(key=>phase=key)
    await cover
    // The car can change again while its picture is made.
    while(titled()){
      phase='title'
      // The last picture stays until the next car is ready to be drawn.
      titleReady=false
      await view.cover()
      if(!titled())return
      if(view.car===car){
        view.drawCover(0,raised())
        titleReady=true
        document.body.classList.add('render')
        portraitSoon()
        return
      }
      phase='car'
      await fitCar()
    }
  }catch(e){
    if(!titled())return
    // Without the new car the last one stays on the road.
    if(screen!=='cars'||phase!=='car'||!view?.car)return failed(e,phase)
    console.error(e)
    chooseCar(view.car)
    toast(tr('Could not load this car'))
    lost=true
  }finally{cover=null}
  if(lost)showCover()
}
// The third screen: three lists of cars, over the same picture.
function carMenu(isRally=full){
  vehicle=tape=null;carry=null;results=''
  full=isRally;times=[]
  titlePage('cars',()=>carScreen(car,full))
}
// Back to an earlier step, with its last choice still selected.
function openStep(step){
  if(step==='mode')askMode()
  else if(step==='home')home(menuRow('cars',full))
  else if(step==='cars')carMenu()
  else startMenu(full,previewIndex)
}
function chooseCar(next){
  car=next
  lastIn[groupOf(car).id]=car.id
  settings.carId=car.id
  store('settings',settings)
  records=get(timesKey(car,settings.dynamic,easy()))
  if(screen!=='cars')return
  showCar(ui,car)
  showHints()
  if(view?.car!==car)showCover()
}
// The car that a tab, a row or an arrow key asks for.
function wantedCar(type,arg){
  if(type==='model')return raceCars.find(c=>c.id===arg)
  if(type==='group'){
    const group=carGroups.find(g=>g.id===arg)??stepGroup(groupOf(car),Number(arg))
    return group===groupOf(car)?null:group.cars.find(c=>c.id===lastIn[group.id])??group.cars[0]
  }
  if(screen==='cars')return stepCar(car,Number(arg))
  return raceCars[(raceCars.findIndex(c=>c.id===car.id)+Number(arg)+raceCars.length)%raceCars.length]
}
// The game opens with the way to drive. The last choice is selected.
let padSeen=false
function askMode(){
  const start=startMode(settings.driving,controls.device)
  titlePage('mode',modeScreen,drivingModes.findIndex(m=>m.id===start))
}
// The stage that the results screen leads to.
const nextStage=()=>stageAfter(full,times.length,stageIndex)
// Tyres and suspension belong to one car on one stage. Every change is
// saved at once, and the next start uses it.
const setupFrom=new Set(['stages','results','pause'])
function openSetup(session=null){
  if(!session){
    if(!setupFrom.has(screen)||battle||repainting||screen==='pause'&&vehicle?.retired)return
    const from=screen,index=from==='stages'?previewIndex:from==='results'?nextStage():stageIndex
    const go=from==='stages'?(full?'rally':'stages'):from==='pause'?'pause':!full?'again':times.length<rallyStages.length?'next':'rallyAgain'
    session={from,go,index,track:stages[index],row:selected,key:setupKeys[0]}
  }
  fetchRoad(session.track.winter)
  session.setup=setupFor(settings,car.id,session.track)
  session.bench=null
  page('setup',()=>setupScreen({car,...session}))
  tuning=session
  tuning.close=session.key==='tyres'
  tuning.rest=0
  select(rowKeys.indexOf(session.key))
  showTuning()
  prepare(()=>{}).then(()=>view.prepareStudio()).then(()=>{
    if(tuning!==session)return
    const bench=new SetupBench(car)
    bench.fit(session.setup,session.track)
    view.openBench(session.close)
    session.bench=bench
    drawTuning(0)
    document.body.classList.add('render')
  }).catch(error=>{
    // The figures work without the picture of the car.
    console.error(error)
    session.bench=null
  })
}
function showTuning(){
  const {track,setup,key}=tuning
  showSetup(ui,{car,track,setup,key,easy:easy(),run:{weather:runWeather(),fixed:tuning.from==='pause',copilot:settings.copilot}})
}
// Weather and co-driver on the same screen. They belong to the run and not
// to the car. The next stage of a rally has its own weather.
const runWeather=()=>tuning.go==='next'?nextWeather:tuning.from==='pause'?!!vehicle.climate?.dynamic:settings.dynamic
function switchRun(key){
  if(key==='weather'){
    if(tuning.from==='pause')return
    if(tuning.go==='next')nextWeather=!nextWeather
    else setWeather(!settings.dynamic)
  }else{
    settings.copilot=!settings.copilot
    store('settings',settings)
    updateButtons()
  }
  audio.ui('detent')
  showTuning()
}
function setWeather(dynamic){
  settings.dynamic=dynamic
  store('settings',settings)
  records=get(timesKey(car,settings.dynamic,easy()))
}
function drawTuning(dt){
  const {bench,track,setup,key}=tuning
  // A pointer passing over the tyres on its way down leaves the car alone.
  tuning.rest+=dt
  if(tuning.rest>.28)tuning.close=key==='tyres'
  view.drawBench(dt,bench.update(dt,tuning.close),tuning.close,treadLook(track,setup.tyres))
}
function retune(next,key=tuning.key){
  if(!tuning||sameSetup(next,tuning.setup))return
  tuning.rest=1
  tuning.setup=next
  const mine={...settings.setups?.[car.id]}
  if(sameSetup(next,stockSetup(tuning.track)))delete mine[tuning.track.id]
  else mine[tuning.track.id]=next
  settings.setups={...settings.setups,[car.id]:mine}
  store('settings',settings)
  audio.ui('detent')
  if(tuning.bench)tuning.bench.fit(next,tuning.track,key)
  showTuning()
}
function closeSetup(drive=false){
  const {from,go,row}=tuning
  if(from==='stages')return drive?startStage():startMenu(full,previewIndex)
  if(drive&&from==='results')return action(go==='next'?'next':'again')
  // The figures were opened over a stage. Put the car back where it was.
  view.leaveStudio()
  if(drive)return resetStage()
  if(from==='results')return showResults(row)
  view.draw(vehicle,mode,0,settings.shake)
  page('pause',pauseMenu,row)
}
function startStage(){
  if(full)stageIndex=0
  else{
    settings.stage=stages[stageIndex].id
    store('settings',settings)
  }
  times=[];load()
}
function startMenu(isRally=false,preview=isRally?0:stageIndex){
  vehicle=tape=null;carry=null;results=''
  full=isRally;times=[]
  if(full)stageIndex=0
  page('stages',()=>menus.stagesScreen(full,records,car,settings.dynamic,settings),preview)
  // Choosing a stage takes a few seconds. Use them.
  audio.load(stages[preview])
  radio.load()
}
const tick=()=>new Promise(resolve=>requestAnimationFrame(resolve))
// A stage waits for its sound, but a slow connection must not hold it up.
const heard=ready=>Promise.race([ready,new Promise(resolve=>setTimeout(resolve,8000))])
// The car on the loading screen is photographed as soon as it has stood in
// the title picture for a moment, or at the last moment.
let sitting
function portraitSoon(){
  clearTimeout(sitting)
  sitting=setTimeout(()=>{
    if(!titled()||!titleReady||view.car!==car)return
    fetchRoad()
    photographCar()
    loadingDrive().show(portrait(car))
  },450)
}
function photographCar(){
  if(portrait(car)||view?.car!==car)return
  try{
    takePortrait(view)
    view.title.dirty=true
  }catch(error){
    // The road is also shown without a car.
    console.warn('No picture of the car',error)
  }
}
let progress=()=>{}
function loadingPage(html,on=car,weather=''){
  photographCar()
  page('loading',html)
  ui.prepend(loadingDrive().show(portrait(on)??portrait(car),weather))
  progress=loadingProgress(ui)
}
const falling=track=>track?.winter?'snow':raceWeather(track,settings.dynamic).rain>.3?'rain':''
async function load(garage=false){
  const track=garage?null:stages[stageIndex]
  loadingPage(menus.loadingScreen(track,stageIndex,car),car,track?falling(track):'')
  const sound=Promise.all([audio.load(track??{id:'workshop'},car.sound),garage?radio.drop():radio.load()])
  await tick();await tick()
  let phase
  try{
    await prepare(key=>phase=key)
    if(screen!=='loading')return
    phase=garage?'garage':'stage'
    if(garage){
      await view.prepareStudio()
      if(screen!=='loading')return
      view.showroom()
      page('garage',()=>menus.garageScreen(car,view.fixed))
    }else{
      await view.race(track,raceWeather(track,settings.dynamic),share=>progress(Math.min(.97,share)))
      await heard(sound)
      progress(1)
      if(screen==='loading')resetStage(true)
    }
  } catch(e){
    failed(e,phase)
  }
}
function resetStage(showFilm=false){
  if(battle)return startBattle(showFilm)
  const track=stages[stageIndex],fitted=fitSetup(car.dynamics,setupFor(settings,car.id,track),track)
  const spec=easy()?fitArcade(fitted):fitted
  vehicle=new Vehicle(track,spec,view.climate,view.world.course,car.livery)
  // Only the take order varies per start. The tape copies this number
  // with the vehicle, independently of tyre and chassis simulation.
  vehicle.soundSeed=Math.floor(Math.random()*2147483648)
  enterLeg(vehicle,carry)
  copilot.ride(vehicle)
  briefing=showFilm
  tape=new RallyTape()
  view.spray.clear()
  view.world.paths?.clear()
  view.chaseHeading=null;view.frame=0
  lastSplit=0;stepBank=0;countdown=3;cueEnd=0
  $('hud').classList.remove('quiet')
  const best=records[recordKey(vehicle.track)]
  reference=best?unpackLine(get(lineKey(car,vehicle.track,settings.dynamic,easy())),vehicle.track,best):null
  showHUD(vehicle,stageIndex,best)
  if(carry&&serviceTime(vehicle.condition))feedback(tr('Damage carried over')+'   ·   '+tr('Esc to service'),4.5)
  controls.clear()
  if(showFilm&&settings.films==='both')return cinema('start')
  startCountdown()
}
function startCountdown(){
  startGuide.start(controls,settings,!!battle)
  page('count')
  view.spray.clear();view.world.paths?.clear()
  view.frame=0;view.chaseHeading=null
  view.draw(vehicle,mode,0,settings.shake)
  lastFrame=performance.now()
  // Before a new stage the co-driver has a few words about the road.
  if(!battle&&briefing&&copilot.begin(!!carry)){countdown=7;$('cue').textContent=''}
  else countCue(3)
  briefing=false
  if(document.hidden)pause()
}
async function setupBattle(){
  full=false;vehicle=tape=carry=reference=null
  radio.drop()
  // The paddock replaces the last field. Release its recording as soon
  // as the podium is left, even if the player stays here between races.
  if(battle)battle.tape=null
  loadingPage(loadingBattle(),battle?.options.car)
  await tick()
  let phase='stage'
  try{
    if(!view)await prepare(key=>phase=key)
    if(screen!=='loading')return
    phase='stage'
    battle??=new BattleSession(view,store,get,car,$('battleHud'))
    const sound=audio.load(battle.options.track)
    await battle.preview(share=>progress(Math.min(.9,.9*share)))
    await heard(sound)
    if(screen==='loading')page('battle',()=>battle.setup())
  }catch(error){failed(error,phase)}
}
function chooseBattle(type,arg){
  if(screen!=='battle'||!battle.choose(type,arg))return
  ui.innerHTML=battle.setup()
  showMenuKeys()
  if(type==='circuit')audio.load(battle.options.track)
  battle.preview().catch(error=>failed(error,'stage'))
}
function startBattle(showFilm){
  if(battle.loading){
    loadingPage(loadingBattle(),battle?.options.car)
    battle.loading.then(()=>{if(screen==='loading')startBattle(showFilm)},()=>{})
    return
  }
  if(screen==='battle'||screen==='loading'||screen==='podium')mode=2
  vehicle=battle.start()
  vehicle.soundSeed=Math.floor(Math.random()*2147483648)
  stepBank=0;countdown=3;cueEnd=0
  $('hud').classList.remove('quiet')
  showHUD(vehicle,0)
  controls.clear()
  if(showFilm&&settings.films==='both')return cinema('start')
  startCountdown()
}
function battleResult(){
  page('podium',()=>battle.score())
}
function cinema(kind,score){
  // The rally shot rewinds to the approach. Start a fresh event cursor
  // so a late gear change or panel knock cannot bleed across the cut.
  if(!battle&&kind==='finish')audio.stop()
  movie=battle?new BattleFilm(battle.race,kind==='start'):new RaceFilm(kind,vehicle,tape)
  page('film',battle?battleFilm(battle.race,movie.start):menus.filmScreen(kind,vehicle,stageIndex,car,score))
  movie.render(view,audio,ui,0)
  lastFrame=performance.now()
  if(document.hidden)pause()
}
function showHighlights(origin=screen,automatic=false,finishedReel=null){
  if(!view||!(origin==='results'||origin==='podium'||origin==='pause'&&retirement))return false
  const reel=finishedReel??(battle?battle.tape.reel():retirement?.tape??tape.reel(vehicle))
  if(reel.tick<=reel.start)return false
  controls.clear()
  battle?.sound.dispose()
  movie=new HighlightFilm(reel,origin,automatic?0:selected)
  page('film',movie.markup())
  movie.render(view,audio,ui,0)
  lastFrame=performance.now()
  return true
}
function endFilm(completed=false){
  if(!movie||screen!=='film')return
  const film=movie
  movie=null
  lastFrame=performance.now()
  if(film.start)return startCountdown()
  if(film.highlights){
    // A cut may have left every mesh and the warm-up paths at a different
    // point of the run. Rebind the classified cars before exposing the UI.
    audio.stop()
    battle?.sound.dispose()
    view.spray.clear()
    view.frame=0
    view.chaseHeading=null
    if(battle){
      view.pack.race=battle.race
      return page('podium',()=>battle.score(),film.selected)
    }
    if(film.origin==='pause'){
      holdRetirement()
      return page('pause',pauseMenu,film.selected)
    }
    if(finishPhoto){
      view.preroll(tape,tape.tick)
      finishPhoto.restore()
      return page('results',results,film.selected)
    }
  }else if(completed&&!document.hidden&&showHighlights(battle?'podium':'results',true,film.reader?.tape))return
  // Skip always goes straight to the result, including during the outro.
  if(battle)battleResult()
  else showResults()
}
function countCue(n){
  $('cue').className=n===0?'green':''
  $('cue').textContent=n||tr('GO')
  audio.ui(n?'count':'green')
  if(!battle)copilot.count(n)
}
function pauseMenu(){return menus.pauseScreen(vehicle.track,vehicle.retired||(battle?.tape??tape)?.available>=1,vehicle,raceState==='race')}
function holdRetirement(){
  retirement.finish()
  audio.stop()
  view.spray.clear()
  view.frame=0
  view.draw(retirement.vehicle,mode,0,settings.shake)
}
function pause(){
  if(screen==='film'){endFilm();if(screen==='count')pause();return}
  if(screen==='replay'){replay.desk?.pause();replay.pause();return}
  if(screen==='pause'&&retirement?.playing)return holdRetirement()
  if(!['race','count'].includes(screen))return
  raceState=screen
  if(!battle&&vehicle.retired){
    retirement=new RetirementRoll(tape,vehicle)
    if(settings.films==='off'||document.hidden)holdRetirement()
    else if(showHighlights('pause',true))return
  }
  page('pause',pauseMenu)
}
function openReplay(){
  if(screen==='race')pause()
  if(!['pause','results','podium'].includes(screen)||!view)return
  const record=battle?.tape??tape
  if(!record||record.available<1&&!record.sealed&&!vehicle?.retired){toast(tr('Drive for a second to start a replay'));return}
  if(battle){
    record.mark(battle.race)
    replay=new BattleReplay(battle,audio,settings,toast,screen,selected,showReplay)
  }else{
    if(retirement)retirement.finish()
    else tape.mark(vehicle)
    replay=new ReplaySession(retirement?.tape??tape.reel(vehicle),view,audio,settings,toast,screen,selected)
  }
  showReplay()
}
function showReplay(){
  page('replay',replayScreen(replay,stageIndex))
  replay.bind(ui)
  replay.draw(0)
  lastFrame=performance.now()
}
async function closeReplay(drive=false){
  if(!replay||replay.closing)return
  const {origin,selected}=replay
  const closing=replay.close()
  if(closing){
    try{await closing}catch(error){failed(error,'stage');return}
    if(graphicsLost)return
  }
  replay=null
  if(origin==='podium'){page('podium',()=>battle.score(),selected);return}
  if(origin==='results')finishPhoto.restore()
  else view.draw(retirement?.vehicle??vehicle,mode,0,settings.shake)
  if(drive&&!vehicle.retired)return resume()
  page(origin,origin==='pause'?pauseMenu:results,selected)
}
function openPhoto(){
  if(replay?.loading||replay?.closing)return
  if(screen==='race'||screen==='count')pause()
  if(!['pause','replay'].includes(screen)||!view)return
  if(replay){
    replay.pause()
    replay.draw(0)
    document.body.classList.remove('noFrame')
  }
  const subject=replay?.vehicle??retirement?.vehicle??vehicle
  photo=new PhotoSession(view,subject,toast)
  if(replay?.previousShot)photo.camera.fromTripod(replay.previousShot,view.cam,view.ext.root)
  page('photo',photoScreen(photo.camera,subject,stageIndex))
  photo.bind(ui)
}
function closePhoto(){
  photo.close()
  photo=null
  if(replay)return showReplay()
  view.draw(retirement?.vehicle??vehicle,mode,0,settings.shake)
  page('pause',pauseMenu)
}
function resume(){
  if(vehicle?.retired)return
  controls.clear();lastFrame=performance.now();audio.unlock()
  page(raceState)
}
function recover(){
  if(screen==='pause')resume()
  if(screen!=='race')return
  if(battle){
    const recovered=battle.race.recover()
    // Both a successful reset and a pending request for a gap affect
    // the next tick, even though neither is a pedal input.
    battle.tape.mark(battle.race)
    if(!recovered)return
    view.spray.clear();view.chaseHeading=null;view.frame=0
    return feedback(tr('Recovery')+'   ·   '+tr('2 s hold'),1.8)
  }
  vehicle.recover(Math.max(0,vehicle.s))
  view.spray.clear()
  vehicle.penalty+=5;view.chaseHeading=null;view.frame=0
  tape.mark(vehicle)
  copilot.recovered()
  feedback(tr('Road recovery')+'   +5 s')
}
function finish(){
  const v=vehicle,t=v.track,aided=!!v.spec.arcade
  nextWeather=settings.dynamic
  if(!stageIndex)legForecasts=[]
  if(full)legForecasts[stageIndex]=settings.dynamic
  times.push(v.time)
  const score=classify(v,records,full,times,rallyStages.length,full?legForecasts:null)
  const kept=!(score.best||score.rallyBest)||store(timesKey(car,settings.dynamic,aided),records)
  // The run to compare with is far larger and the first thing not to fit.
  const line=!score.best||store(lineKey(car,t,settings.dynamic,aided),packLine(tape))
  if(!kept)toast(tr('Times saved for this session only'))
  else if(!line)toast(tr('Best run saved for this session only'))
  const index=stageIndex,{topSpeed}=tape,rally=full
  results=()=>menus.resultsScreen(v,rally,score,index,topSpeed)
  copilot.finished(score)
  if(settings.films!=='off'&&tape.available>.2)return cinema('finish',score)
  showResults()
}
function showResults(which=null){
  finishPhoto=new FinishPhoto(view,vehicle,tape,toast)
  page('results',results,which??0)
  finishPhoto.draw()
  if(which===null)audio.ui('watch')
}
function details(){
  if(screen!=='results'||!full)return
  const active=ui.querySelector('.resultsPage').classList.toggle('showSectors')
  $('footer').querySelector('[data-act="details"] span').textContent=tr(active?'Rally times':'Stage sectors')
}
const settingsPage=()=>menus.settingsScreen(sessionSettings())
function showDisplaySettings(){
  if(screen!=='settings'||!view)return
  const {width,height}=view.r.domElement
  $('outputSize').textContent=width+' × '+height
  const requested=sessionSettings().antialias
  $('aaSupport').textContent=view.aa.mode!==requested?tr('{name} unavailable',{name:menus.settingValue(requested)}):
    view.support.counts.length?'':tr('{name} unavailable',{name:'MSAA'})
  showSetting('antialias')
}
function showSetting(name){
  if(screen!=='settings')return
  const value=name==='antialias'&&view?view.aa.mode:sessionSettings()[name]
  ui.querySelector('[data-setting="'+name+'"] b').textContent=menus.settingValue(value)
}
function adjust(name,dir){
  const idx=menus.settingsRows.findIndex(row=>row[0]===name)
  const aa=name==='antialias'&&view?.aa
  const values=aa?aa.choices:menus.settingsRows[idx][2]
  const current=aa?aa.mode:sessionSettings()[name]
  settings[name]=values[(values.indexOf(current)+dir+values.length)%values.length]
  if(name==='language')return changeLanguage(settings.language,idx)
  delete overrides[name]
  if(name==='quality'||name==='resolution'||name==='antialias')resizeView()
  if(name==='fps')resetCounter()
  if(name==='blur'&&view)view.blur=settings.blur
  if(name==='volume')settings.muted=false
  updateButtons();store('settings',settings)
  showSetting(name)
  if(screen==='settings')select(idx)
}
function back(){
  if(screen==='error'){restartGame(false);return}
  if(screen==='photo'){closePhoto();return}
  if(screen==='replay'){closeReplay();return}
  if(screen==='pause'){if(!vehicle?.retired)resume();return}
  if(screen==='setup'){closeSetup();return}
  if(screen==='settings'){
    if(previous==='pause')page('pause',pauseMenu,menuBeforePause)
    else home(menuRow('settings'))
  }else if(screen==='controls'){
    if(returnTo==='cars')carMenu()
    else if(returnTo==='pause')page('pause',pauseMenu,menuBeforeHelp)
    else if(returnTo==='settings')page('settings',settingsPage,menuBeforeHelp)
    else if(returnTo==='stages')startMenu(full,previewIndex)
    else if(returnTo==='setup')openSetup(helpFor)
    else if(returnTo==='battle')page('battle',()=>battle.setup())
    else home()
  }else if(screen==='garage')home(menuRow('garage'))
  else if(screen==='podium')setupBattle()
  else if(screen==='battle'){
    if(!battle.loading)return home(menuRow('battle'))
    loadingPage(loadingBattle(),battle?.options.car)
    battle.loading.then(()=>{if(screen==='loading')home(menuRow('battle'))},()=>{})
  }
  else if(steps.includes(screen))openStep(before(screen))
  else if(screen!=='loading')home()
}
function rememberPaint(next){
  car=next
  settings.liveries={...settings.liveries,[car.id]:car.livery.id}
  store('settings',settings)
  if($('paintReadout'))$('paintReadout').innerHTML=menus.paintReadout(car)
}
async function action(act){
  if(!act||screen==='loading')return
  const [type,arg]=act.split(':')
  if(type==='light'||type==='reload'){restartGame(type==='light');return}
  if(repainting){
    // Queue relative steps against the requested colour. Slow texture
    // uploads need only build the final choice in a burst of key presses.
    if(paintTarget&&type==='cycle')paintTarget=stepLivery(paintTarget,Number(arg))
    if(paintTarget&&type==='paint')paintTarget=inLivery(paintTarget,arg)
    return
  }
  audio.unlock()
  if(!['sound','panel','stage','tyres','preset','less','more','standard'].includes(type)&&!(type==='angle'&&['6','8'].includes(arg))){
    audio.ui(type==='back'?'release':type==='paint'||type==='cycle'?'detent':'confirm')
  }
  switch(type){
    case 'skip':endFilm();break
    case 'highlights':showHighlights();break
    case 'nextShot':if(movie?.highlights&&movie.next())endFilm();break
    case 'trial':carMenu(false);break
    case 'rally':carMenu(true);break
    case 'stages':startMenu(full);break
    case 'battle':setupBattle();break
    case 'gridView':if(screen==='battle')battle.grid.cycle();break
    case 'weather':{
      if(screen==='battle')chooseBattle(type,arg)
      else if(screen==='results'&&full&&ui.querySelector('.legWeather')){
        nextWeather=!nextWeather
        ui.querySelector('.legWeather').innerHTML=menus.legWeather(stages[stageIndex+1],nextWeather)
        showMenuKeys()
      }
      else if(tuning){
        select(rowKeys.indexOf('weather'))
        switchRun('weather')
      }
      break
    }
    case 'mode':{
      if(screen!=='mode'&&screen!=='stages')break
      settings.driving=arg??(easy()?'simulation':'arcade')
      store('settings',settings)
      records=get(timesKey(car,settings.dynamic,easy()))
      if(screen==='mode')return home()
      showDriving(ui,easy())
      menus.previewStage(ui,previewIndex,full,records,settings.dynamic,easy())
      break
    }
    case 'circuit':case 'strength':case 'choose':case 'machine':chooseBattle(type,arg);break
    case 'launch':if(screen==='battle')startBattle(true);break
    case 'rematch':if(screen==='podium')startBattle(false);break
    case 'select':startMenu(full);break
    case 'stage':select(Number(arg),true);break
    case 'start':case 'setup':openSetup();break
    case 'drive':if(tuning)closeSetup(true);break
    case 'standard':if(tuning)retune(stockSetup(tuning.track),'preset');break
    case 'tyres':case 'preset':
      if(!tuning)break
      select(rowKeys.indexOf(type))
      retune(type==='tyres'?{...tuning.setup,tyres:arg}:withPreset(tuning.setup,arg,tuning.track))
      break
    case 'less':case 'more':{
      if(!tuning)break
      const key=act.slice(5)
      select(rowKeys.indexOf(key))
      if(runKeys.includes(key))switchRun(key)
      else retune(tune(tuning.setup,key,type==='more'?1:-1,tuning.track,car.dynamics))
      break
    }
    case 'next':
      if(nextWeather!==settings.dynamic)setWeather(nextWeather)
      carry=legReport(vehicle);stageIndex++;load();break
    case 'again':carry=null;if(full)stageIndex=0;times=[];load();break
    case 'chooseCar':carMenu();break
    case 'garage':load(true);break
    case 'angle':{
      if(screen!=='garage')break
      if(view.fixed===6&&+arg!==6)audio.stop()
      view.setAngle(+arg)
      panelSwitch()
      break
    }
    case 'panel':
      if(screen==='garage'){
        view.panels.toggle()
        panelSwitch()
      }
      break
    case 'doors':
      if(screen==='garage'&&doorsInView()){
        view.panels.toggleDoors()
        panelSwitch()
      }
      break
    case 'cycle':
    case 'paint':{
      if(!['garage','stages','cars'].includes(screen))break
      const next=type==='cycle'?stepLivery(car,Number(arg)):inLivery(car,arg)
      if(next===car)break
      if(screen==='stages'){
        // prepare() loads only the final choice when entering a 3D view.
        rememberPaint(next)
        menus.previewLivery(ui,car)
        break
      }
      if(screen==='cars'){
        rememberPaint(next)
        showCar(ui,car)
        showCover()
        break
      }
      repainting=true
      paintTarget=next
      try{
        let applied
        do {
          applied=paintTarget
          await view.setCar(applied)
          view.showroom(true)
        }while(applied!==paintTarget)
        rememberPaint(applied)
        panelSwitch()
        ui.querySelectorAll('.liveries button').forEach(button=>{
          button.setAttribute('aria-pressed',String(button.dataset.act==='paint:'+car.livery.id))
        })
        $('entryNumber').textContent='#'+car.number
        $('specName').textContent=carLine(car)
      }catch(error){
        console.error(error)
        await view.setCar(car)
        view.showroom(true)
        toast(tr('Could not load this livery'))
      }finally{repainting=false;paintTarget=null}
      break
    }
    case 'model':
    case 'car':
    case 'group':{
      if(screen!=='garage'&&screen!=='cars')break
      const base=wantedCar(type,arg)
      if(!base||car.id===base.id)break
      const next=getCar(base)
      if(screen==='cars'){
        chooseCar(next)
        break
      }
      repainting=true
      try{
        await view.setCar(next)
        view.showroom(true)
        chooseCar(next)
        page('garage',()=>menus.garageScreen(car,view.fixed))
      }catch(error){
        console.error(error)
        await view.setCar(car)
        view.showroom(true)
        toast(tr('Could not load this car'))
      }finally{repainting=false}
      break
    }
    case 'pause':pause();break
    case 'replay':openReplay();break
    case 'tape':replay?.key(arg);break
    case 'details':details();break
    case 'finishPhoto':finishPhoto?.camera.capture();break
    case 'photo':openPhoto();break
    case 'expose':photo?.camera.capture();break
    case 'clean':photo?.clean();break
    case 'dial':{
      const [id,step]=arg.split(',')
      photo?.change(id,Number(step))
      break
    }
    case 'retake':photo?.reset();break
    case 'back':back();break
    case 'home':home();break
    case 'resume':resume();break
    case 'restart':resetStage();break
    case 'recover':recover();break
    case 'service':{
      if(screen!=='pause'||battle)break
      const seconds=service(vehicle)
      if(!seconds)break
      copilot.repaired()
      if(raceState==='race')tape.mark(vehicle)
      view.spray.clear();view.chaseHeading=null;view.frame=0
      feedback(tr('Roadside service')+'   +'+seconds+' s',2.4)
      resume()
      break
    }
    case 'settings':
      previous=screen;menuBeforePause=selected;page('settings',settingsPage);break
    case 'controls':returnTo=screen;menuBeforeHelp=selected;helpFor=tuning;page('controls',()=>menus.controlsScreen(!!battle));break
    case 'credits':page('credits',menus.creditsScreen);break
    case 'dec':case 'inc':adjust(arg,type==='inc'?1:-1);break
    case 'sound':
      if(!settings.volume){settings.volume=.7;settings.muted=false}
      else settings.muted=!settings.muted
      updateButtons();store('settings',settings)
      showSetting('volume')
      toast(tr(settings.muted?'Sound off':'Sound on'));audio.ui('detent');break
    case 'language':changeLanguage(language()==='ro'?'en':'ro');break
    case 'fullscreen':
      try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}
      catch{toast(tr('Use your browser’s fullscreen shortcut'))}
      break
  }
}
function menuButton(code){
  if(code==='PadView'){
    if(screen==='garage')return action('doors')
    if(['cars','stages','battle','setup'].includes(screen))return action('controls')
    if(screen==='results'&&full)return action('weather')
    return
  }
  if(code==='PadL3')return screen==='stages'?action('mode'):undefined
  if(code==='PadR3')return setupFrom.has(screen)?action('setup'):undefined
  const x=code==='PadX'
  if(screen==='setup')return action(x?'standard':'weather')
  if(screen==='home')return action(x?'controls':'credits')
  if(screen==='stages')return x?undefined:action('chooseCar')
  if(screen==='battle')return action(x?'gridView':'weather')
  if(screen==='settings')return x?action('controls'):key('KeyI')
  if(screen==='pause')return action(x?'controls':'highlights')
  if(screen==='podium'||screen==='results')return action(x?'highlights':screen==='podium'?'rematch':'details')
  if(screen==='garage'){
    if(!x)return action('panel')
    const current=ui.querySelector('.angles [aria-pressed=true]')
    return action((current?.nextElementSibling??ui.querySelector('.angles button')).dataset.act)
  }
}
function key(code){
  if(code==='Blur'){pause();return}
  if(replay?.desk)return replay.desk.key(code)
  if(['garage','stages','cars'].includes(screen)&&car.liveries?.length>1&&
     (code==='KeyL'||code==='KeyQ'||code==='KeyE'||code==='KeyC')){
    return action(code==='KeyQ'?'cycle:-1':'cycle:1')
  }
  if(repainting)return
  // A browser shows a controller only after its first press. On the first
  // visit that press selects its mode and must not confirm the other one.
  if(screen==='mode'&&controls.device==='pad'&&!padSeen){
    padSeen=true
    if(!settings.driving)return select(drivingModes.findIndex(m=>m.id===startMode(null,'pad')))
  }
  if(code.startsWith('Pad'))return menuButton(code)
  if(code==='KeyU'&&setupFrom.has(screen))return action('setup')
  if(screen==='setup'){
    if(code==='KeyQ'||code==='KeyE'){
      select(0)
      return retune(tune(tuning.setup,'tyres',code==='KeyE'?1:-1,tuning.track,car.dynamics))
    }
    if(code==='KeyR')return action('standard')
    if(code==='ArrowLeft'||code==='ArrowRight'){
      document.activeElement?.blur()
      if(runKeys.includes(tuning.key))return switchRun(tuning.key)
      return retune(tune(tuning.setup,tuning.key,code==='ArrowRight'?1:-1,tuning.track,car.dynamics))
    }
  }
  if(screen==='settings'&&(code==='KeyQ'||code==='KeyE')){
    const groups=[...ui.querySelectorAll('.settingGroup')]
    const current=groups.indexOf(ui.querySelector('.setting.selected').closest('.settingGroup'))
    const next=groups[(current+(code==='KeyE'?1:-1)+groups.length)%groups.length]
    return select([...ui.querySelectorAll('.setting')].indexOf(next.querySelector('.setting')),true)
  }
  if(code==='KeyF')return action('fullscreen')
  if(code==='KeyI'){
    settings.fps=!settings.fps
    resetCounter();showSetting('fps');store('settings',settings)
    return
  }
  if(code==='KeyM')return action('sound')
  if(screen==='film'){
    if(['Escape','Enter','Space','Backspace'].includes(code))endFilm()
    else if(code==='ArrowRight'&&movie.highlights)action('nextShot')
    else if(code==='KeyK')takePhoto=true
    else if(code==='KeyP')pause()
    return
  }
  if(screen==='photo'){
    if(['Escape','KeyO','Backspace'].includes(code))return closePhoto()
    if(code==='KeyP'){closePhoto();if(!replay)resume();return}
    return photo.key(code)
  }
  if(code==='KeyO')return openPhoto()
  if(screen==='replay'){
    if(['Escape','KeyT','Backspace'].includes(code))return closeReplay()
    if(code==='KeyP'&&replay.origin==='pause')return closeReplay(true)
    if(code==='Enter'&&document.activeElement?.tagName==='BUTTON')return document.activeElement.click()
    return replay.key(code,controls.keys.has('ShiftLeft')||controls.keys.has('ShiftRight'))
  }
  if(code==='KeyT')return openReplay()
  if(code==='KeyH'&&(screen==='results'||screen==='podium'||screen==='pause'&&retirement))return action('highlights')
  if(screen==='results'&&code==='KeyS')return details()
  if(screen==='results'&&code==='KeyK')return finishPhoto.camera.capture()
  if(code==='KeyK'&&(['race','count','garage','battle','podium'].includes(screen)||titleReady)){
    if(titleReady)view.title.photo=true
    takePhoto=true
    return
  }
  if(screen==='loading')return
  if((screen==='battle'||screen==='setup'||screen==='results'&&full&&stageIndex<rallyStages.length-1)
    &&(code==='KeyW'||code==='KeyV'))return action('weather')
  if(screen==='battle'){
    if(code==='Escape'||code==='Backspace')return back()
    if(code==='KeyC')return action('gridView')
    if(code==='Enter'||code==='NumpadEnter')return action('launch')
    if(code==='Space'){
      const active=document.activeElement
      if(active?.tagName==='BUTTON'&&active.matches(':focus-visible'))return active.click()
      return action('launch')
    }
    if(code==='KeyQ'||code==='KeyE')return action('strength:'+((battle.options.difficulty+(code==='KeyQ'?2:1))%3))
    if(code==='ArrowUp'||code==='ArrowDown')return action('circuit:'+Number(battle.options.track.number===1))
    if(code==='ArrowLeft'||code==='ArrowRight')return action('choose:'+(code==='ArrowLeft'?-1:1))
    return
  }
  if(screen==='podium'&&code==='KeyR')return action('rematch')
  if(screen==='race'||screen==='count'){
    const change=selectView(code,mode)
    if(change!==null){
      mode=change
      feedback(tr(views[mode]),.8)
    }
    if(code==='KeyG'){
      settings.hands=view.hands=!view.hands
      store('settings',settings)
      feedback(tr('Cockpit hands')+' · '+tr(view.hands?'On':'Off'),1.1)
    }
    if(code==='KeyV')feedback(tr('Wipers')+' · '+tr(vehicle.wiper.cycle()),1.1)
    if((code==='KeyJ'||code==='ArrowUp'&&controls.device==='pad')&&vehicle.wiper.wash())feedback(tr('Windscreen wash'),1.1)
    if(code==='KeyL'){
      vehicle.lights=!vehicle.lights
      feedback(tr('Lamps')+' · '+tr(vehicle.lights?'On':'Off'),1.1)
    }
    // Only the patrol car has them. Elsewhere the key stays silent.
    if(code==='KeyN'||code==='ArrowDown'&&controls.device==='pad'){
      const on=toggleBeacon(vehicle)
      if(on!==null)feedback(tr('Beacon and siren')+' · '+tr(on?'On':'Off'),1.1)
    }
    if(code==='KeyH')$('hud').classList.toggle('quiet')
    if(code==='KeyB'&&!battle){
      const modes=menus.settingsRows.find(row=>row[0]==='comparison')[2]
      settings.comparison=modes[(modes.indexOf(settings.comparison)+1)%modes.length]
      store('settings',settings)
      const text=settings.comparison==='off'?'Off':!reference?'Record a new best first':
        settings.comparison==='ghost'?'Ghost':'Time gap'
      feedback(tr('Best run')+' · '+tr(text),1.6)
    }
    if(code==='Escape'||code==='KeyP')pause()
    if(code==='KeyR')resetStage()
    if(code==='Backspace')recover()
    return
  }
  if(screen==='pause'&&vehicle?.retired){
    if(code==='KeyR')return resetStage()
    if(code==='KeyT')return openReplay()
    if(code==='KeyO')return openPhoto()
  }
  if(code==='Escape'||code==='Backspace'||(code==='KeyP'&&screen==='pause')){
    if(screen!=='mode')back()
    return
  }
  if(screen==='stages'&&code==='KeyD')return action('mode')
  if(screen==='garage'&&code==='KeyH'&&view.panels.active)return action('panel')
  if(screen==='garage'&&code==='KeyD')return action('doors')
  if(screen==='cars'&&code.startsWith('Arrow')){
    document.activeElement?.blur()
    const step=code==='ArrowUp'||code==='ArrowLeft'?-1:1
    return action((code==='ArrowUp'||code==='ArrowDown'?'car:':'group:')+step)
  }
  if(screen==='garage'&&code.startsWith('Arrow')){
    if(code==='ArrowUp'||code==='ArrowDown')return action(code==='ArrowUp'?'car:-1':'car:1')
    if(view.fixed>=6){
      const step=view.fixed===7?.41:.105
      const limit=view.fixed===7?1.55:.35
      view.pan=Math.min(limit,Math.max(-limit,view.pan+(code==='ArrowRight'?step:-step)))
      return
    }
    if(view.fixed)view.setAngle(0)
    view.orbit+=(code==='ArrowRight'?.2:code==='ArrowLeft'?-.2:0)
    view.lastInteraction=performance.now()/1000
  }
  if(code==='Enter'||code==='Space'){
    const active=document.activeElement
    if(controls.device!=='pad'&&active?.tagName==='BUTTON'&&active.matches(':focus-visible')&&!active.matches('.specialStage')){
      active.click();return
    }
    if(screen==='cars')action('stages')
    else if(screen==='stages')action('start')
    else if(screen==='setup')action('drive')
    else if(screen==='settings')adjust(menus.settingsRows[selected][0],1)
    else if(screen==='controls'||screen==='garage'||screen==='credits')back()
    else action(ui.querySelector('[data-option].selected')?.dataset.act)
  }
  if(code.startsWith('Arrow')){
    if(screen==='credits'){
      const direction=code==='ArrowDown'||code==='ArrowRight'?1:-1
      ui.querySelector('.sources').scrollBy({top:direction*72})
      return
    }
    document.activeElement?.blur()
    const delta=code==='ArrowDown'||code==='ArrowRight'?1:-1
    if(screen==='settings'&&(code==='ArrowLeft'||code==='ArrowRight'))adjust(menus.settingsRows[selected][0],delta)
    else select(selected+delta,true)
  }
}
document.addEventListener('click',e=>{
  const btn=e.target.closest('button[data-act]')
  if(btn){
    if(e.detail&&controls.device==='pad')controls.device='keyboard'
    if(e.detail||!btn.closest('.paintDial,#panelSwitch,#doorSwitch'))btn.blur()
    action(btn.dataset.act)
  }
})
function hover(e){
  const b=e.target.closest('[data-option]')
  if(!b||screen==='stages'&&e.type!=='focusin')return
  select([...ui.querySelectorAll('[data-option]')].indexOf(b),true)
}
ui.addEventListener('pointermove',hover);ui.addEventListener('focusin',hover)
window.addEventListener('blur',pause)
document.addEventListener('visibilitychange',()=>{
  if(settings.fps)resetCounter()
  if(document.hidden)pause()
})
function resizeView(){
  if(screen==='error'||replay?.desk?.working)return
  if(settings.fps)resetCounter()
  if(photo)return photo.resize()
  if(view){
    const {quality,resolution,antialias}=sessionSettings()
    view.resize(quality,null,resolution,antialias)
    showDisplaySettings()
    // Nothing can be drawn while a stage is going up.
    if(screen==='loading')return
    if(movie){movie.render(view,audio,ui,0);return}
    if(screen==='battle'||screen==='podium'){
      if(!battle.loading)battle.draw(0,screen==='podium')
      return
    }
    if(replay){replay.dirty=true;replay.draw(0);return}
    if(screen==='results'){finishPhoto.compose();finishPhoto.draw();return}
    if(screen==='setup'){if(tuning.bench)drawTuning(0);return}
    if(vehicle&&document.body.classList.contains('render'))view.draw(retirement?.vehicle??vehicle,mode,0,settings.shake)
  }
}
window.addEventListener('resize',()=>{textScale();resizeView()})
// A window can move between displays without changing its CSS size.
function watchDensity(){
  matchMedia('(resolution: '+window.devicePixelRatio+'dppx)').addEventListener('change',()=>{
    watchDensity();resizeView()
  },{once:true})
}
watchDensity()
$('view').addEventListener('webglcontextlost',e=>{
  e.preventDefault();audio.stop()
  replay?.fieldAudio?.dispose()
  battle?.sound.dispose()
  if(replay)replay.closing=true
  replay?.desk?.close()
  if(photo){photo.close();photo=null}
  replay=tape=null
  document.body.classList.remove('noFrame')
  graphicsLost=true
  failed({phase:'lost'},'lost')
})
function frame(now){
  try{renderFrame(now)}catch(error){failed(error,'frame')}
  requestAnimationFrame(frame)
}
function renderFrame(now){
  if(settings.fps&&!document.hidden){
    const rate=fps.sample(now)
    if(rate!==null){
      const moving=screen==='race'||screen==='count'
      const buffer=moving&&view?.preset==='auto'&&view.optics?.sceneBuffer
      $('frameRate').textContent=rate
      $('sceneSize').textContent=buffer?' Auto '+buffer.width+'×'+buffer.height:''
    }
  }
  const dt=Math.max(0,Math.min(.2,(now-lastFrame)/1000))
  lastFrame=now;controls.poll(screen,now)
  if(padHints!==(controls.device==='pad'))showHints()
  if(titleReady)view.drawCover(dt,raised())
  else if(screen==='battle'&&!battle.loading)battle.draw(dt)
  else if(screen==='photo')photo.draw(controls,dt)
  else if(screen==='pause'&&retirement?.playing)retirement.render(view,audio,mode,settings,dt)
  else if(screen==='replay')replay.draw(dt)
  else if(screen==='film'){
    const done=movie.render(view,audio,ui,dt)
    if(battle)battle.sound.update(audio,view,false,movie.highlights?movie.rate:movie.start?1:.43,movie.mic)
    if(done)endFilm(true)
  }
  else if(screen==='results')finishPhoto.draw()
  else if(screen==='setup'){if(tuning?.bench)drawTuning(dt)}
  else if(screen==='garage'){
    audio.room(true,view.cam)
    if(view.fixed===6||view.fixed===7){
      if(bench?.car.id!==car.id)bench=new Workshop(car)
      const input=controls.read()
      if(view.fixed===6){input.gas=controls.keys.has('ArrowUp')?0:input.gas;input.turn=input.brake=0}
      else{input.turn=controls.keys.has('ArrowLeft')||controls.keys.has('ArrowRight')?0:input.turn;input.gas=0}
      const state=bench.update(input,dt)
      if(view.fixed===6){
        audio.update(bench.v,car.sound,'engine')
        $('benchRpm').textContent=String(Math.round(state.rpm/10)*10)
        $('tachBar').style.transform='scaleX('+Math.min(1,state.rpm/car.dynamics.redline)+')'
      }
      view.drawGarage(dt,state)
    }else{
      bench=null
      view.drawGarage(dt)
    }
  }
  else if(screen==='race'||screen==='count'){
    if(screen==='count'){
      const old=Math.ceil(countdown)
      const gas=controls.read().gas
      if(battle)battle.race.stage(gas,Math.min(dt,countdown),Math.max(0,countdown-dt))
      else vehicle.stage(gas,Math.min(dt,countdown))
      countdown=Math.max(0,countdown-dt)
      if(!battle)copilot.wait(dt)
      if(old!==Math.ceil(countdown)&&countdown<=3)countCue(Math.ceil(countdown))
      if(!countdown){page('race');cueEnd=.68}
    }else if(battle){
      const race=battle.race,lost=!!vehicle.excursion,held=race.player.recoveryUntil
      stepBank+=dt
      while(stepBank>=stepSize&&race.player.status==='racing'){
        battle.tape.advance(race,controls.read(),settings)
        stepBank-=stepSize
      }
      if(!lost&&vehicle.excursion)feedback(tr('Off the road')+'   ·   '+tr('Backspace to recover'),3)
      if(held!==race.player.recoveryUntil||lost&&!vehicle.excursion){
        view.spray.clear();view.chaseHeading=null;view.frame=0
        feedback(tr('Recovery')+'   ·   '+tr('2 s hold'),1.8)
      }
      if(cueEnd&&vehicle.elapsed>cueEnd){$('cue').textContent='';cueEnd=0}
    }else{
      const lost=!!vehicle.excursion,missed=!!vehicle.field?.missed,failed=vehicle.condition.failure
      stepBank+=dt
      while(stepBank>=stepSize){
        tape.advance(vehicle,controls.read(),settings)
        stepBank-=stepSize
      }
      if(vehicle.field?.missed&&!missed)feedback(tr('Missed the finish')+'   ·   '+tr('Cross between the posts or use Backspace')+'   +5 s',6.6)
      if(vehicle.excursion&&!lost)feedback(tr('Off the road')+'   ·   '+tr('Backspace to recover')+'   +5 s',6.6)
      if(vehicle.excursion&&vehicle.condition.failure&&!failed)feedback(tr(vehicle.condition.failure),6.6)
      if(!vehicle.excursion&&lost){
        view.spray.clear();view.chaseHeading=null;view.frame=0
        feedback(tr('Road recovery')+'   +5 s')
      }
      if(cueEnd&&vehicle.elapsed>cueEnd){$('cue').textContent='';cueEnd=0}
      if(vehicle.splits.length>lastSplit){
        const split=vehicle.splits[lastSplit],pb=records[recordKey(vehicle.track)]?.splits[lastSplit]
        feedback(tr('Split {n}',{n:lastSplit+1})+'   '+menus.time(split)+(pb?'   '+(split<pb?'−':'+')+Math.abs(split-pb).toFixed(2):''),2.6)
        copilot.split(lastSplit,split,pb)
        lastSplit++
      }
      copilot.drive(vehicle,dt)
    }
    startGuide.update(vehicle,controls,settings)
    if(screen==='race')controls.feedback.input(controls.pad,vehicle,settings.vibration,performance.now())
    const showLine=settings.comparison==='ghost'&&screen==='race'&&!takePhoto&&!$('hud').classList.contains('quiet')
    const glance=controls.lookingBack?lookBack(mode):null
    view.draw(vehicle,glance?2:mode,dt,settings.shake,glance,dt,showLine?reference?.pose(vehicle.time):null)
    audio.update(vehicle,view.car.sound,vehicle.excursion?2:insideMode(mode),null,1,view)
    drawHUD(vehicle,settings.comparison!=='off'?reference:null)
    if(!glance&&insideMode(mode)===0&&screen==='race')washHint(vehicle.wiper,controls.device)
    if(battle){
      const race=battle.race
      battle.sound.update(audio,view,insideMode(mode)===0&&!glance)
      if(race.player.status==='racing')battle.hud.update(race)
      else if(settings.films==='off')battleResult()
      else cinema('finish')
    }
    else if(vehicle.retired)pause()
    else if(vehicle.finished)finish()
  }
  if(takePhoto){
    takePhoto=false
    const label=titled()?'Cover':screen==='garage'?'Garage':
      vehicle?vehicle.track.name+' '+Math.round(vehicle.s)+'m':screen==='battle'?battle.options.track.name:''
    if(label)saveFrame($('view'),label,ok=>toast(tr(ok?'Photo captured':'Capture unavailable')))
  }
}
askMode();requestAnimationFrame(frame)

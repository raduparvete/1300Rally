import {failureInfo,restartTarget} from './boot.js'
import {FrameRate,resolutions,aaModes} from './graphics.js'
import {raceWeather} from './forecast.js'
import {RaceFilm,RetirementRoll} from './raceFilm.js'
import {HighlightFilm} from './highlights.js'
import './raceFilm.css'
import {legReport,enterLeg,service,serviceTime} from './damage.js'
import './service.css'
import {Workshop} from './workshop.js'
import './style.css'
import './title.css'
import './itinerary.css'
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
import {stages} from './stages.js'
import {Vehicle,stepSize} from './physics.js'
import {Controls} from './controls.js'
import {StageGuide} from './stageGuide.js'
import {views,selectView,insideMode} from './drivingViews.js'
import {lookBack} from './lookBack.js'
import {saveFrame} from './photo.js'
import {PhotoSession,photoScreen,photoFooter} from './photoMenu.js'
import {RallyTape} from './replay.js'
import {classify,recordKey,timesKey,lineKey,packLine,unpackLine} from './timing.js'
import {FinishPhoto} from './finish.js'
import {ReplaySession,replayScreen,replayFooter} from './replayMenu.js'
import {Sound} from './audio.js'
import {outputs} from './acoustics.js'
import * as menus from './menus.js'
import {icon} from './icons.js'
import {washHint,showHUD,drawHUD,feedback} from './hud.js'

const $=id=>document.getElementById(id)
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
const settings={quality:'auto',transmission:'automatic',sensitivity:1,vibration:.65,shake:.5,blur:1,comparison:'delta',films:'both',
  dynamic:false,volume:.7,engineVolume:1,roadVolume:1,roadDetail:1,weatherVolume:1,muted:false,...get('settings')}
if(!outputs.includes(settings.output))settings.output='Headphones Pro'
if(!resolutions.includes(settings.resolution))settings.resolution='auto'
if(!aaModes.includes(settings.antialias))settings.antialias='auto'
settings.fps=settings.fps===true
// Respect an existing preference for softer (or muted) surface impacts.
settings.underbodyVolume??=settings.roadDetail
const lightMode=new URLSearchParams(location.search).get('light')==='1'
// A safe start must also bypass a saved high-resolution buffer. Leave the
// normal choices intact until the player changes each one explicitly.
const overrides=lightMode?{quality:'low',resolution:'auto',antialias:'auto'}:{}
const sessionSettings=()=>({...settings,...overrides})
const audio=new Sound(), controls=new Controls(key)
audio.prepare()
const getCar=base=>inLivery(base,settings.liveries?.[base.id])
let car=lightMode?cars[0]:getCar(cars.find(c=>c.id===settings.carId)||cars[0]), records=get(timesKey(car,settings.dynamic))
let bench,carry,movie,battle=null
let repainting=false,paintTarget=null,fromGrid=false,previewIndex=0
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
let screen='', selected=0, stageIndex=0, mode=0, full=false, times=[], previous='home',returnTo='home'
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
  const sound=settings.muted||!settings.volume
  $('sound').innerHTML=icon(sound?'off':'on')
  $('sound').setAttribute('aria-label',sound?'Enable sound':'Mute sound')
  $('full').innerHTML=icon(document.fullscreenElement?'exit':'full')
  $('full').setAttribute('aria-label',document.fullscreenElement?'Exit fullscreen':'Fullscreen')
  $('pause').innerHTML=icon('pause')
}
updateButtons()
document.addEventListener('fullscreenchange',updateButtons)
function select(i,blip=false){
  const list=ui.querySelectorAll('[data-option]')
  if(!list.length)return
  const idx=(i+list.length)%list.length
  if(blip&&idx!==selected)audio.ui('select')
  selected=idx
  list.forEach((b,j)=>b.classList.toggle('selected',j===idx))
  if(screen==='settings'){
    const row=list[idx]
    row.scrollIntoView({block:'nearest'})
    if(row.previousElementSibling?.tagName==='H3')row.previousElementSibling.scrollIntoView({block:'nearest'})
  }
  if(screen==='stages'){
    previewIndex=idx
    if(!full)stageIndex=idx
    menus.previewStage(ui,idx,full,records,settings.dynamic)
  }
}
function panelSwitch(){
  const lid=view.panels.active,button=$('panelSwitch')
  button.hidden=!lid
  if(lid){
    const panel=car.pickup&&lid.name==='Hatch'?'tailgate':car.rearEngine?'engine cover':lid.name.toLowerCase()
    button.querySelector('span').textContent=(lid.up?'Close ':'Open ')+panel
  }
}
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
  if(screen==='battle'||screen==='stages'||screen==='results'){
    cap('.forecastChoice','W',screen==='stages'?'X':screen==='battle'?'Y':'View')
  }
}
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
  const play=kind==='race'||kind==='count', film=kind==='film'
  const overlay=kind==='pause'||kind==='results'||(kind==='settings'&&previous==='pause')||
      (kind==='controls'&&(returnTo==='pause'||returnTo==='settings'&&previous==='pause'))
  document.body.dataset.screen=kind
  const grid=kind==='battle'||kind==='podium'
  document.body.classList.toggle('render',play||film||overlay||grid||kind==='garage'||kind==='photo'||kind==='replay')
  document.body.classList.toggle('shade',!film&&!grid&&!['race','count','garage','home','photo','replay','results'].includes(kind))
  $('hud').hidden=!play
  $('meta').hidden=play||film||kind==='loading'
  ui.innerHTML=html
  if(kind==='settings')showDisplaySettings()
  if(kind==='results'&&full&&ui.querySelector('.legWeather')){
    ui.querySelector('.legWeather').innerHTML=menus.legWeather(stages[stageIndex+1],nextWeather)
  }
  showHints()
  if(!play&&!film){
    if(kind!=='pause'||!retirement?.playing)audio.stop()
    battle?.sound.dispose();controls.clear()
  }
  select(which)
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
    view.garageSound=cue=>audio.latch(cue)
    view.blur=settings.blur
    view.hands=settings.hands!==false
    showDisplaySettings()
  })
  await initializing
  at('car')
  await view.setCar(car)
}
async function home(which=0){
  if(battle){
    battle.dispose()
    battle=null
  }
  vehicle=tape=replay=null;times=[];full=false;mode=0;results=''
  page('home',menus.home(car,lightMode),which)
  let phase
  try{
    await prepare(key=>phase=key)
    if(screen!=='home')return
    phase='title'
    await view.cover()
    if(screen!=='home')return
    view.drawCover(0)
    titleReady=true
    document.body.classList.add('render')
  }catch(e){
    if(screen==='home')failed(e,phase)
  }
}
function startMenu(isRally=false,preview=isRally?0:stageIndex){
  vehicle=tape=null;carry=null;results=''
  full=isRally;times=[]
  if(full)stageIndex=0
  page('stages',menus.stagesScreen(full,records,car,settings.dynamic),preview)
}
const tick=()=>new Promise(resolve=>requestAnimationFrame(resolve))
async function load(garage=false){
  const track=garage?null:stages[stageIndex]
  page('loading',menus.loadingScreen(track,stageIndex,car))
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
      page('garage',menus.garageScreen(car,cars))
    }else{
      await view.race(track,raceWeather(track,settings.dynamic))
      if(screen==='loading')resetStage(true)
    }
  } catch(e){
    failed(e,phase)
  }
}
function resetStage(showFilm=false){
  if(battle)return startBattle(showFilm)
  vehicle=new Vehicle(stages[stageIndex],car.dynamics,view.climate,view.world.course,car.livery)
  // Only the take order varies per start. The tape copies this number
  // with the vehicle, independently of tyre and chassis simulation.
  vehicle.soundSeed=Math.floor(Math.random()*2147483648)
  enterLeg(vehicle,carry)
  tape=new RallyTape()
  view.spray.clear()
  view.world.paths?.clear()
  view.chaseHeading=null;view.frame=0
  lastSplit=0;stepBank=0;countdown=3;cueEnd=0
  $('hud').classList.remove('quiet')
  const best=records[recordKey(vehicle.track)]
  reference=best?unpackLine(get(lineKey(car,vehicle.track,settings.dynamic)),vehicle.track,best):null
  showHUD(vehicle,stageIndex,best)
  if(carry&&serviceTime(vehicle.condition))feedback('Damage carried over   ·   Esc to service',4.5)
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
  countCue(3)
  if(document.hidden)pause()
}
async function setupBattle(){
  full=false;vehicle=tape=carry=reference=null
  // The paddock replaces the last field. Release its recording as soon
  // as the podium is left, even if the player stays here between races.
  if(battle)battle.tape=null
  page('loading',loadingBattle())
  await tick()
  let phase='stage'
  try{
    if(!view)await prepare(key=>phase=key)
    if(screen!=='loading')return
    phase='stage'
    battle??=new BattleSession(view,store,get,car,$('battleHud'))
    await battle.preview()
    if(screen==='loading')page('battle',battle.setup())
  }catch(error){failed(error,phase)}
}
function chooseBattle(type,arg){
  if(screen!=='battle'||!battle.choose(type,arg))return
  ui.innerHTML=battle.setup()
  showMenuKeys()
  battle.preview().catch(error=>failed(error,'stage'))
}
function startBattle(showFilm){
  if(battle.loading){
    page('loading',loadingBattle())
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
  page('podium',battle.score())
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
      return page('podium',battle.score(),film.selected)
    }
    if(film.origin==='pause'){
      holdRetirement()
      return page('pause',pauseMenu(),film.selected)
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
  $('cue').textContent=n||'GO'
  audio.ui(n?'count':'green')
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
  page('pause',pauseMenu())
}
function openReplay(){
  if(screen==='race')pause()
  if(!['pause','results','podium'].includes(screen)||!view)return
  const record=battle?.tape??tape
  if(!record||record.available<1&&!record.sealed&&!vehicle?.retired){toast('Drive for a second to start a replay');return}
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
  if(origin==='podium'){page('podium',battle.score(),selected);return}
  if(origin==='results')finishPhoto.restore()
  else view.draw(retirement?.vehicle??vehicle,mode,0,settings.shake)
  if(drive&&!vehicle.retired)return resume()
  page(origin,origin==='pause'?pauseMenu():results,selected)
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
  page('pause',pauseMenu())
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
    return feedback('Recovery   ·   2 s hold',1.8)
  }
  vehicle.recover(Math.max(0,vehicle.s))
  view.spray.clear()
  vehicle.penalty+=5;view.chaseHeading=null;view.frame=0
  tape.mark(vehicle)
  feedback('Road recovery   +5 s')
}
function finish(){
  const v=vehicle,t=v.track
  nextWeather=settings.dynamic
  if(!stageIndex)legForecasts=[]
  if(full)legForecasts[stageIndex]=settings.dynamic
  times.push(v.time)
  const score=classify(v,records,full,times,stages.length,full?legForecasts:null)
  if((score.best||score.rallyBest)&&!store(timesKey(car,settings.dynamic),records))toast('Times saved for this session only')
  if(score.best)store(lineKey(car,t,settings.dynamic),packLine(tape))
  results=menus.resultsScreen(v,full,score,stageIndex,tape.topSpeed)
  if(settings.films!=='off'&&tape.available>.2)return cinema('finish',score)
  showResults()
}
function showResults(){
  finishPhoto=new FinishPhoto(view,vehicle,tape,toast)
  page('results',results)
  finishPhoto.draw()
  audio.ui('watch')
}
function details(){
  if(screen!=='results'||!full)return
  const active=ui.querySelector('.resultsPage').classList.toggle('showSectors')
  $('footer').querySelector('[data-act="details"] span').textContent=active?'Rally times':'Stage sectors'
}
function showDisplaySettings(){
  if(screen!=='settings'||!view)return
  const {width,height}=view.r.domElement
  $('outputSize').textContent=width+' × '+height
  const requested=sessionSettings().antialias
  $('aaSupport').textContent=view.aa.mode!==requested?menus.settingValue(requested)+' unavailable':
    view.support.counts.length?'':'MSAA unavailable'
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
  if(screen==='settings'){
    if(previous==='pause')page('pause',pauseMenu(),menuBeforePause)
    else home(4)
  }else if(screen==='controls'){
    if(returnTo==='pause')page('pause',pauseMenu(),menuBeforeHelp)
    else if(returnTo==='settings')page('settings',menus.settingsScreen(sessionSettings()),menuBeforeHelp)
    else if(returnTo==='stages')startMenu(full,previewIndex)
    else if(returnTo==='battle')page('battle',battle.setup())
    else home()
  }else if(screen==='garage')fromGrid?startMenu(full,previewIndex):home(3)
  else if(screen==='podium')setupBattle()
  else if(screen==='battle'){
    if(!battle.loading)return home(2)
    page('loading',loadingBattle())
    battle.loading.then(()=>{if(screen==='loading')home(2)},()=>{})
  }
  else if(screen==='stages')home(+full)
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
  if(!['sound','panel','stage'].includes(type)&&!(type==='angle'&&['6','8'].includes(arg))){
    audio.ui(type==='back'?'release':type==='paint'||type==='cycle'?'detent':'confirm')
  }
  switch(type){
    case 'skip':endFilm();break
    case 'highlights':showHighlights();break
    case 'nextShot':if(movie?.highlights&&movie.next())endFilm();break
    case 'trial':startMenu(false);break
    case 'rally':startMenu(true);break
    case 'battle':setupBattle();break
    case 'gridView':if(screen==='battle')battle.grid.cycle();break
    case 'weather':{
      if(screen==='battle')chooseBattle(type,arg)
      else if(screen==='results'&&full&&ui.querySelector('.legWeather')){
        nextWeather=!nextWeather
        ui.querySelector('.legWeather').innerHTML=menus.legWeather(stages[stageIndex+1],nextWeather)
        showMenuKeys()
      }
      else if(screen==='stages'){
        settings.dynamic=!settings.dynamic
        store('settings',settings)
        records=get(timesKey(car,settings.dynamic))
        const toggle=ui.querySelector('.forecastChoice')
        toggle.setAttribute('aria-pressed',settings.dynamic)
        toggle.querySelector('strong').textContent=settings.dynamic?'On':'Off'
        menus.previewStage(ui,previewIndex,full,records,settings.dynamic)
      }
      break
    }
    case 'circuit':case 'strength':case 'choose':case 'machine':chooseBattle(type,arg);break
    case 'launch':if(screen==='battle')startBattle(true);break
    case 'rematch':if(screen==='podium')startBattle(false);break
    case 'select':startMenu(full);break
    case 'stage':select(Number(arg),true);break
    case 'start':if(full)stageIndex=0;times=[];load();break
    case 'next':
      if(nextWeather!==settings.dynamic){
        settings.dynamic=nextWeather
        store('settings',settings)
        records=get(timesKey(car,settings.dynamic))
      }
      carry=legReport(vehicle);stageIndex++;load();break
    case 'again':carry=null;if(full)stageIndex=0;times=[];load();break
    case 'chooseCar':
    case 'garage':fromGrid=screen==='stages';load(true);break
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
    case 'cycle':
    case 'paint':{
      if(screen!=='garage'&&screen!=='stages')break
      const next=type==='cycle'?stepLivery(car,Number(arg)):inLivery(car,arg)
      if(next===car)break
      if(screen==='stages'){
        // prepare() loads only the final choice when entering a 3D view.
        rememberPaint(next)
        menus.previewLivery(ui,car)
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
        ui.querySelectorAll('.liveries button').forEach(button=>{
          button.setAttribute('aria-pressed',String(button.dataset.act==='paint:'+car.livery.id))
        })
        $('entryNumber').textContent='#'+car.number
        $('specName').textContent=car.livery.family?car.era+' · '+car.livery.name:car.engineCode||car.livery.name
      }catch(error){
        console.error(error)
        await view.setCar(car)
        view.showroom(true)
        toast('Could not load this livery')
      }finally{repainting=false;paintTarget=null}
      break
    }
    case 'model':
    case 'car':{
      if(screen!=='garage')break
      const base=type==='model'?cars.find(c=>c.id===arg):
        cars[(cars.findIndex(c=>c.id===car.id)+Number(arg)+cars.length)%cars.length]
      if(!base||car.id===base.id)break
      const next=getCar(base)
      repainting=true
      try{
        await view.setCar(next)
        view.showroom(true)
        car=next
        settings.carId=car.id;store('settings',settings)
        records=get(timesKey(car,settings.dynamic))
        page('garage',menus.garageScreen(car,cars,view.fixed))
      }catch(error){
        console.error(error)
        await view.setCar(car)
        view.showroom(true)
        toast('Could not load this car')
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
      if(raceState==='race')tape.mark(vehicle)
      view.spray.clear();view.chaseHeading=null;view.frame=0
      feedback('Roadside service   +'+seconds+' s',2.4)
      resume()
      break
    }
    case 'settings':
      previous=screen;menuBeforePause=selected;page('settings',menus.settingsScreen(sessionSettings()));break
    case 'controls':returnTo=screen;menuBeforeHelp=selected;page('controls',menus.controlsScreen(!!battle));break
    case 'credits':page('credits',menus.creditsScreen());break
    case 'dec':case 'inc':adjust(arg,type==='inc'?1:-1);break
    case 'sound':
      if(!settings.volume){settings.volume=.7;settings.muted=false}
      else settings.muted=!settings.muted
      updateButtons();store('settings',settings)
      showSetting('volume')
      toast(settings.muted?'Sound off':'Sound on');audio.ui('detent');break
    case 'fullscreen':
      try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}
      catch{toast('Use your browser’s fullscreen shortcut')}
      break
  }
}
function menuButton(code){
  if(code==='PadView'){
    if(screen==='stages'||screen==='battle')return action('controls')
    if(screen==='results'&&full)return action('weather')
    return
  }
  const x=code==='PadX'
  if(screen==='home')return action(x?'controls':'credits')
  if(screen==='stages')return action(x?'weather':'chooseCar')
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
  if((screen==='garage'||screen==='stages')&&car.liveries?.length>1&&
     (code==='KeyL'||code==='KeyQ'||code==='KeyE'||code==='KeyC')){
    return action(code==='KeyQ'?'cycle:-1':'cycle:1')
  }
  if(repainting)return
  if(code==='PadX'||code==='PadY'||code==='PadView')return menuButton(code)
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
  if((screen==='battle'||screen==='stages'||screen==='results'&&full&&stageIndex<stages.length-1)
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
      feedback(views[mode],.8)
    }
    if(code==='KeyG'){
      settings.hands=view.hands=!view.hands
      store('settings',settings)
      feedback('Cockpit hands · '+(view.hands?'On':'Off'),1.1)
    }
    if(code==='KeyV')feedback('Wipers · '+vehicle.wiper.cycle(),1.1)
    if((code==='KeyJ'||code==='ArrowUp'&&controls.device==='pad')&&vehicle.wiper.wash())feedback('Windscreen wash',1.1)
    if(code==='KeyL'){
      vehicle.lights=!vehicle.lights
      feedback('Lamps · '+(vehicle.lights?'On':'Off'),1.1)
    }
    if(code==='KeyH')$('hud').classList.toggle('quiet')
    if(code==='KeyB'&&!battle){
      const modes=menus.settingsRows.find(row=>row[0]==='comparison')[2]
      settings.comparison=modes[(modes.indexOf(settings.comparison)+1)%modes.length]
      store('settings',settings)
      const text=settings.comparison==='off'?'Off':!reference?'Record a new best first':
        settings.comparison==='ghost'?'Ghost':'Time gap'
      feedback('Best run · '+text,1.6)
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
    if(screen!=='home')return back()
    return
  }
  if(screen==='garage'&&code==='KeyH'&&view.panels.active)return action('panel')
  if(screen==='garage'&&code.startsWith('Arrow')){
    if(cars.length>1&&(code==='ArrowUp'||code==='ArrowDown'))return action(code==='ArrowUp'?'car:-1':'car:1')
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
    if(screen==='stages')action('start')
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
    if(e.detail||!btn.closest('.paintDial,#panelSwitch'))btn.blur()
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
    if(movie){movie.render(view,audio,ui,0);return}
    if(screen==='battle'||screen==='podium'){
      if(!battle.loading)battle.draw(0,screen==='podium')
      return
    }
    if(replay){replay.dirty=true;replay.draw(0);return}
    if(screen==='results'){finishPhoto.compose();finishPhoto.draw();return}
    if(vehicle&&document.body.classList.contains('render'))view.draw(retirement?.vehicle??vehicle,mode,0,settings.shake)
  }
}
window.addEventListener('resize',resizeView)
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
  if(titleReady)view.drawCover(dt)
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
      if(old!==Math.ceil(countdown))countCue(Math.ceil(countdown))
      if(!countdown){page('race');cueEnd=.68}
    }else if(battle){
      const race=battle.race,lost=!!vehicle.excursion,held=race.player.recoveryUntil
      stepBank+=dt
      while(stepBank>=stepSize&&race.player.status==='racing'){
        battle.tape.advance(race,controls.read(),settings)
        stepBank-=stepSize
      }
      if(!lost&&vehicle.excursion)feedback('Off the road   ·   Backspace to recover',3)
      if(held!==race.player.recoveryUntil||lost&&!vehicle.excursion){
        view.spray.clear();view.chaseHeading=null;view.frame=0
        feedback('Recovery   ·   2 s hold',1.8)
      }
      if(cueEnd&&vehicle.elapsed>cueEnd){$('cue').textContent='';cueEnd=0}
    }else{
      const lost=!!vehicle.excursion,missed=!!vehicle.field?.missed,failed=vehicle.condition.failure
      stepBank+=dt
      while(stepBank>=stepSize){
        tape.advance(vehicle,controls.read(),settings)
        stepBank-=stepSize
      }
      if(vehicle.field?.missed&&!missed)feedback('Missed the finish   ·   Cross between the posts or use Backspace   +5 s',6.6)
      if(vehicle.excursion&&!lost)feedback('Off the road   ·   Backspace to recover   +5 s',6.6)
      if(vehicle.excursion&&vehicle.condition.failure&&!failed)feedback(vehicle.condition.failure,6.6)
      if(!vehicle.excursion&&lost){
        view.spray.clear();view.chaseHeading=null;view.frame=0
        feedback('Road recovery   +5 s')
      }
      if(cueEnd&&vehicle.elapsed>cueEnd){$('cue').textContent='';cueEnd=0}
      if(vehicle.splits.length>lastSplit){
        const split=vehicle.splits[lastSplit],pb=records[recordKey(vehicle.track)]?.splits[lastSplit]
        feedback('Split '+(lastSplit+1)+'   '+menus.time(split)+(pb?'   '+(split<pb?'−':'+')+Math.abs(split-pb).toFixed(2):''),2.6)
        lastSplit++
      }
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
    const label=screen==='home'?'Cover':screen==='garage'?'Garage':
      vehicle?vehicle.track.name+' '+Math.round(vehicle.s)+'m':screen==='battle'?battle.options.track.name:''
    if(label)saveFrame($('view'),label,ok=>toast(ok?'Photo captured':'Capture unavailable'))
  }
}
home();requestAnimationFrame(frame)

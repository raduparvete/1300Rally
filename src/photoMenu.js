import {tr,decimal} from './language.js'
import {flag,icon} from './icons.js'
import {stageNumber} from './itinerary.js'
import {saveChase} from './chaseClearance.js'

const shown=text=>/\d/.test(text)?decimal(text):tr(text)
function row({id,label,text,first,last}){
  const step=(d,title,off)=>`<button aria-label="${tr(title)}: ${tr(label).toLowerCase()}" data-act="dial:${id},${d}" ${off?'disabled':''}>${icon(d>0?'right':'left')}</button>`
  return `<div class="dial" data-dial="${id}">
    <small>${tr(label)}</small>${step(-1,'Previous',first)}<b>${shown(text)}</b>${step(1,'Next',last)}
  </div>`
}

export function photoScreen(camera,v,stageIndex){
  const [pose,...options]=camera.controls
  return `<section class="viewfinder">
    <div class="photoTitle"><h2>${tr('Photo mode')}</h2><p>${flag} ${v.track.circuit?tr('Rally battle'):stageNumber(stageIndex)} · ${v.track.name} · ${Math.round(v.speed)} km/h</p></div>
    ${row(pose)}
    <div class="dials">
      ${options.map(row).join('')}
      <button class="gold" data-act="expose" title="${tr('Save photo (K)')}"><span>${icon('camera')} ${tr('Save photo')}</span></button>
      <span class="printing"></span>
    </div>
  </section>`
}

export function photoFooter(){
  return `<aside>
    <button class="hint" data-act="back"><kbd>Esc</kbd> ${tr('Back')}</button>
    <span class="hint">${icon('mouse')} ${tr('Drag to orbit')}</span>
    <span class="hint"><kbd>Shift</kbd> ${tr('Drag to frame')}</span>
    <span class="hint">${tr('Scroll to zoom')}</span>
  </aside><aside>
    <button class="hint" data-act="retake"><kbd>R</kbd> ${tr('Reset')}</button>
    <button class="hint" data-act="clean"><kbd>H</kbd> ${tr('Hide')}</button>
    <button class="hint" data-act="expose"><kbd>K</kbd> ${tr('Save')}</button>
  </aside>`
}

export class PhotoSession{
  constructor(renderer,vehicle,toast){
    this.view=renderer
    this.vehicle=vehicle
    this.toast=toast
    this.quality=renderer.preset
    this.restoreChase=saveChase(renderer)
    this.savedBudget=renderer.budget.step
    renderer.resize('high')
    this.camera=renderer.still()
    this.dial=0
    this.drag=null
    this.abort=new AbortController()
  }
  bind(ui){
    this.ui=ui
    this.fields=Array.from(ui.querySelectorAll('.dial'))
    this.progress=ui.querySelector('.printing')
    const listen=(name,fn)=>this.view.r.domElement.addEventListener(name,fn,{signal:this.abort.signal,passive:false})
    listen('pointerdown',e=>{
      if(e.button!==0&&e.button!==2)return
      e.currentTarget.setPointerCapture(e.pointerId)
      this.drag={x:e.clientX,y:e.clientY,id:e.pointerId,pan:e.button===2||e.shiftKey}
    })
    listen('pointermove',e=>{
      const d=this.drag
      if(!d||e.pointerId!==d.id)return
      this.camera.orbit((e.clientX-d.x)/innerWidth,(e.clientY-d.y)/innerHeight,d.pan||e.shiftKey)
      d.x=e.clientX
      d.y=e.clientY
    })
    listen('lostpointercapture',()=>{this.drag=null})
    listen('contextmenu',e=>e.preventDefault())
    listen('wheel',e=>{
      e.preventDefault()
      this.camera.dolly(Math.min(.27,Math.max(-.27,e.deltaY*(e.deltaMode===0?.0015:.047))))
    })
    this.sync()
  }
  sync(){
    this.camera.controls.forEach(({text,first,last},i)=>{
      const field=this.fields[i]
      field.classList.toggle('chosen',this.dial===i)
      field.querySelector('b').textContent=shown(text)
      const buttons=field.querySelectorAll('button')
      buttons[0].disabled=!!first
      buttons[1].disabled=!!last
    })
    this.ui.querySelector('[data-dial="focus"]')?.classList.toggle('inactive',!this.camera.aperture)
  }
  change(id,direction){
    this.dial=this.fields.findIndex(el=>el.dataset.dial===id)
    this.camera.change(id,direction)
    this.sync()
  }
  clean(){
    document.body.classList.toggle('noFrame')
  }
  reset(){
    this.camera.setPose(this.camera.index)
    this.camera.ev=0
    this.camera.aperture=2.8
    this.camera.shutter=125
    this.sync()
  }
  key(code){
    if(code==='KeyH')this.clean()
    if(code==='KeyR')this.reset()
    if(code==='KeyC')this.change('pose',1)
    if(code==='KeyK')this.camera.capture()
    if(/^Digit[1-5]$/.test(code)){
      this.camera.setPose(+code.at(-1)-1)
      this.sync()
    }
    if(code==='ArrowUp'||code==='ArrowDown'){
      document.activeElement?.blur()
      const n=this.fields.length
      this.dial=(this.dial+(code==='ArrowUp'?-1:1)+n)%n
      this.sync()
    }
    if(code==='ArrowLeft'||code==='ArrowRight'){
      document.activeElement?.blur()
      this.change(this.fields[this.dial].dataset.dial,code==='ArrowLeft'?-1:1)
    }
    if(code==='Enter'||code==='Space'){
      const active=document.activeElement
      if(active?.tagName==='BUTTON'&&active.matches(':focus-visible'))active.click()
      else this.camera.capture()
    }
  }
  draw(controls,dt){
    const held=code=>Number(controls.keys.has('Key'+code))
    const stick=i=>{
      const v=controls.pad?.axes[i]||0
      return Math.abs(v)>.14?v:0
    }
    const step=Math.min(.06,dt)
    const dx=held('D')-held('A')+stick(0)
    const dy=held('W')-held('S')-stick(1)
    const pan=controls.keys.has('ShiftLeft')||controls.keys.has('ShiftRight')
    const dz=held('Q')-held('E')+(controls.pad?.buttons[6]?.value||0)-(controls.pad?.buttons[7]?.value||0)
    if(dx||dy)this.camera.orbit(dx*step*.26,dy*step*.32,pan)
    if(dz)this.camera.dolly(dz*step*.92)
    const auto=this.camera.findAngle
    this.camera.draw(this.view,this.vehicle,this.toast)
    if(auto)this.sync()
    const fraction=this.camera.progress
    if(fraction!==this.lastFraction){
      this.lastFraction=fraction
      this.progress.style.transform='scaleX('+fraction+')'
      this.progress.hidden=fraction===1
    }
  }
  resize(){
    this.view.resize('high')
    this.camera.invalidate()
  }
  close(){
    this.abort.abort()
    document.body.classList.remove('noFrame')
    this.camera.dispose()
    this.view.resize(this.quality)
    this.view.budget.step=this.savedBudget
    this.restoreChase()
    this.view.lastSun=null
    this.view.frame=0
  }
}

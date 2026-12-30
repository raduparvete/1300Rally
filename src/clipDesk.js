import {tr,decimal} from './language.js'
import {clipPlan,fps} from './clip.js'
import {ticksPerSecond} from './replay.js'
import {time} from './timing.js'
import {icon} from './icons.js'

const stamp=t=>time(t/ticksPerSecond).slice(0,-1)
const sizes=[{width:1280,height:720},{width:1920,height:1080}]

function controls(replay){
  const max=replay.tape.available/replay.rate
  const lengths=[5,10,15].filter((n,i)=>i===0||n-5<max)
  return `
    <header>
      <h2>${tr('Save clip')}</h2>
      <p>${replay.vehicle.track.name} <i></i> ${replay.camera.textContent} · ${decimal(replay.rate)}×</p>
    </header>
    <div class="clipPreview" hidden></div>
    <div class="clipPanel">
      <div class="clipRange" aria-live="polite"></div>
      <div class="clipOptions">
        <div>
          <strong>${tr('Length')}</strong>
          <div class="clipButtons">${lengths.map(n=>`<button data-length="${n}" aria-pressed="${n===5}">${n>max?tr('Full'):n+' s'}</button>`).join('')}</div>
        </div>
        <div>
          <strong>${tr('Resolution')}</strong>
          <div class="clipButtons">${sizes.map((s,i)=>`<button data-size="${i}" aria-pressed="${i===0}">${s.height}p</button>`).join('')}</div>
        </div>
        <div>
          <strong>${tr('Game audio')}</strong>
          <div class="clipButtons"><button data-mix></button></div>
        </div>
      </div>
      <div class="clipProgress" hidden><progress value="0" max="1" aria-label="${tr('Export progress')}"></progress></div>
      <div class="clipActions">
        <button data-close><kbd>Esc</kbd> <b>${tr('Back')}</b></button>
        <span role="status"></span>
        <button class="gold" data-make><span>${icon('movie')} ${tr('Create clip')}</span></button>
        <a class="gold" hidden><span>${icon('go')} ${tr('Save video')}</span></a>
      </div>
    </div>`
}

// This dialog owns one local render. Native modality keeps clicks, Tab
// navigation and scrolling away from the hidden replay transport.
export class ClipDesk{
  constructor(replay){
    this.replay=replay
    const box=this.box=document.createElement('dialog')
    box.className='clipDesk'
    box.setAttribute('aria-label',tr('Save replay clip'))
    box.innerHTML=controls(replay)
    this.length=5
    this.size=0
    this.audio=!!(replay.settings.volume&&!replay.settings.muted)
    this.canMix=this.audio
    this.abort=new AbortController()
    box.addEventListener('cancel',e=>{e.preventDefault();this.close()})
    box.addEventListener('click',e=>{
      const b=e.target.closest('button')
      if(!b)return
      const {close,length,size,make,mix}=b.dataset
      if(close!=null)return this.close()
      if(this.working)return
      if(make!=null)return this.make()
      if(length!=null)this.length=Number(length)
      if(size!=null)this.size=Number(size)
      if(mix!=null&&this.canMix)this.audio=!this.audio
      this.configure()
    })
    this.hiddenTransport=document.body.classList.contains('noFrame')
    document.body.classList.remove('noFrame')
    document.body.classList.add('clipping')
    document.body.append(box)
    box.showModal()
    this.configure()
  }
  get(q){return this.box.querySelector(q)}
  pause(){this.get('video')?.pause()}
  key(code){
    if(['Escape','KeyV','Backspace'].includes(code))return this.close()
    if(['Enter','Space'].includes(code)){
      const el=document.activeElement
      const video=this.get('video')
      if(video&&(el===video||code==='Space')){
        if(video.paused)video.play().catch(()=>{})
        else video.pause()
      }else if(this.box.contains(el)&&el!==this.box)el.click()
    }
  }
  async configure(){
    const r=this.replay
    this.plan=clipPlan(r.tape,r.tick,this.length,r.rate)
    const {plan}=this
    this.get('.clipRange').textContent=stamp(plan.start)+' – '+stamp(plan.until)+'   /   '+decimal(plan.duration.toFixed(1))+' s'
    for(const b of this.box.querySelectorAll('[data-length]'))b.setAttribute('aria-pressed',String(+b.dataset.length===this.length))
    for(const b of this.box.querySelectorAll('[data-size]'))b.setAttribute('aria-pressed',String(+b.dataset.size===this.size))
    const mix=this.get('[data-mix]')
    mix.setAttribute('aria-pressed',String(this.audio))
    mix.disabled=!this.canMix
    mix.textContent=tr(!this.canMix?'Muted':this.audio?'On':'Off')
    const status=this.get('[role=status]'),make=this.get('[data-make]')
    make.disabled=true
    status.textContent=tr('Checking encoder…')
    try{
      const api=await import('./clipEncoder.js')
      const format=await api.clipFormat(sizes[this.size],this.audio)
      if(this.plan!==plan||this.abort.signal.aborted)return
      if(!format){
        status.textContent=tr(this.audio?'No compatible encoder. Try audio off.':'No compatible video encoder in this browser.')
        return
      }
      const first=!this.format
      this.format=format
      this.encode=api.encodeClip
      status.textContent=format.ext.toUpperCase()+' · '+fps+' fps'
      make.disabled=false
      if(this.box===document.activeElement||first&&document.activeElement===this.get('[data-length]'))make.focus()
    }catch{
      if(this.plan===plan)status.textContent=tr('Video export unavailable in this browser.')
    }
  }
  close(){
    if(this.working){
      this.abort.abort()
      this.get('[role=status]').textContent=tr('Cancelling…')
      return
    }
    this.abort.abort()
    const video=this.get('video')
    if(video){video.pause();video.removeAttribute('src');video.load()}
    if(this.url)URL.revokeObjectURL(this.url)
    this.box.close()
    this.box.remove()
    document.body.classList.remove('clipping')
    if(this.hiddenTransport&&document.body.dataset.screen==='replay')document.body.classList.add('noFrame')
    this.replay.desk=null
  }
  async make(){
    const button=this.get('[data-make]')
    if(button.disabled||this.working)return
    this.working=true
    const status=this.get('[role=status]'),quit=this.get('[data-close] b')
    button.hidden=this.get('.clipOptions').hidden=true
    this.get('.clipProgress').hidden=false
    this.box.classList.add('rendering')
    quit.textContent=tr('Cancel')
    const {signal}=this.abort
    try{
      const report=(progress,message)=>{
        if(signal.aborted)return
        this.get('progress').value=progress
        status.textContent=message
      }
      report(0,tr('Preparing clip…'))
      const blob=await this.encode(this.replay,this.plan,this.format,this.audio,signal,report)
      signal.throwIfAborted()
      const video=document.createElement('video')
      video.controls=true
      video.playsInline=true
      video.src=this.url=URL.createObjectURL(blob)
      video.addEventListener('error',()=>{
        if(this.url&&!signal.aborted)status.textContent=tr('Preview unavailable. Save to watch locally.')
      })
      const preview=this.get('.clipPreview')
      preview.append(video)
      this.get('h2').textContent=tr('Clip ready')
      preview.hidden=false
      const {view,vehicle:v}=this.replay
      const link=this.get('a'),ext=this.format.ext
      link.href=this.url
      link.download=`1300Rally - ${view.car.name} - ${view.car.livery.name} - ${v.track.name} ${Math.round(v.s)}m.${ext}`
      link.hidden=false
      link.focus()
      status.textContent=ext.toUpperCase()+' · '+sizes[this.size].height+'p · '+decimal((blob.size/1e6).toFixed(1))+' MB'
    }catch(err){
      if(!signal.aborted){
        console.warn('Clip export failed',err)
        status.textContent=tr('Export failed. Try a shorter clip or 720p.')
        button.hidden=this.get('.clipOptions').hidden=false
      }
    }finally{
      this.working=false
      this.box.classList.remove('rendering')
      this.get('.clipProgress').hidden=true
      quit.textContent=tr('Back')
      if(signal.aborted)this.close()
    }
  }
}

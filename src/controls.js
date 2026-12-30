import {WheelFeedback} from './feedback.js'
import {neutralInput} from './physics.js'

const drivingKeys=['Enter','Escape','KeyC','Backspace','KeyQ','KeyE',null,null,'KeyR','Escape','KeyV','KeyL','ArrowUp','ArrowDown','ArrowLeft','ArrowRight']
const menuKeys=['Enter','Escape','PadX','PadY','KeyQ','KeyE',null,null,'PadView','Enter','PadL3','PadR3']
const menus=new Set(['mode','home','cars','settings','garage','stages','setup','battle','pause','results','podium','controls','credits','error'])

function buttonsDown(pad){
  let mask=0
  for(let i=0;i<Math.min(pad.buttons.length,16);i++){
    const b=pad.buttons[i]
    if(b?.pressed||(b?.value??b)>.5)mask|=1<<i
  }
  return mask
}

// Resolve a diagonal to one direction, retaining the chosen axis near
// the diagonal. The lower release threshold keeps stick noise from
// turning one push into a series of taps.
function direction(pad,buttons,previous){
  if(buttons&0xf000){
    for(let i=12;i<16;i++)if(buttons&(1<<i))return drivingKeys[i]
  }
  const [x=0,y=0]=pad.axes
  const horizontal=x<0?'ArrowLeft':'ArrowRight',vertical=y<0?'ArrowUp':'ArrowDown'
  const dx=Math.abs(x),dy=Math.abs(y)
  if(previous===horizontal&&dx>.34&&dx+.15>=dy)return horizontal
  if(previous===vertical&&dy>.34&&dy+.15>=dx)return vertical
  if(Math.max(dx,dy)<.55)return null
  return dx>dy?horizontal:vertical
}

export class Controls {
  constructor(onAction){
    this.keys=new Set()
    this.onAction=onAction
    this.pending=0
    this.pads=new Map()
    this.feedback=new WheelFeedback()
    this.device='keyboard'
    this.padIndex=null
    window.addEventListener('keydown',e=>{
      if(e.altKey||e.ctrlKey||e.metaKey)return
      // Enter on a focused link should leave the menu selection alone.
      if(e.code==='Enter'&&e.target?.closest?.('a[href]'))return
      if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space','Enter','Backspace'].includes(e.code))e.preventDefault()
      this.keys.add(e.code)
      if(!e.repeat){
        this.repeatAt=Infinity
        if(e.code.startsWith('Arrow'))this.device='arrows'
        else if(this.device==='pad'||/^Key[WASD]$/.test(e.code))this.device='keyboard'
        this.emit(e.code)
      }
    })
    window.addEventListener('keyup',e=>this.keys.delete(e.code))
    window.addEventListener('blur',()=>{this.blurred=true;this.clear()})
    window.addEventListener('focus',()=>{this.blurred=false})
    window.addEventListener('gamepaddisconnected',e=>{
      this.pads.delete(e.gamepad.index)
      if(this.padIndex===e.gamepad.index){
        this.padIndex=null
        if(this.device==='pad')this.device='keyboard'
        this.clear()
        this.emit('Blur')
      }
    })
  }
  emit(code){
    if(code==='KeyQ'||code==='KeyE')this.pending=code==='KeyQ'?-1:1
    this.onAction(code)
  }
  clear(){
    this.feedback.clear();this.keys.clear();this.pending=0;this.pad=null
    // Keep button edges latched when an action opens another page.
    this.repeatAt=Infinity
  }
  get lookingBack(){
    return this.keys.has('KeyX')||(this.pad?.axes?.[3]||0)>.55
  }
  poll(screen='race',now=performance.now()){
    const menu=menus.has(screen)
    let gamepads
    try {gamepads=navigator.getGamepads?.()} catch{}
    if(!gamepads?.length&&!this.pads.size)return
    for(const index of this.pads.keys())if(!gamepads?.[index])this.pads.delete(index)
    // Track edges per device. A sleeping controller in slot zero must
    // never mask a deliberate press on another connected controller.
    let pad,state,priority=0
    for(const g of gamepads??[]){
      if(!g||g.connected===false)continue
      // Some browsers expose a normal stick and face buttons without
      // tagging the layout. Accept these for menus, excluding XR inputs.
      const standard=g.mapping==='standard'
      if(!standard&&(g.mapping||g.buttons.length<2||g.axes.length<2&&g.buttons.length<16))continue
      let s=this.pads.get(g.index)
      if(!s){
        s={buttons:0,active:false,direction:null}
        this.pads.set(g.index,s)
      }
      const buttons=buttonsDown(g),next=direction(g,buttons,s.direction)
      const active=menu?!!next:Math.abs(g.axes[0]||0)>.27||Math.abs(g.axes[3]||0)>.55||
        g.buttons[6]?.value>.14||g.buttons[7]?.value>.14
      s.pressed=buttons&~s.buttons
      s.moved=!!next&&next!==s.direction
      s.engaged=active&&!s.active
      // Holding confirm through Resume or Skip must not pull the handbrake.
      s.blockHand=!!(buttons&1)&&(menu||screen==='film'||s.blockHand)
      s.buttons=buttons;s.direction=next;s.active=active
      // Keep tracking an untagged pad across loading screens, without
      // guessing its axes for driving, pedals or photo controls.
      if(!standard&&!menu&&screen!=='film')continue
      const score=s.pressed?5:s.moved||s.engaged?4:g.index===this.padIndex?3:standard?2:1
      if(score>priority){pad=g;state=s;priority=score}
    }
    if(!pad){
      this.pad=null;this.padIndex=null;this.repeatAt=Infinity
      if(this.device==='pad')this.device='keyboard'
      return
    }
    if(this.padIndex!==pad.index||screen!==this.screen)this.repeatAt=Infinity
    this.padIndex=pad.index
    this.screen=screen
    if(this.blurred)return
    this.pad=pad
    if(state.engaged)this.device='pad'
    if(menu){
      for(let i=0;i<menuKeys.length;i++){
        if(!menuKeys[i]||!(state.pressed&(1<<i)))continue
        this.device='pad'
        this.repeatAt=Infinity
        return this.onAction(i===9&&screen==='pause'?'Escape':menuKeys[i])
      }
      if(state.direction&&(state.moved||now>=this.repeatAt)){
        this.device='pad'
        this.repeatAt=now+(state.moved?400:145)
        this.onAction(state.direction)
      }
      return
    }
    for(let i=0;i<drivingKeys.length;i++){
      if(!drivingKeys[i]||!(state.pressed&(1<<i)))continue
      this.device='pad'
      this.emit(drivingKeys[i])
    }
  }
  read(){
    const a=neutralInput(),has=(...keys)=>+keys.some(k=>this.keys.has(k))
    const b=this.pad?.buttons||[]
    const stick=this.pad?.axes[0]||0
    a.gas=Math.max(has('KeyW','ArrowUp'),b[7]?.value||0)
    a.brake=Math.max(has('KeyS','ArrowDown'),b[6]?.value||0)
    a.turn=has('KeyD','ArrowRight')-has('KeyA','ArrowLeft')
    if(!a.turn && Math.abs(stick)>.09){
      a.turn=Math.sign(stick)*(Math.abs(stick)-.09)/.91
      a.analog=true
    }
    a.shift=this.pending;this.pending=0
    a.hand=!!has('Space') || (!!b[0]?.pressed&&!this.pads.get(this.padIndex)?.blockHand)
    return a
  }
}

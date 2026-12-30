import {replayReader,ticksPerSecond} from './replay.js'
import {insideMode,views} from './drivingViews.js'
import {Sound} from './audio.js'
import {FieldAudio} from './battle/sound.js'

export const fps=30
export const sampleRate=48000

// Every supported replay rate divides the solver frequency exactly.
// Align one frame to the selected tick even when selected just after a cut.
export function clipPlan(tape,tick,length,rate){
  const step=ticksPerSecond*rate/fps
  tick=Math.max(tape.start,Math.min(tape.tick,Math.round(tick)))
  const before=Math.floor((tick-tape.start)/step),after=Math.floor((tape.tick-tick)/step)
  // The end boundary of a recording isn't an extra frame of video.
  const capacity=Math.max(1,Math.floor((tape.tick-tape.start)/step))
  const frames=Math.min(Math.round(length*fps),capacity)
  const lead=Math.min(before,Math.max(frames-1-after,Math.floor(frames*.4)))
  const start=tick-lead*step
  const end=start+(frames-1)*step
  const until=Math.min(tape.tick,end+step)
  return {start,step,frames,rate,duration:frames/fps,end,until}
}

// Use a separate reader and a separate camera director. An export must
// never advance the live car or the paused replay's reader or tripod.
export class ClipFrames{
  constructor(replay,plan){
    const {view,tape,index,settings}=replay
    this.plan=plan
    this.view=view
    this.tape=tape
    this.reader=replayReader(tape)
    this.camera=index
    this.shake=settings.shake
    if(index>=views.length)this.director=view.director(tape)
  }
  draw(i){
    const {view,tape,plan,reader,director}=this
    const tick=plan.start+i*plan.step
    const cut=!i||tape.cuts.some(at=>at>tick-plan.step&&at<=tick)
    if(cut)view.preroll(tape,tick,reader)
    const v=reader.atTick(tick)
    const {mode,shot}=director?director.at(tick):{mode:this.camera}
    reader.present?.(view)
    if(shot!==this.previous)view.frame=0
    this.previous=shot
    // Warm up the history at shot changes. Never blend across an edit.
    const dt=cut?0:plan.rate/fps
    view.draw(v,mode,dt,this.shake,shot,0)
    if(view.frame===1&&view.quality==='high')for(let j=0;j<3;j++)view.draw(v,mode,0,this.shake,shot,0)
    return {v,view,mode:v.excursion?2:insideMode(mode),mic:v.excursion?null:shot?.mic,fieldView:tape.battle?view:null}
  }
}

export async function clipAudio(settings,plan,track,car){
  const ctx=new OfflineAudioContext(2,plan.frames*(sampleRate/fps),sampleRate)
  const sound=new Sound()
  // Set the initial gains before creating the graph. A fade from the
  // live player's default volume leaks into the first muted audio packet.
  const volume=settings.muted?0:settings.volume
  sound.set(!volume,volume,settings)
  await sound.load(track,car)
  await sound.unlock(ctx)
  const ready=performance.now()+1500
  let field
  return {
    add(i,{v,view,mode,mic,fieldView},profile){
      sound.renderTime=i/fps
      sound.update(v,profile,mode,mic,plan.rate,view)
      if(fieldView){
        field??=new FieldAudio()
        field.update(sound,fieldView,mode===0,plan.rate,mic)
      }
    },
    async render(){
      field?.dispose(plan.duration)
      sound.panelMix?.dispose(plan.duration)
      const level=sound.master.gain
      level.setValueAtTime(volume,Math.max(0,plan.duration-.087))
      // Leave space for the codec's end padding even on a short recording.
      level.linearRampToValueAtTime(0,plan.duration-.012)
      // Chromium can lock up for good if an offline render starts while its
      // ear measurements are still loading. Drawing the frames is normally
      // slower than that, but a very short clip must wait.
      const early=ready-performance.now()
      if(early>0&&settings.output!=='Stereo')await new Promise(done=>setTimeout(done,early))
      return ctx.startRendering()
    }
  }
}

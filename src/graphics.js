// The CSS viewport and HUD stay at window size. Only the 3D drawing
// buffer changes. Fixed presets use the short edge to keep the camera's
// aspect ratio on ultrawide displays and in portrait windows.
export const resolutions=['auto','540p','720p','900p','1080p','1440p','2160p','native']

const sampleCounts={msaa2:2,msaa4:4}
export const aaModes=['auto',...Object.keys(sampleCounts),'taa','off']

// MAX_SAMPLES alone can include counts that do not work with our HDR
// colour and 24-bit depth pair. Some drivers only expose 4x, even for
// a 2x request. Query once at startup, with the canvas bound.
export function samplingSupport(gl,hdr){
  const counts=format=>gl.getInternalformatParameter(gl.RENDERBUFFER,format,gl.SAMPLES)??[]
  const color=counts(hdr?gl.RGBA16F:gl.RGBA8),depth=counts(gl.DEPTH_COMPONENT24)
  const supported=Object.values(sampleCounts).filter(n=>color.includes(n)&&depth.includes(n))
  return {hdr,canvas:gl.getParameter(gl.SAMPLES),counts:supported}
}

export function samplingPlan(support,quality,preferred){
  const {hdr,counts,canvas}=support
  const post=hdr&&(quality==='auto'||quality==='high')
  const choices=aaModes.filter(m=>m==='taa'?post:!sampleCounts[m]||counts.includes(sampleCounts[m]))
  // Keep the saved choice intact if the browser or graphics preset changes.
  const mode=choices.includes(preferred)?preferred:
    preferred==='msaa4'&&counts.includes(2)?'msaa2':'auto'
  const automatic=mode==='auto'
  const samples=automatic?(counts[0]??0):(sampleCounts[mode]??0)
  return {mode,choices,samples,temporal:automatic||mode==='taa',
    // The cockpit is a separate, unjittered layer, even with temporal AA.
    cabin:mode==='taa'?(counts[0]??0):samples,
    // Simple views normally render directly to the browser's framebuffer.
    direct:automatic||canvas===samples?null:samples}
}

export function outputSize(width,height,dpr,quality,resolution,maxSide=8192){
  width=Math.max(1,width)
  height=Math.max(1,height)
  const pixels=width*height
  const density=Number.isFinite(dpr)&&dpr>0?dpr:1
  const automatic=!resolutions.includes(resolution)||resolution==='auto'
  const budget=quality==='low'?840000:quality==='medium'?1550000:2650000
  const requested=automatic?Math.min(density,1.6,Math.sqrt(budget/pixels)):
    resolution==='native'?density:parseInt(resolution,10)/Math.min(width,height)
  // The HDR pipeline has several full-size targets. Bound allocation even
  // on a high-DPI multi-monitor desktop or a very thin window.
  const scale=Math.min(requested,Math.sqrt(3840*2160/pixels),maxSide/Math.max(width,height))
  const dimension=n=>Math.max(1,automatic||scale<requested?Math.floor(n*scale):Math.round(n*scale))
  return {width:dimension(width),height:dimension(height)}
}

// Measure completed frame intervals in wall time, independently of
// simulation ticks, slow motion and the adaptive scenery controller.
export class FrameRate{
  constructor(){this.reset()}
  reset(){
    this.start=null
    this.frames=0
  }
  sample(now){
    if(this.start===null){this.start=now;return null}
    this.frames++
    const elapsed=now-this.start
    if(elapsed<750)return null
    const fps=Math.round(1000*this.frames/elapsed)
    this.start=now
    this.frames=0
    return fps
  }
}

// Auto spends less time on distant scenery when the browser falls behind.
// Instruments, hands, mirrors, the near pass and UI always retain their own
// pixel grid. At the first step keep every pixel and trim Auto AA only.
export const detailSteps=[1,1,.87,.75,.64]
export function worldScale(step,width,height){
  // Small windows get very little benefit from further reductions.
  return Math.min(1,Math.max(detailSteps[step]??1,854/width,480/height))
}

export class FrameBudget{
  constructor(){this.reset()}
  reset(){
    this.step=0
    this.restart()
  }
  restart(){
    this.headroom=0
    this.cooldown=18
    this.clear()
  }
  clear(){
    this.seconds=0
    this.longest=0
    this.frames=0
  }
  observe(dt){
    if(!(dt>0)||!Number.isFinite(dt))return this.step
    if(this.cooldown>0){this.cooldown--;return this.step}
    // An unusually slow upload, task switch or shader compile should not
    // change the preset. Exclude the longest frame in each sample.
    const delta=Math.min(.09,dt)
    this.seconds+=delta
    this.longest=Math.max(this.longest,delta)
    this.frames++
    if(this.frames<60&&this.seconds<1.38)return this.step
    const ms=(this.seconds-this.longest)*1000/(this.frames-1)
    this.clear()
    const before=this.step
    if(ms>17.83){
      const offset=ms>27?2:1
      this.step=Math.min(detailSteps.length-1,this.step+offset)
      this.headroom=0
    }else if(ms<14.15&&this.step>0){
      if(++this.headroom>=5)this.step--
    }else this.headroom=0
    if(before!==this.step)this.restart()
    return this.step
  }
}

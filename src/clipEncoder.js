import {tr} from './language.js'
import {
  Output,BufferTarget,NullTarget,Mp4OutputFormat,WebMOutputFormat,CanvasSource,AudioBufferSource,EncodedAudioPacketSource,
  canEncodeAudio,canEncodeVideo
} from 'mediabunny'
import {ClipFrames,clipAudio,fps,sampleRate} from './clip.js'
import {saveChase} from './chaseClearance.js'

// Use the browser's own encoders and a memory-only container. Choose a
// complete pair up front so an unsupported AAC encoder never loses audio.
const nativeCodecs={canEncodeAudio,canEncodeVideo}
export async function clipFormat(size,audible,{canEncodeAudio,canEncodeVideo}=nativeCodecs){
  const audioSize={numberOfChannels:2,sampleRate,bitrate:160000}
  // Real-time mode may drop frames. Prefer software AVC in quality mode
  // where available, since a busy GPU can stall on the last few frames.
  const pairs=[['avc','aac','mp4','prefer-software'],['avc','aac','mp4'],['vp9','opus','webm'],['vp8','opus','webm']]
  for(const [video,audio,ext,hardwareAcceleration='no-preference'] of pairs){
    const videoSize={...size,bitrate:size.height>=1080?15000000:8500000,frameRate:fps,latencyMode:'quality',hardwareAcceleration}
    if(!(await canEncodeVideo(video,videoSize).catch(()=>false)))continue
    if(audible&&!(await canEncodeAudio(audio,audioSize).catch(()=>false)))continue
    return {video,audio,ext,videoSize,audioSize}
  }
  return null
}

const paint=()=>new Promise(resolve=>requestAnimationFrame(resolve))
const container=ext=>ext==='mp4'?new Mp4OutputFormat({fastStart:'in-memory'}):new WebMOutputFormat()

// Once all frames have been submitted, some encoders keep their last
// packets queued. Closing the dialog can release the game immediately.
export async function finishClip(output,signal){
  signal.throwIfAborted()
  let stop
  const cancelled=new Promise((_,reject)=>{
    stop=()=>reject(signal.reason)
    signal.addEventListener('abort',stop,{once:true})
  })
  try{
    await Promise.race([output.finalize(),cancelled])
  }finally{
    signal.removeEventListener('abort',stop)
  }
}

// AAC encoders can emit a complete packet of padding after the last
// partial one. Keep priming timestamps intact for gapless playback, and
// let the last packet end on the same boundary as the last video frame.
export function limitPacket(packet,duration){
  const left=duration-packet.timestamp
  if(left<.5/sampleRate)return null
  return packet.duration>left?packet.clone({duration:left}):packet
}

async function writeAudio(track,format,samples,signal){
  const encoded=[]
  let codecDelay
  const source=new AudioBufferSource({
    codec:format.audio,bitrate:format.audioSize.bitrate,
    onEncodedPacket(packet,meta){
      // Matroska stores these packets at positive times with CodecDelay.
      // Its reported duration includes that offset, unlike MP4 edit lists.
      codecDelay??=format.ext==='webm'?Math.max(0,-packet.timestamp):0
      const trimmed=limitPacket(packet,samples.duration-codecDelay)
      if(trimmed)encoded.push([trimmed,meta])
    }
  })
  const pass=new Output({format:container(format.ext),target:new NullTarget()})
  try{
    pass.addAudioTrack(source)
    await pass.start()
    await source.add(samples)
    await pass.finalize()
  }finally{
    if(pass.state==='started')await pass.cancel()
  }
  for(const [packet,meta] of encoded){
    signal.throwIfAborted()
    await track.add(packet,meta)
  }
}

export async function encodeClip(replay,plan,format,audible,signal,report){
  const {videoSize,ext}=format
  const {view,settings}=replay
  const frames=new ClipFrames(replay,plan)
  const target=new BufferTarget()
  const output=new Output({format:container(ext),target})
  const mix=audible?await clipAudio(settings,plan,replay.vehicle.track,view.car.sound):null
  signal.throwIfAborted()
  const {preset,budget,lastMode,lastShot}=view,step=budget.step,restoreChase=saveChase(view)
  const ink=view.world?.paths?.capture?.()
  try{
    view.resize(preset==='auto'?'high':preset,videoSize)
    let packets=0,finishing=false
    const showQueue=()=>{
      const progress=packets/plan.frames
      report(.95+.04*progress,packets<plan.frames?tr('Encoding video')+' · '+packets+' / '+plan.frames:tr('Packing {format}…',{format:ext.toUpperCase()}))
    }
    const source=new CanvasSource(view.r.domElement,{
      codec:format.video,bitrate:videoSize.bitrate,keyFrameInterval:1,
      latencyMode:videoSize.latencyMode,hardwareAcceleration:videoSize.hardwareAcceleration,
      onEncodedPacket(){packets++;if(finishing)showQueue()}
    })
    output.addVideoTrack(source,{frameRate:fps})
    const track=mix?new EncodedAudioPacketSource(format.audio):null
    if(track)output.addAudioTrack(track)
    output.setMetadataTags({title:'1300Rally · '+replay.vehicle.track.name+' · '+view.car.livery.name})
    await output.start()
    let last=0
    for(let i=0;i<plan.frames;i++){
      if(performance.now()-last>46){
        const progress=i/plan.frames
        report(progress*(mix ? .88 : .95),tr('Rendering {n}%',{n:Math.floor(100*progress)}))
        await paint()
        last=performance.now()
      }
      signal.throwIfAborted()
      const shot=frames.draw(i)
      // CanvasSource snapshots the drawing buffer before the next browser
      // paint. Let the encoder apply backpressure on slower hardware.
      const encoded=source.add(i/fps,1/fps)
      mix?.add(i,shot,view.car.sound)
      await encoded
    }
    source.close()
    signal.throwIfAborted()
    if(track){
      report(.88,tr('Mixing game audio…'))
      const samples=await mix.render()
      signal.throwIfAborted()
      report(.93,tr('Encoding audio…'))
      await writeAudio(track,format,samples,signal)
      track.close()
    }
    finishing=true
    showQueue()
    await finishClip(output,signal)
    signal.throwIfAborted()
    if(packets!==plan.frames)throw Error('Incomplete video · '+packets+' / '+plan.frames+' frames')
    report(1,tr('Restoring replay…'))
    return new Blob([target.buffer],{type:'video/'+ext})
  }finally{
    try{
      if(output.state==='started')await output.cancel()
    }finally{
      if(!view.r.getContext().isContextLost()){
        view.resize(preset)
        view.budget.step=step
        view.preroll(replay.tape,replay.tick)
        if(ink)view.world.paths.restore(ink)
        replay.reader.present?.(view)
        Object.assign(view,{lastMode,lastShot})
        restoreChase()
        replay.dirty=true
      }
    }
  }
}

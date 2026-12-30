// Long work in small steps. A builder that yields between its pieces runs in
// one go for the checks, or with pauses, so that the page keeps drawing the
// loading screen and answering while a stage goes up. The order of the work
// is the same either way, and so is the result.
export function finish(steps){
  for(;;){
    const {done,value}=steps.next()
    if(done)return value
  }
}
export const whole=builder=>(...args)=>finish(builder(...args))

// Rest until the browser has had its turn. Timers may be rounded up to 4 ms
// or, in a tab behind another one, to a second. Messages are not.
const waiting=[]
let channel
export function rest(){
  if(!channel){
    channel=new MessageChannel()
    channel.port1.onmessage=()=>{
      waiting.shift()?.()
      // Outside a browser an open channel would keep the program running.
      if(!waiting.length)channel.port1.unref?.()
    }
  }
  channel.port1.ref?.()
  return new Promise(resolve=>{waiting.push(resolve);channel.port2.postMessage(0)})
}
// Half a frame of work at a time leaves the other half to the page.
export const slice=8
export class Pace {
  constructor(limit=slice){this.limit=limit;this.start=performance.now()}
  get due(){return performance.now()-this.start>=this.limit}
  async rest(){
    await rest()
    this.start=performance.now()
  }
}
export async function inSteps(steps,pace=new Pace()){
  for(;;){
    const {done,value}=steps.next()
    if(done)return value
    if(pace.due)await pace.rest()
  }
}

// Normalised visible height of the distant pass. The bonnet, doors and
// headlining are opaque and render later. Include guard pixels for the
// moving head, wiper optics, off-axis mirrors and the post-process filters.
// For very wide displays either side door can reach the bottom corner.
// The Logan's side windows reach further down than those of the older cars.
export function windscreenBand(shoulder,aspect,look=0,tall=false){
  if(!Number.isFinite(aspect)||aspect>2.12||aspect<.65)return null
  if(shoulder){
    const lower=Math.min(.325,.6-(tall?.17:.153)*aspect)
    const upper=aspect<=1.84?.887:Math.min(1,.887+.52*(aspect-1.84))
    return [lower,upper]
  }
  const lower=Math.max(0,Math.min(.24,tall?.545-.405*aspect+look*.75:.493-.186*aspect+look*.33))
  return lower>.03?[lower,1]:null
}

export function clipBuffer(target,band,margin=0){
  target.scissorTest=!!band
  if(!band)return
  const bottom=Math.max(0,Math.floor(target.height*(band[0]-margin)))
  const top=Math.min(target.height,Math.ceil(target.height*(band[1]+margin)))
  target.scissor.set(0,bottom,target.width,top-bottom)
}

export function finishBand(renderer,scene,camera,band){
  if(!band)return renderer.render(scene,camera)
  const {width,height}=renderer.domElement
  const ratio=renderer.getPixelRatio()
  const y=Math.floor(band[0]*height)
  renderer.setScissor(0,y/ratio,width/ratio,(Math.ceil(band[1]*height)-y)/ratio)
  renderer.setScissorTest(true)
  try{renderer.render(scene,camera)}finally{
    renderer.setScissorTest(false)
    renderer.setScissor(0,0,width/ratio,height/ratio)
  }
}

// Text sizes in the style sheets are written in --vw and --vh, which are
// plain window units by default. When a page is zoomed, Safari applies the
// zoom to a font size in vw or vh a second time: at 150 % every heading
// outgrows its box by half. There, the two units are given in pixels.
const probe='position:fixed;left:0;top:0;visibility:hidden;pointer-events:none;'+
  'width:10vw;height:10vh;font-size:10vh;line-height:0'

export function textScale(page=document){
  const root=page.documentElement,ruler=page.createElement('i')
  ruler.style.cssText=probe
  page.body.append(ruler)
  const {width,height}=ruler.getBoundingClientRect()
  const zoom=parseFloat(page.defaultView.getComputedStyle(ruler).fontSize)/height
  ruler.remove()
  const wrong=Math.abs(zoom-1)>.01&&Number.isFinite(zoom)
  for(const [unit,size] of [['--vw',width],['--vh',height]]){
    if(wrong)root.style.setProperty(unit,size/10+'px')
    else root.style.removeProperty(unit)
  }
  return wrong?zoom:1
}

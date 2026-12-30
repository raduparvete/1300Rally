import {iron,rubber,galvanised,alloy,enamel,brass,bright} from '../dacia1300/machining.js'

// What the injected 1.6 adds to the engine the 1310 always had. Its throttle
// body and air box are those of the 1304. No clear picture of this bay in a
// CN4 has turned up, so the places of the small parts are an estimate.
export const engineName='1.6 SPI • 1,557 cc'
const white=alloy(0xe6e5de,.42,.02),black=alloy(0x1b1c1e,.52,.05),aluminium=alloy(0xb9bcbd,.42,.6)
const loom=alloy(0x17181a,.62,.01),connector=alloy(0x8b8f91,.5,.05)

export function injectionParts(b){
  // White cap in the black rocker cover.
  b.cyl(white,[0,.783,-1.688],.03,.013,'y',28,.031)
  b.cyl(white,[0,.791,-1.688],.013,.004,'y',18)
  // Carbon canister beside the radiator, purged through the throttle body.
  b.cyl(black,[-.45,.622,-1.352],.047,.146,'y',26)
  b.cyl(black,[-.45,.699,-1.352],.05,.012,'y',26)
  b.ring(iron,[-.45,.64,-1.352],.048,.003,'y',26)
  b.cyl(galvanised,[-.43,.712,-1.352],.007,.018,'y',10)
  b.pipe(rubber,[[-.43,.721,-1.352],[-.39,.76,-1.3],[-.22,.772,-1.235],[.02,.77,-1.24],[.12,.748,-1.33],[.146,.72,-1.44]],.0055,40,7)
  // Lambda probe in the downpipe, its lead tied to the loom.
  b.cyl(brass,[.262,.47,-1.37],.011,.036,'x',10)
  b.pipe(loom,[[.282,.47,-1.37],[.318,.51,-1.31],[.3,.6,-1.2],[.262,.69,-1.09],[.255,.722,-1.05]],.004,22,6)
}
export function injectionBay(b){
  // Control unit on the bulkhead with its long plug, and the relays beside it.
  b.box(aluminium,[.43,.757,-1.022],[.135,.07,.026],.004)
  b.ribs(.43,.757,-1.036,.12,.056,.005,9,0,aluminium)
  b.box(black,[.43,.716,-1.026],[.11,.02,.03],.004)
  for(let i=0;i<3;i++){
    b.box(i===1?connector:black,[-.075+i*.032,.836,-1.014],[.026,.032,.026],.003)
    b.pipe(loom,[[-.075+i*.032,.82,-1.018],[-.06+i*.02,.8,-1.012],[.05,.79,-1.004]],.0028,10,5)
  }
  b.pipe(loom,[[.38,.708,-1.03],[.33,.69,-1.02],[.2,.8,-1.004],[.05,.79,-1.004]],.0085,26,8)
  b.box(enamel,[.43,.8,-1.02],[.142,.006,.018],.002)
  for(const s of [-1,1])b.bolt([.43+s*.056,.804,-1.022],.005,'y',bright)
}

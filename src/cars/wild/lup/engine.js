import {tau} from '../../dacia1300/extSurface.js'
import {alloy,bright,casting,galvanised,graphite,iron,red,rubber} from '../../dacia1300/machining.js'
import {induction,loom,primaries,twinCam} from '../../raid/k4m.js'

// Clio RS two-litre, lengthways on the 4×4 gearbox. The block, the head and the
// coils are close relatives of the 1304 R's 1.6. On top sits the road car's
// black intake chamber with its four runners, and no rally plumbing.
const centres=[-1.68,-1.59,-1.5,-1.41],mid=-1.545
const shell=alloy(0x1b1c1e,.66,.02),satin=alloy(0x9b9c9b,.44,.66),lead=alloy(0x202021,.8,.036),gold=alloy(0xb9a06a,.41,.69)

function chamber(b){
  b.box(satin,[-.144,.624,mid],[.023,.074,.377],.009)
  b.cyl(gold,[-.183,.689,mid],.012,.394,'z',14)
  for(const z of centres){
    // Flat, square-shouldered runners in black plastic with a moulded seam.
    const path=[[-.141,.621,z],[-.188,.634,z],[-.207,.68,z],[-.194,.738,z],[-.15,.772,z],[-.085,.783,z],[-.022,.782,z]]
    b.pipe(shell,path,.031,24,12)
    b.pipe(graphite,path.map(([x,y,d],i)=>[x-.023*(i<4),y+.0305*(i>=4),d]),.0024,20,5)
    b.box(shell,[-.147,.628,z],[.02,.082,.07],.006)
    b.cyl(iron,[-.168,.676,z],.011,.053,[0,0,.737],10)
    b.cyl(red,[-.191,.694,z],.012,.018,[0,0,.737],10)
    b.pipe(lead,[[-.19,.695,z],[-.199,.712,z+.023],[-.219,.703,z+.026]],.0033,10,5)
    for(const d of [-1,1])b.bolt([-.157,.655-.052*(d<0),z+d*.03],.006,'x',galvanised)
  }
  b.pipe(lead,[[-.218,.699,-1.657],[-.223,.702,-1.461],[-.217,.661,-1.315],[-.19,.573,-1.15]],.0054,13,6)
  b.box(shell,[.047,.781,-1.529],[.142,.074,.31],.026)
  for(let i=0;i<7;i++)b.box(shell,[.047,.8195,-1.652+i*.041],[.112,.006,.008],.002)
  for(const x of [-.02,.114])for(const z of [-1.655,-1.41])b.bolt([x,.803,z],.0075,'y',galvanised,true)
  // Raised letters on a satin plate, to be read from the driver's side.
  b.box(satin,[.047,.8215,-1.53],[.07,.006,.17],.002)
  const words={
    2:[[-.5,-.9],[-.5,.9],[0,.9],[0,-.9],[.5,-.9],[.5,.9]],'.':[[.42,-.12],[.5,.12]],
    0:[[-.5,-.8],[.5,-.8],[.5,.8],[-.5,.8],[-.5,-.8]],1:[[-.28,-.5],[-.5,0],[.5,0]],
    6:[[-.5,.8],[-.5,-.8],[.5,-.8],[.5,.8],[0,.8],[0,-.8]],V:[[-.5,-.9],[.5,0],[-.5,.9]]}
  let z=-1.6
  for(const c of '2.0 16V'){
    const wide=c==='.'?.007:c===' '?.012:.018
    const at=([u,v])=>[.047-.044*u,.8255,z+wide*.5+wide*.34*v]
    if(words[c])for(let i=1;i<words[c].length;i++)b.rod(iron,at(words[c][i-1]),at(words[c][i]),.0021,6)
    z+=wide+.003
  }
  // Throttle body, its motor and the idle valve.
  b.cyl(satin,[.061,.783,-1.359],.042,.045,'z',22)
  b.ring(bright,[.061,.783,-1.345],.043,.003,'z',16)
  b.box(graphite,[.114,.781,-1.363],[.052,.049,.066],.009)
  b.box(rubber,[.144,.781,-1.354],[.016,.031,.042],.004)
  b.pipe(lead,[[.146,.791,-1.352],[.18,.79,-1.34],[.176,.686,-1.195],[.26,.734,-1.107]],.005)
}

function plumbing(b){
  // Servo hose, heater hoses to the bulkhead and the catalyst's lambda lead.
  b.pipe(rubber,[[-.02,.772,-1.41],[-.09,.752,-1.31],[-.2,.742,-1.2],[-.262,.748,-1.12],[-.268,.735,-1.08]],.0085,26,8)
  for(const s of [0,1]){
    b.pipe(rubber,[[-.05+s*.085,.612,-1.33],[-.045+s*.1,.6,-1.27],[.07+s*.07,.59,-1.2],[.16+s*.05,.6,-1.1],[.17+s*.05,.62,-1.0]],.0135,24,9)
    b.cyl(bright,[-.05+s*.085,.612,-1.318],.0155,.011,'z',14)
  }
  b.cyl(casting,[-.02,.612,-1.325],.034,.03,'z',18)
  for(let i=0;i<3;i++)b.bolt([-.02+.04*Math.cos(tau*i/3),.612+.026*Math.sin(tau*i/3),-1.307],.0065,'z',galvanised)
}

export function lupEngine(b){
  twinCam(b)
  loom(b)
  chamber(b)
  induction(b)
  primaries(b)
  plumbing(b)
}

// Tyres on cobbles, snow, slush and ice, snow against the car and the bell
// in the Clock Tower. Cut from ElevenLabs Sound Effects v3 takes for
// 1300Rally. Lengths in successive 32 kHz mono frames.
export const winter={
  cobble:[133760,133760,130560,130560],
  setts:Array(4).fill(168960),
  snowRoll:Array(4).fill(172160),
  powder:Array(4).fill(140160),
  slush:Array(4).fill(159360),
  studStone:Array(4).fill(152960),
  studIce:Array(4).fill(146560),
  snowSlide:Array(4).fill(127360),
  iceSlide:Array(3).fill(133760),
  plough:[133760,133760],
  snowBank:[19840,19200,22400,19200,19200,32000,32000,25600,22400,27200,25600,28800,25600,22400,30400,30400,20480,28800],
  clod:[7680,7680,7040,8960,7040,8320,7680,8960,8320,7680,7680,8320,7040,7040,8960,7680,7680],
  iceChunk:[10880,12800,9600,10240,10240,10880,10240,13440,11520,12800,13440],
  snowSkim:Array(10).fill(23040),
  snowBite:Array(10).fill(9600),
  snowWipe:Array(10).fill(17920),
  towerBell:[230400,230400],
}
// The still air over the town. Stereo, stored 20 dB down like the other
// landscapes, in a file of its own to stay under the size limit.
export const winterPlaces={
  winter:[1238400],
}

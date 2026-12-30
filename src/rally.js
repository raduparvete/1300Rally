import {rallyStages} from './stages.js'
// The stage that follows once `done` stages of this event are finished. A
// rally goes on through its own stages and then starts again. A single run,
// on a stage or a hillclimb, leads back to itself.
export const stageAfter=(full,done,index)=>!full?index:done<rallyStages.length?index+1:0

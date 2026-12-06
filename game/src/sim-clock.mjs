export const simRate=value=>value===2||value===4?value:1;

// Movement, passengers and grants all consume the same fixed simulation step.
// Rendering may cap its own delta, but visible frames don't throw away time.
export class SimulationClock {
  constructor(step,now,{maxSteps=48,sleepGap=2000}={}){
    this.step=step;this.maxSteps=maxSteps;this.sleepGap=sleepGap;
    this.reset(now);
  }
  reset(now){
    this.last=now;
    this.debt=0;
  }
  account(now,rate){
    if(rate===0){this.reset(now);return;}
    const elapsed=now-this.last;
    if(elapsed<=0)return;
    // Some platforms stop scheduling frames without delivering a visibility
    // change (sleep, browser suspension, devtools breakpoints).
    if(elapsed>this.sleepGap){this.reset(now);return;}
    this.last=now;
    this.debt+=elapsed*simRate(rate)/1000;
  }
  frame(now,rate,advance){
    this.account(now,rate);
    if(!rate)return 1;
    const step=this.step;
    for(let i=0;i<this.maxSteps&&this.debt+1e-10>=step;i++){
      this.debt=Math.max(0,this.debt-step);
      if(advance(step)===false){
        // A grant or failure stops exactly on its triggering tick, even if
        // the player immediately dismisses the modal before another frame.
        this.debt=0;
        return 1;
      }
    }
    return Math.min(1,this.debt/step);
  }
}

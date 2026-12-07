const freq=midi=>440*2**((midi-69)/12);
const motifs=[
  {notes:[0,2,1],pulses:[0,7,12],octave:5,wave:'sine'},
  {notes:[2,1,3],pulses:[3,10,14],octave:5,wave:'triangle'},
  {notes:[1,3,2],pulses:[2,8,13],octave:0,wave:'sine'},
  {notes:[0,1,4],pulses:[5,9,15],octave:5,wave:'sine'},
  {notes:[3,1,0],pulses:[4,11],octave:0,wave:'triangle'},
  {notes:[2,4,0],pulses:[6,12],octave:5,wave:'sine'},
  {notes:[4,2,1],pulses:[1,9,14],octave:5,wave:'triangle'}
];
const limits={music:7,ambience:4,trains:10,people:8,effects:4,warning:3};
const shapes=['sine','triangle','sine','triangle','sine','triangle','sine','sine'];
const events={
  station:['effects',.48,.055,[0,4],'sine'],change:['effects',.57,.049,[2,4,0],'triangle'],
  contact:['effects',.06,.023,[0],'sine'],nav:['effects',.073,.022,[1],'triangle'],
  route:['effects',.21,.055,[2,3],'triangle'],extend:['effects',.19,.049,[1,3],'sine'],
  erase:['effects',.155,.044,[1,-1],'sine'],invalid:['effects',.093,.033,[-5],'triangle'],
  placement:['effects',.31,.062,[0,2,4],'sine'],car:['effects',.145,.044,[4,1],'triangle'],
  week:['effects',.83,.054,[0,2,4,5],'sine'],confirm:['effects',.32,.061,[1,3,5],'sine'],
  failure:['effects',1.45,.075,[5,3,0,-5],'sine'],relief:['warning',.29,.032,[2,0],'sine'],
  arrival:['trains',.15,.036,[-4],'sine'],spawnPassenger:['people',.075,.010,[4],'sine'],
  board:['people',.078,.013,[3],'triangle'],transfer:['people',.088,.014,[4],'sine'],deliver:['people',.093,.017,[6],'sine']
};

export class Sound {
  constructor(settings){this.settings=settings;this.last={};this.active=0;this.engines=new Map();this.voices={};this.phrases=new Map();}
  activate(fromGesture=false){
    // On iOS a running Web Audio context can still be inaudible in Silent
    // mode. Assign the media session on the first trusted gesture, before
    // creating or resuming audio, just as the sound test does.
    if(fromGesture&&!this.playbackSession&&(this.settings.music||this.settings.effects)&&this.settings.volume>0){
      try{
        if(window.navigator.audioSession){
          window.navigator.audioSession.type='playback';
          this.playbackSession=true;
        }
      }catch{}
    }
    const Audio=window.AudioContext??window.webkitAudioContext;
    if(!Audio)return Promise.resolve(false);
    if(!this.ctx){
      const ctx=this.ctx=new Audio();
      this.out=ctx.createGain();
      const comp=ctx.createDynamicsCompressor();
      comp.threshold.value=-16;comp.knee.value=18;comp.ratio.value=2.5;
      this.out.connect(comp).connect(ctx.destination);
      this.buses={};
      for(const key of ['music','ambience','trains','people','effects','warning']){
        const gain=ctx.createGain();gain.connect(this.out);this.buses[key]=gain;
      }
      const tail=ctx.createConvolver(),data=ctx.createBuffer(2,Math.ceil(ctx.sampleRate*.65),ctx.sampleRate);
      for(let ch=0;ch<2;ch++){
        const samples=data.getChannelData(ch);
        for(let i=0;i<samples.length;i++)samples[i]=(Math.random()*2-1)*(1-i/samples.length)**4*.12;
      }
      const wet=ctx.createGain();wet.gain.value=.18;
      tail.buffer=data;tail.connect(wet).connect(this.out);this.buses.music.connect(tail);this.buses.ambience.connect(tail);this.buses.effects.connect(tail);
      this.noise=ctx.createBuffer(1,Math.ceil(ctx.sampleRate*.095),ctx.sampleRate);
      const samples=this.noise.getChannelData(0);
      for(let i=0;i<samples.length;i++)samples[i]=Math.random()*2-1;
      const delay=ctx.createDelay(.45), softness=ctx.createBiquadFilter(), echo=ctx.createGain();
      delay.delayTime.value=.19;
      softness.frequency.value=1050;
      echo.gain.value=.095;
      this.buses.music.connect(delay).connect(softness).connect(echo).connect(this.out);
      this.next=0;this.pulse=0;this.epoch=0;
      setInterval(()=>this.schedule(),25);
    }
    this.apply();
    return this.ctx.state==='running'?Promise.resolve(true):
      this.ctx.resume().then(()=>this.ctx.state==='running',()=>false);
  }
  async test(){
    if(!await Promise.race([this.activate(true),new Promise(resolve=>setTimeout(()=>resolve(false),1100))]))return false;
    const ctx=this.ctx,now=ctx.currentTime;
    for(const [i,pitch] of [440,554,660].entries()){
      const tone=ctx.createOscillator(),gain=ctx.createGain(),t=now+.018+i*.09;
      tone.frequency.value=pitch;
      gain.gain.setValueAtTime(.0001,t);
      gain.gain.exponentialRampToValueAtTime(.11,t+.02);
      gain.gain.exponentialRampToValueAtTime(.0001,t+.17);
      tone.connect(gain);gain.connect(this.out);
      tone.onended=()=>{tone.disconnect();gain.disconnect();};
      tone.start(t);tone.stop(t+.18);
    }
    return true;
  }
  apply(){
    if(!this.ctx)return;
    const time=this.ctx.currentTime;
    this.out.gain.setTargetAtTime(this.settings.volume*.72,time,.09);
    for(const [key,bus] of Object.entries(this.buses)){
      bus.gain.setTargetAtTime(key==='music'||key==='ambience'||key==='trains'?Number(this.settings.music):Number(this.settings.effects),time,.09);
    }
  }
  pitch(city,degree){
    const len=city.notes.length,index=((degree%len)+len)%len;
    return freq(city.root+12*Math.floor(degree/len)+city.notes[index]);
  }
  note(bus,city,degree,time,length,volume,wave='sine',pan=0){
    if(!this.ctx||this.active>=40||(this.voices[bus]??0)>=limits[bus])return;
    this.voices[bus]=(this.voices[bus]??0)+1;
    const ctx=this.ctx,osc=ctx.createOscillator(),gain=ctx.createGain(),panner=ctx.createStereoPanner(),filter=ctx.createBiquadFilter();
    this.active++;
    osc.type=wave;osc.frequency.value=this.pitch(city,degree);
    panner.pan.value=Math.max(-.8,Math.min(.8,pan));
    filter.type='lowpass';filter.frequency.value=bus==='people'?2200:bus==='warning'?540:1400+(city.id%4)*170;
    filter.Q.value=.25;
    gain.gain.setValueAtTime(.0001,time);
    gain.gain.exponentialRampToValueAtTime(volume,time+Math.min(.015,length*.20));
    gain.gain.exponentialRampToValueAtTime(.0001,time+length);
    osc.connect(filter).connect(gain).connect(panner).connect(this.buses[bus]);
    osc.start(time);osc.stop(time+length+.024);
    osc.onended=()=>{osc.disconnect();filter.disconnect();gain.disconnect();panner.disconnect();this.active--;this.voices[bus]--;};
  }
  event(event,city){
    if(!this.ctx||this.ctx.state!=='running')return;
    const setup=events[event.type];
    if(!setup)return;
    const [bus,length,volume,phrase,wave]=setup,now=this.ctx.currentTime;
    const speed=this.scene?.n.s.speed??1;
    const rate=bus==='people'?(speed===4?.16:speed===2?.085:event.settled?.043:.093):bus==='trains'?.135:.035;
    if((this.last[event.type]??-1)+rate>now)return;
    this.last[event.type]=now;
    const period=60/city.bpm/8;
    const beat=this.epoch+Math.ceil((now-this.epoch)/period)*period;
    const human=(((event.passenger??event.shape??0)*17)%31-15)/1000;
    const start=event.settled?Math.max(now+.006,Math.min(now+.024,beat+human)):
      event.type==='spawnPassenger'?now+(.13+(event.passenger??0)%17*.011)/speed:
      bus==='people'||bus==='trains'?Math.max(now+.007,beat):now+.01;
    if(event.type==='arrival'||event.type==='car')this.percussion(bus,start,event.type==='car'?.027:.012);
    const degree=bus==='people'?((event.shape+[0,1,1,2,1,-1][(event.position??0)%6])%5)+(event.register??0)+(this.harmony??0):event.line??0;
    const timbre=bus==='people'?shapes[event.shape]??wave:wave;
    if(event.type==='route'||event.type==='extend'){
      const id=event.line??0,phrase=this.phrases.get(id)??{};
      phrase.revision=(phrase.revision??0)+1;
      this.phrases.set(id,phrase);
    }
    if(event.type==='week'||event.type==='failure'){
      const root=this.harmony??0;
      const length=event.type==='week'?.68:2.1;
      this.note('ambience',city,root-5,now+.03,length,.047);
      this.note('ambience',city,root+(event.type==='week'?2:0),now+.18,length*.93,.039);
    }
    for(let i=0;i<phrase.length;i++){
      this.note(bus,city,degree+phrase[i],start+i*length*.18,length*(1-i*.11),volume,timbre,event.pan??0);
    }
  }
  percussion(bus,time,volume){
    if(this.active>=38)return;
    const ctx=this.ctx,source=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),gain=ctx.createGain();
    source.buffer=this.noise;
    filter.type='bandpass';filter.frequency.value=1280;filter.Q.value=.85;
    gain.gain.setValueAtTime(.0001,time);
    gain.gain.exponentialRampToValueAtTime(volume,time+.011);
    gain.gain.exponentialRampToValueAtTime(.0001,time+.075);
    source.connect(filter).connect(gain).connect(this.buses[bus]);
    this.active++;
    source.start(time);source.stop(time+.087);
    source.onended=()=>{source.disconnect();filter.disconnect();gain.disconnect();this.active--;};
  }
  engineVoice(city,line){
    const ctx=this.ctx,gain=ctx.createGain(),tone=ctx.createOscillator(),overtone=ctx.createOscillator();
    const filter=ctx.createBiquadFilter(),blend=ctx.createGain(),pan=ctx.createStereoPanner();
    tone.type='sine';overtone.type='triangle';filter.type='lowpass';filter.Q.value=.34;
    tone.frequency.value=this.pitch(city,line-10);
    overtone.frequency.value=this.pitch(city,line-5);
    blend.gain.value=.23;gain.gain.value=0;pan.pan.value=(line-3)*.14;
    tone.connect(filter);overtone.connect(blend).connect(filter);
    filter.connect(gain).connect(pan).connect(this.buses.trains);
    tone.start();overtone.start();
    const voice={gain,filter,pan,tone,overtone,blend};
    this.engines.set(line,voice);
    return voice;
  }
  retireEngines(now){
    for(const voice of this.engines.values()){
      voice.gain.gain.setTargetAtTime(0,now,.08);
      voice.tone.stop(now+.36);voice.overtone.stop(now+.36);
      voice.tone.onended=()=>{
        for(const node of Object.values(voice))node.disconnect();
      };
    }
    this.engines.clear();
  }
  update(n,playing,camera){
    this.scene={n,playing,camera};
  }
  schedule(){
    if(!this.ctx||this.ctx.state!=='running'||!this.scene?.n)return;
    const {n,playing,camera}=this.scene,now=this.ctx.currentTime,city=n.city;
    if(this.city!==city.id||this.network!==n){
      this.retireEngines(now);
      this.network=n;this.city=city.id;this.next=this.epoch=now+.04;this.pulse=0;this.phrases.clear();this.harmony=0;
    }
    const half=30/city.bpm;
    if(this.next<now-.2){
      const skipped=Math.floor((now-this.next)/half);
      this.next+=skipped*half;this.pulse+=skipped;
    }
    const endangered=n.s.stations.reduce((worst,p)=>!worst||p.crowd>worst.crowd?p:worst,null);
    const pressure=(endangered?.crowd??0)/city.limit;
    const stressPan=endangered&&camera?Math.max(-.62,Math.min(.62,(endangered.x-camera.x)/400)):0;
    if(this.pressure>.24&&pressure<.17&&playing)this.event({type:'relief',pan:stressPan},city);
    this.pressure=pressure;
    const movers=new Map();
    if(playing){
      for(const train of n.s.trains){
        if(!Number.isFinite(train.velocity)||train.dwell>0||train.velocity<2||!(city.speed>0))continue;
        const drive=Math.min(1,train.velocity/city.speed);
        const activity=movers.get(train.line)??{drive:0,occupancy:0,count:0};
        activity.drive=Math.max(activity.drive,drive);
        activity.occupancy+=train.people.length/Math.max(1,n.capacity(train));
        activity.count++;
        movers.set(train.line,activity);
      }
    }
    for(const line of new Set([...this.engines.keys(),...movers.keys()])){
      const voice=this.engines.get(line)??this.engineVoice(city,line);
      const motion=movers.get(line), drive=motion?.drive??0, load=motion?motion.occupancy/motion.count:0;
      voice.gain.gain.setTargetAtTime(drive*.018/Math.sqrt(Math.max(1,movers.size)),now,.21);
      voice.filter.frequency.setTargetAtTime(210+city.id*17+drive*270+load*210,now,.28);
      voice.blend.gain.setTargetAtTime(.14+load*.34,now,.26);
    }
    while(this.next<now+.12){
      const i=this.pulse++,beat=this.next;
      this.next+=half;
      if(beat<now-.02)continue;
      const bar=Math.floor(i/16), step=i%16;
      if(step===0){
        this.harmony=[0,1,0,-2,2,0][(n.s.week*2+Math.floor(bar/5)+Math.max(0,n.s.routes.length-1))%6];
        for(const [line,motion] of movers){
          const state=this.phrases.get(line)??{};
          state.variation=((state.revision??0)+n.s.week+Math.floor(bar/4)+motion.count-1+
            (n.route(line)?.ids.length??0))%3;
          this.phrases.set(line,state);
        }
      }
      if(step===0||step===9&&bar%2===1){
        this.note('ambience',city,this.harmony-5,beat,half*(playing?6:5),playing?.034:.014);
        if(step===0)this.note('ambience',city,this.harmony+2,beat+half*.7,half*3.8,.013);
      }
      if(!playing)continue;
      for(const [line,motion] of movers){
        const motif=motifs[line],state=this.phrases.get(line),variation=state?.variation??0;
        const hit=motif.pulses.findIndex((pulse,j)=>(pulse+(j===2?variation:0))%16===step);
        if(hit<0||(hit===motif.pulses.length-1&&bar%4===3))continue;
        const note=motif.notes[(hit+variation)%motif.notes.length];
        this.note('music',city,this.harmony+motif.octave+note,beat,half*(.65+motion.drive*.45),
          .022/Math.sqrt(movers.size),motif.wave,(line-3)*.125);
      }
      if(pressure>.12&&i%(pressure>.7?2:4)===0){
        this.note('warning',city,pressure>.72&&i%4===0?-7:-6,beat,half*.92,.012+.049*pressure,'triangle',stressPan);
      }
    }
  }
}

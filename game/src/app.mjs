import {CITIES, MODES, SHAPES, STEP, RULES_VERSION, BALANCE, Network, edgeKey, edges, atDistance, clamp, colors, dist, wet, storeRails} from './network.mjs';
import {MapView,previewLink,lineInk} from './map.mjs';
import {cityHour,clockLabel,cityMinutes,serviceDay} from './daylight.mjs';
import {SimulationClock,simRate} from './sim-clock.mjs';
import {SUCCESS_FLOOR} from './service.mjs';
import {Sound} from './sound.mjs';
import {snapTrack,snapCoach,inInventory} from './drop.mjs';
import {EN,DE,icon,cityGerman} from './ui.mjs';
import {departureDrag,routePress,draftPlan} from './route-drag.mjs';
import {RoutePolish} from './route-polish.mjs';
import {freshCitySeed} from './opening.mjs';

import {SAVE_KEY,SAVE_FORMAT,readSave} from './save.mjs';
const $=id=>document.getElementById(id);
const all=s=>[...document.querySelectorAll(s)];
const version=SAVE_FORMAT,cacheKey=SAVE_KEY;
// Public release version, independent of the save schema and asset cache keys.
const RELEASE_VERSION='1.1.2';
const defaults={volume:.66,music:true,effects:true,theme:'system',access:false,motion:false,language:'en',resolution:'auto'};
const defaultProfile=()=>({scores:{},daily:{},unlocks:[0,1],achievements:{},taught:false});
function preferences(saved){
  const result={...defaults};
  for(const key of Object.keys(defaults))if(typeof saved?.[key]===typeof defaults[key])result[key]=saved[key];
  if(!['light','dark','system'].includes(result.theme))result.theme=defaults.theme;
  if(!['auto','1','2'].includes(result.resolution))result.resolution=defaults.resolution;
  if(!['en','de'].includes(result.language))result.language=defaults.language;
  result.volume=clamp(result.volume,0,1);
  return result;
}
const saved=readSave(localStorage);
const debugging=typeof location!=='undefined'&&new URLSearchParams(location.search).get('debug')==='balance';
let balanceOverrides={};
const settings=preferences(saved?.settings);
const profile={...defaultProfile(),...saved?.profile};
let game=null;
try{if(saved?.run&&CITIES[saved.run.city])game=new Network(0,'Standard',1,saved.run);}catch{game=null;}
const sound=new Sound(settings);
const view=new MapView($('map'),settings);
const previewView=new MapView($('preview'),settings);
let strings=settings.language==='de'?DE:EN,screen='home';
let cityPick=profile.cityPick??game?.s.city??0,modePick=profile.modePick??'Standard',selected=null,hoverLine=null,armed=null,gesture=null;
let noticeTimer, transitionTimer, atlasPreview, lastFrame=performance.now(),saveClock=0;
const simulationClock=new SimulationClock(STEP,lastFrame,{workNow:()=>performance.now()});
let lastHud=0,frameAverage=16.7,framesSeen=0,hudKey='',rewardsKey='',dragPoint=null,tipIndex=-1,tipUntil=0,shapePick=0,keyboardStop=null;
let selectedTrain=null,cameraGesture=null;
const touches=new Map();
const systemTheme=matchMedia('(prefers-color-scheme:light)');
const routePolish=new RoutePolish({
  ready:network=>game===network&&screen==='game'&&!gesture&&!cameraGesture&&!document.hidden,
  applied:saveInIdle
});

function save(){
  if(game)game.s.rails??=storeRails(game.geo,game.s.routes);
  const state={version,settings,profile,run:game?.s??null};
  let stored=true;
  try{localStorage.setItem(cacheKey,JSON.stringify(state));}catch{stored=false;}
  $('save-warning').hidden=stored;
}
let idleSavePending=false;
function saveInIdle(){
  if(idleSavePending)return;
  idleSavePending=true;
  const flush=()=>{idleSavePending=false;save();};
  if(window.requestIdleCallback)window.requestIdleCallback(flush,{timeout:1700});
  else setTimeout(flush,0);
}
function code(text){
  return {'No crossing permits available':'noCross','No route slots available':'noSlots','Choose a different stop':'chooseStop',
    'Established track is permanent in Extreme':'permanent',
    'This line would cross itself. Try a different stop order.':'selfCross'}[text]??text;
}
function say(text){
  clearTimeout(noticeTimer);
  const el=$('notice');
  el.textContent=strings[code(text)]??text;el.hidden=false;
  noticeTimer=setTimeout(()=>{el.hidden=true;},2600);
}
function uiSound(type='nav'){sound.event({type},game?.city??CITIES[0]);}
function reject(text){uiSound('invalid');say(text);}
function hideNotice(){clearTimeout(noticeTimer);$('notice').hidden=true;}
function theme(){
  const root=document.documentElement;
  root.dataset.theme=settings.theme==='system'?(systemTheme.matches?'light':'dark'):settings.theme;
  root.dataset.reduce=String(settings.motion);
  view.theme();previewView.theme();hudKey='';
}
function translate(){
  strings=settings.language==='de'?DE:EN;
  document.documentElement.lang=settings.language;
  $('city-time').title=strings.cityTime;
  for(const node of all('[data-t]'))node.textContent=strings[node.dataset.t];
  $('main-menu').title=strings.home+' (Esc)';
  $('main-menu').setAttribute('aria-label',strings.home);
  $('delete-line').title=strings.removeRoute+' (Delete)';
  $('station-tool').title=strings.placeStation;
  for(const button of all('[data-back]'))button.setAttribute('aria-label',strings.back);
  hudKey='';rewardsKey='';
}
function exhibit(city,large,seeded=!large){
  const n=new Network(city,'Creative',432+city,null,{},true,seeded);
  n.s.stations.forEach(p=>{p.queue=[];if(!large)p.demand=1e9;});
  const sites=large?[[-290,-12],[-185,-147],[-24,-161],[130,-108],[265,-136],[-228,95],[-89,188],[69,222],[210,140],[276,50],[100,91],[-14,-36]]:
    [[-253,-3],[-97,-129],[110,-128],[228,12],[-173,126],[-5,155],[133,133]];
  sites.forEach(([x,originalY],i)=>{
    let y=originalY;
    while(wet(n.city,x,y)||n.s.stations.some(p=>dist(p,{x,y})<39))y-=28;
    n.addStation(x,y,i%SHAPES.length,0);if(!large)n.s.stations.at(-1).demand=1e9;
  });
  const ids=large?[[3,4,0,14,2,7,12],[5,14,1,13,11,12],[8,9,10,13,6,7],[4,5,6,13]]:[[3,0,4,5,2,6],[0,1,8,7],[4,1,2,9]];
  ids.forEach((sequence,i)=>n.edit(i,sequence));
  if(large){
    // Populate the exhibit immediately; normal spawning takes over from here.
    // Pick a different served shape that is reachable on the demo network.
    for(const [i,p] of n.s.stations.entries()){
      const line=n.s.routes.find(r=>r.ids.includes(p.id));
      const target=line?.ids.map(id=>n.s.stations[id]).find(stop=>stop.shape!==p.shape);
      if(target){n.addPassenger(p,target.shape);if(i%3===0)n.addPassenger(p,target.shape);}
      p.demand=2+(i*7%19);
    }
  }
  n.events.length=0;
  n.s.time=6;
  return n;
}
const demo=exhibit(0,true);
function show(id){
  const previous=screen;screen=id;cancelDrag();hoverLine=null;selectedTrain=null;
  if(previous!==id)simulationClock.reset(performance.now());
  hideNotice();
  for(const el of all('.screen'))el.hidden=el.id!==screen;
  const hasHud=['game','reward','results','failure','statistics'].includes(screen)&&game;
  $('hud').hidden=!hasHud;$('bottom').hidden=!hasHud;
  if(screen==='game'&&previous==='home')view.frame(game,0,false,'game',true);
  if(screen==='home')$('resume').hidden=!game;
  if(screen==='atlas')renderAtlas();
  if(screen==='settings')for(const [id,value] of Object.entries(settings)){
    const el=$(id);
    if(el?.type==='checkbox')el.checked=value;else if(el)el.value=value;
  }
  if(screen==='info'){
    $('info-version').textContent=RELEASE_VERSION;
    $('info-title').focus({preventScroll:true});
  }
  if(screen==='reward')renderReward();
  if(screen==='results')renderResults();
  if(screen==='statistics'){
    renderStatistics();$('statistics').scrollTop=0;
    $('statistics-title').focus({preventScroll:true});
  }
  if(screen==='game'){
    $('map').focus({preventScroll:true});
    routePolish.queue(game);
  }else routePolish.cancel();
  hudKey='';
}

function dailyRecord(day,rules){
  return rules===1?day:day+'/'+rules;
}
function progress(){
  if(!game)return;
  const {s}=game;
  if(s.mode==='Creative'||s.mode==='Endless')return;
  const key=s.city+'/'+s.mode;
  profile.scores[key]=Math.max(s.score,profile.scores[key]??0);
  if(s.mode==='Daily'&&s.challenge&&s.challengeRules===RULES_VERSION){
    const dailyKey=dailyRecord(s.challenge,s.challengeRules??1);
    const old=profile.daily[dailyKey]??{best:0,completed:false};
    profile.daily[dailyKey]={best:Math.max(s.score,old.best),completed:old.completed||s.failed!==null};
  }
  const record=Math.max(0,...Object.values(profile.scores));
  profile.unlocks=CITIES.filter(c=>c.unlock<=record).map(c=>c.id);
  if(s.score>=100)profile.achievements.firstHundred=true;
  if(s.records.transfers>=20)profile.achievements.transitHub=true;
  if(s.week>=5)profile.achievements.fiveWeeks=true;
}
function dailyScenario(){
  const day=new Date().toISOString().slice(0,10);
  let seed=2166136261;
  for(const ch of day+'/headway/'+RULES_VERSION){seed=Math.imul(seed^ch.charCodeAt(0),16777619)>>>0;}
  return {day,seed,city:seed%CITIES.length};
}
function renderAtlas(){
  const daily=dailyScenario(),city=CITIES[modePick==='Daily'?daily.city:cityPick];
  const available=profile.unlocks.includes(city.id)||modePick==='Daily'||modePick==='Creative';
  const list=$('cities');list.replaceChildren();
  for(const c of CITIES){
    const button=document.createElement('button'),name=document.createElement('span'),unlock=document.createElement('small');
    name.textContent=c.name;
    unlock.textContent=profile.unlocks.includes(c.id)?'':c.unlock.toLocaleString(settings.language);
    if(unlock.textContent)unlock.title=strings.locked+' '+unlock.textContent;
    button.append(name,unlock);button.setAttribute('aria-pressed',String(c.id===city.id));
    button.onclick=()=>{uiSound();cityPick=c.id;if(modePick==='Daily')modePick='Standard';profile.cityPick=cityPick;profile.modePick=modePick;save();renderAtlas();};
    list.append(button);
  }
  $('city-name').textContent=city.name;
  $('city-desc').textContent=settings.language==='de'?cityGerman[city.id]:city.description;
  const best=modePick==='Daily'?profile.daily[dailyRecord(daily.day,RULES_VERSION)]?.best:profile.scores[city.id+'/'+modePick];
  $('city-best').textContent=modePick==='Daily'?daily.day+' · '+strings.best+' '+(best??0):best===undefined?'':strings.best+' '+best;
  const modes=$('modes');modes.replaceChildren();
  for(const mode of MODES){
    const button=document.createElement('button');button.textContent=strings[mode];button.setAttribute('aria-pressed',String(mode===modePick));
    button.onclick=()=>{uiSound();modePick=mode;if(mode!=='Daily')profile.modePick=mode;save();renderAtlas();};modes.append(button);
  }
  $('mode-desc').textContent=strings.modes[MODES.indexOf(modePick)];
  $('start').disabled=!available;
  $('start').textContent=available?strings.start:strings.locked+' '+city.unlock;
  atlasPreview=exhibit(city.id,false,modePick!=='Daily');
  previewView.frame(atlasPreview,0,false,'preview',true);
  previewView.draw(atlasPreview,1,{noQueues:true});
}
function begin(city,mode,seed=null,challenge=null,challengeRules=RULES_VERSION){
  clearTimeout(transitionTimer);
  const scenario=mode==='Daily'?(seed===null?dailyScenario():{city,day:challenge,seed}):null;
  game=new Network(scenario?.city??city,mode,scenario?.seed??seed??freshCitySeed(),null,
    debugging&&mode!=='Daily'?balanceOverrides:{});
  if(scenario){
    game.s.challenge=scenario.day;
    game.s.challengeRules=challengeRules;
  }
  game.events=[];rewardsKey='';
  view.manual=false;view.flights=[];selected=null;tipIndex=-1;tipUntil=0;
  view.frame(game,0,false,'game',true);
  show('game');uiSound('confirm');save();
}
function renderReward(){
  if(!game?.s.reward)return;
  const grant=game.s.grantKind??'loco',key=game.s.week+'/'+settings.language+'/'+grant;
  if(rewardsKey===key)return;
  rewardsKey=key;$('reward-week').textContent=strings.day+' '+count(serviceDay(game.s.time,game.dayLength)+1);
  $('grant-label').textContent='+1 '+strings[grant];
  $('grant-summary').firstElementChild.innerHTML=icon(grant);
  const completed=game.statistics().previous;
  $('completed-week').textContent=completed?strings.lastDay+' · '+count(completed.delivered)+' '+strings.journeys.toLowerCase():'';

  const container=$('rewards');container.replaceChildren();
  for(const kind of game.s.reward){
    const button=document.createElement('button'),label=document.createElement('span');
    button.innerHTML=icon(kind);label.textContent='+'+(kind==='cross'?2:1)+' '+strings[kind];button.append(label);
    button.onclick=()=>{if(game.reward(kind)){show('game');save();}};
    container.append(button);
  }
}
const count=(n,digits=0)=>n.toLocaleString(settings.language,{maximumFractionDigits:digits});
const percent=n=>n===null?'—':n.toLocaleString(settings.language,{style:'percent',maximumFractionDigits:1});
function appendMetrics(list,metrics){
  list.replaceChildren();
  for(const [label,value] of metrics){
    const name=document.createElement('dt'),data=document.createElement('dd');
    name.textContent=strings[label];data.textContent=value;list.append(name,data);
  }
}
function renderRidership(){
  const {days,totals,trackedSince}=game.ridershipStatistics();
  const palette=colors(game.city,document.documentElement.dataset.theme==='light',settings.access);
  const slots=totals.map((total,line)=>({total,line})).filter(({total,line})=>total||game.route(line));
  const lineName=line=>strings.lineName+' '+String.fromCharCode(65+line);
  $('stat-ridership-legacy').hidden=!trackedSince;
  const list=$('stat-ridership-totals');
  list.setAttribute('aria-label',strings.boardingTotal);list.replaceChildren();
  if(!slots.length){
    const empty=document.createElement('li');empty.textContent=strings.ridershipEmpty;list.append(empty);
  }
  for(const {total,line} of slots){
    const row=document.createElement('li'),chip=document.createElement('b'),value=document.createElement('strong');
    chip.textContent=String.fromCharCode(65+line);
    chip.style.setProperty('--swatch',palette[line]);
    chip.style.setProperty('--swatch-ink',lineInk(palette[line]));
    chip.setAttribute('aria-hidden','true');
    value.textContent=count(total);
    row.setAttribute('aria-label',lineName(line)+': '+value.textContent);
    row.append(chip,value);list.append(row);
  }
  for(const mode of ['ridership','distance']){
    const chart=$('stat-'+mode+'-chart'),distance=mode==='distance';
    const value=entry=>distance?entry.passengerKm:entry.boardings?.reduce((a,b)=>a+b,0);
    const max=Math.max(distance ? 0.01 : 1,...days.map(entry=>value(entry)??0));
    chart.setAttribute('aria-label',distance?strings.networkPassengerKm:strings.ridershipByLine);
    chart.style.setProperty('--columns',days.length);
    chart.replaceChildren();
    for(const entry of days){
      const day=document.createElement('div'),plot=document.createElement('div'),bar=document.createElement('div');
      const amount=document.createElement('span'),label=document.createElement('small');
      const total=value(entry),summary=total==null?'—':count(total,distance?1:0);
      day.className='ridership-column';plot.className='ridership-plot';bar.className='ridership-bar';
      const date=strings.serviceDay+' '+count(entry.day);
      day.title=date+' · '+(total==null?strings.notTracked:summary+
        (distance?' '+strings.passengerKmUnit:slots.map(({line})=>' · '+lineName(line)+': '+count(entry.boardings[line])).join('')))+
        (entry.partial?' · '+strings.partialDay:'');
      day.setAttribute('role','img');day.setAttribute('aria-label',day.title);
      day.classList.toggle('is-current',entry.current);
      amount.className='ridership-amount';amount.textContent=summary;
      label.textContent=count(entry.day)+(entry.partial?'*':'');
      bar.style.setProperty('--share',total?100*total/max+'%':'0%');
      if(distance)bar.classList.add('is-distance');
      else for(const {line} of slots){
        const boardings=entry.boardings?.[line];
        if(!boardings)continue;
        const segment=document.createElement('span');
        segment.style.setProperty('--swatch',palette[line]);
        segment.style.flexGrow=boardings;
        segment.title=lineName(line)+': '+count(boardings);
        bar.append(segment);
      }
      plot.append(bar);day.append(amount,plot,label);chart.append(day);
    }
  }
}
function renderStatistics(){
  renderRidership();
  const stats=game.statistics(),total=stats.current.delivered;
  const outcome=game.efficiency();
  $('stat-delivered').textContent=count(total);
  const showRate=value=>value===null?'—':count(value,1);
  $('stat-average').textContent=showRate(stats.currentRate);
  const rate=stats.currentRate!==null&&stats.previousRate>0?
    Math.round((stats.currentRate/stats.previousRate-1)*100):null;
  $('stat-comparison').textContent=rate===null?'':(rate>0?'+':'')+rate+'% '+strings.vsDay;
  const chart=$('stat-chart');chart.setAttribute('aria-label',strings.serviceChart);chart.replaceChildren();
  const max=Math.max(1,...stats.dates.map(day=>day.delivered??0));
  stats.dates.forEach(entry=>{
    const col=document.createElement('div'),bar=document.createElement('div'),label=document.createElement('small');
    col.className='stat-column';
    bar.className='stat-bar';
    bar.style.setProperty('--value',(entry.delivered??0)/max);
    label.textContent=count(entry.day);
    bar.title=strings.serviceDay+' '+label.textContent+' · '+(entry.delivered===null?'—':count(entry.delivered));
    bar.setAttribute('aria-label',bar.title);
    col.append(bar,label);chart.append(col);
  });
  const waiting=game.s.stations.reduce((sum,p)=>sum+p.queue.length,0);
  const onboard=game.s.trains.reduce((sum,t)=>sum+t.people.length,0);
  const averageWait=stats.overallWait.average;
  const waitLabel=stats.overallWait.complete?'avgWaitOverall':'avgWaitMeasured';
  const durationUnit=(value,unit)=>value.toLocaleString(settings.language,
    {style:'unit',unit,unitDisplay:'short'});
  const showDuration=simDuration=>{
    if(simDuration===null)return '—';
    const elapsed=cityMinutes(simDuration,game.dayLength),minutes=Math.round(elapsed);
    if(elapsed>0&&!minutes)return '<'+durationUnit(1,'minute');
    if(minutes<60)return durationUnit(minutes,'minute');
    const hours=durationUnit(Math.floor(minutes/60),'hour');
    return minutes%60?hours+' '+durationUnit(minutes%60,'minute'):hours;
  };
  appendMetrics($('stat-numbers'),[
    ['journeys',count(game.s.score)],['journeysFailed',count(game.s.records.abandoned)],['journeySuccess',percent(outcome.success)],
    ['waiting',count(waiting)],['onboard',count(onboard)],
    [waitLabel,showDuration(averageWait)],['avgWaitDay',showDuration(total?stats.current.waitSeconds/total:null)],
    [stats.intermediateStops.complete?'avgIntermediateStops':'avgIntermediateStopsMeasured',showRate(stats.intermediateStops.average)],
    [stats.intermediateStops.complete?'avgIntermediateDwell':'avgIntermediateDwellMeasured',showDuration(stats.intermediateStops.dwell)],['rolling',showRate(stats.rolling)]
  ]);
  const line=game.lineStatistics(selected);
  $('stat-line').hidden=!line;
  if(line){
    $('stat-line-name').textContent=strings.lineName+' '+String.fromCharCode(65+selected);
    appendMetrics($('stat-line-numbers'),[
      ['deliveredToday',count(line.entry.delivered??0)],['boardedToday',count(line.entry.boarded??0)],
      ['transfersToday',count(line.entry.transfers??0)],['occupancy',count(line.occupancy*100)+'%'],
      ['activeTrains',count(line.trains)],['capacity',count(line.capacity)],['stops',count(line.stops)],
      ['cycle',showDuration(line.cycle)]
    ]);
  }
}
function renderResults(){
  const {s,city}=game;
  const outcome=game.efficiency();
  $('results-city').textContent=city.name+' · '+strings[s.mode];
  $('final-score').textContent=s.score.toLocaleString(settings.language);
  const best=profile.scores[s.city+'/'+s.mode]??s.score;
  $('final-detail').textContent=strings.survived+' '+count(serviceDay(s.time,game.dayLength)+1)+' · '+strings.best+' '+best+
    ' · '+strings.journeysFailed+' '+count(game.s.records.abandoned)+' · '+strings.journeySuccess+' '+percent(outcome.success);
  const reason=$('final-reason');if(reason)reason.hidden=s.failed!=='efficiency';
}
function exportMap(){
  view.draw(game,1,{focus:null,noQueues:true});
  $('map').toBlob(blob=>{
    if(!blob)return;
    const url=URL.createObjectURL(blob),link=document.createElement('a');
    link.href=url;link.download='Headway-'+game.city.name.replaceAll(' ','-')+'.png';link.click();
    setTimeout(()=>URL.revokeObjectURL(url),2000);
  },'image/png');
}
function hud(){
  if(!game)return;
  const {s,city}=game;
  $('hud-city').textContent=city.name;
  $('hud-mode').textContent=strings[s.mode];
  const outcome=game.efficiency();
  const rate=outcome.success;
  // Don't round a failing value up to the visibly safe floor.
  const label=rate!==null&&rate<SUCCESS_FLOOR&&rate>=.9495?'<'+percent(SUCCESS_FLOOR):percent(rate);
  for(const [id,value] of [['score',count(s.score)],['score-failed',count(s.records.abandoned)],['score-success',label]]){
    const target=$(id);
    if(target.textContent!==value)target.textContent=value;
  }
  const meter=$('score-efficiency');
  const meterKey=[rate,outcome.ready,settings.language].join(':');
  if(meter.dataset.key!==meterKey){
    meter.dataset.key=meterKey;
    meter.title=strings.journeySuccess+': '+label+(outcome.ready?'':' · '+strings.efficiencyWarmup);
    meter.setAttribute('aria-label',meter.title);
    meter.style.setProperty('--fill',rate===null?'0%':clamp((rate-.90)*1000,0,100)+'%');
    const t=rate===null?0:clamp((rate-SUCCESS_FLOOR)*20,0,1);
    meter.style.setProperty('--gauge-color','hsl('+Math.round(4+123*t)+' 72% '+(t>.8?57:60)+'%)');
  }
  $('city-time').textContent=clockLabel(s.time,game.dayLength);
  $('week').textContent=strings.day+' '+count(serviceDay(s.time,game.dayLength)+1);
  $('clock').style.setProperty('--turn',(cityHour(s.time,game.dayLength)*30).toFixed(1)+'deg');
  for(const b of all('[data-speed]'))b.setAttribute('aria-pressed',String(Number(b.dataset.speed)===(s.paused?0:s.speed)));
  const selectedLine=game.route(selected);
  $('cancel-train-move').hidden=screen!=='game'||!game.s.trains.some(t=>t.id===selectedTrain&&t.pending);
  $('delete-line').hidden=!selectedLine||s.mode==='Extreme';
  $('station-tool').hidden=s.mode!=='Creative';
  $('station-tool').setAttribute('aria-pressed',String(armed==='station'));
  if(screen==='game'&&s.mode!=='Creative'&&!profile.taught){
    let text='';
    if(!s.routes.length)text=strings.tips[0];
    else if(s.tutorial===1&&s.time<58)text=strings.tips[1];
    if(performance.now()<tipUntil)text=strings.tips[tipIndex]??text;
    $('hint').textContent=text;
  }else if(screen==='game'&&armed==='station'){
    $('hint').textContent=settings.language==='de'?'Form '+(shapePick+1)+' · Pfeiltasten ändern die Form':'Shape '+(shapePick+1)+' · Arrow keys change shape';
  }else $('hint').textContent='';
  const qty={loco:s.stock.loco,express:s.stock.express,car:s.stock.car,cross:Math.max(0,gesture?.remaining??game.availableCross()),hub:s.stock.hub};
  const palette=colors(city,document.documentElement.dataset.theme==='light',settings.access);
  const key=JSON.stringify([s.city,s.routes.map(r=>r.id),s.trains.filter(t=>t.retiring).map(t=>t.line),s.stock.lines,game.expressFleet(),game.canOfferExpress(),qty,gesture?.invalid,selected,armed,settings.language,palette,settings.access]);
  if(key===hudKey)return;
  hudKey=key;
  const routeBar=$('lines');
  for(let i=0;i<7;i++){
    let b=routeBar.children[i];
    if(!b){
      b=document.createElement('button');b.className='line-button';
      const span=document.createElement('span');span.textContent=String.fromCharCode(65+i);b.append(span);
      b.addEventListener('pointerenter',()=>hoverLine=i);
      b.addEventListener('pointerleave',()=>hoverLine=null);
      b.onclick=()=>{if(screen!=='game')return;selected=selected===i?null:i;armed=null;uiSound();};
      routeBar.append(b);
    }
    const active=!!game.route(i);
    b.disabled=i>=s.stock.lines||game.linePending(i);b.dataset.pending=String(game.linePending(i));b.dataset.live=String(active);
    b.style.setProperty('--line',palette[i]);b.style.setProperty('--line-ink',lineInk(palette[i]));b.setAttribute('aria-pressed',String(selected===i));
    b.setAttribute('aria-label',strings.routes+' '+String.fromCharCode(65+i));
    b.title=b.getAttribute('aria-label');
  }
  const stock=$('stock');
  for(const [i,[kind,count]] of Object.entries(Object.entries(qty))){
    let b=stock.children[i];
    if(!b){
      b=document.createElement('button');b.className='stock-item';b.innerHTML=icon(kind)+'<span></span>';
      b.type='button';
      b.addEventListener('pointerdown',event=>{
        if(b.dataset.passive==='true'&&screen==='game'&&event.button===0){
          armed=null;say(stockTip(kind));
        }else resourceDown(event,kind,b);
      });
      b.addEventListener('click',event=>{
        if(event.detail!==0||screen!=='game')return;
        if(b.dataset.passive==='true'){armed=null;say(stockTip(kind));}
        else armed=armed===kind?null:kind;
        uiSound();
      });
      stock.append(b);
    }
    if(b.lastElementChild.textContent!==String(count)){
      b.lastElementChild.textContent=count;
      b.lastElementChild.animate?.([{opacity:.42},{opacity:1}],{duration:140});
    }
    b.dataset.kind=kind;
    b.dataset.invalid=String(kind==='cross'&&gesture?.remaining<0);
    b.dataset.tip=stockTip(kind);
    b.dataset.passive=String(count<1||kind==='cross');
    b.dataset.empty=String(count<1);
    b.setAttribute('aria-label',strings[kind]+' · '+count+'. '+stockTip(kind));b.setAttribute('aria-pressed',String(armed===kind));
  }
}

function tutorial(i){
  if(profile.taught||i<2)return;
  tipIndex=i;tipUntil=performance.now()+7600;
}
function afterEdit(id,before){
  const n=game,s=n.s,r=n.route(id);
  if(r){
    selected=id;
    if(s.tutorial===0)s.tutorial=1;
    if(s.tutorial===1&&r.ids.length>=3){
      s.tutorial=2;tutorial(2);
    }
    if(s.tutorial===2&&s.routes.length>=2){
      s.tutorial=3;tutorial(3);
    }
    if(n.geo.total>before&&!s.crossTip){
      s.crossTip=true;tutorial(4);
    }
  }else if(selected===id)selected=null;
  save();
}
function edit(id,ids,loop,extend=false,plan=null){
  const previous=game.geo.total,error=game.commitEdit(plan??game.planEdit(id,ids,loop,true));
  if(error){reject(error);return false;}
  if(extend)uiSound('extend');
  afterEdit(id,previous);routePolish.queue(game);return true;
}
function routeAtStation(p){
  const n=game,r=n.route(selected);
  if(r?.ids.includes(p.id))return r;
  return n.s.routes.find(line=>line.ids.includes(p.id));
}
function removeStop(p){
  const r=routeAtStation(p);
  if(!r)return;
  const ids=r.ids.filter(id=>id!==p.id);
  edit(r.id,ids,r.loop&&ids.length>=3);
}
function removeRoute(){
  const r=game?.route(selected);
  if(r&&screen==='game')edit(r.id,[],false);
}
function stationGesture(p,line=null){
  const n=game,explicitNew=selected!==null&&!n.route(selected);
  const terminal=r=>!r.loop&&(r.ids[0]===p.id||r.ids.at(-1)===p.id);
  const route=line!==null?n.route(line):explicitNew?null:n.s.routes.find(r=>r.id===selected&&terminal(r))??n.s.routes.find(terminal);
  const g={kind:'route',id:route?.id??(explicitNew?selected:n.freeLine()),from:p,at:p,ids:route?.ids.slice()??[p.id],
    loop:false,original:route,side:route?.ids[0]===p.id?'start':'end',changed:false,invalid:null,seen:p.id};
  return g;
}
function updateDraft(g,p){
  if(!p||g.seen===p.id||g.at?.id===p.id)return;
  g.seen=p.id;
  const prior=g.steps??=[];
  let ids=g.ids.slice(),loop=g.loop,retract=g.retract;
  const first=g.side==='start',end=first?0:ids.length-1,other=first?ids.length-1:0;
  // Passing back over a draft station removes everything added after it.
  // Leave the opposite end available to deliberately close an open loop.
  let rewind=prior.findLastIndex(step=>step.at?.id===p.id);
  if(rewind>=0&&rewind!==prior.length-1&&g.kind==='route'&&!loop&&!retract&&p.id===ids[other]&&ids.length>=3)
    rewind=-1;
  if(rewind>=0){
    ({ids,loop,retract}=prior[rewind]);
  }else if(g.kind==='insert'){
    if(g.original.ids.includes(p.id)){
      if(p.id===g.fromId||p.id===g.toId)return;
      const skip=shortcutStop(g,p.id);
      if(skip===null){g.invalid='chooseStop';return;}
      ids=ids.filter(id=>id!==skip);
      loop=g.original.loop&&ids.length>=3;
    }else{
      const index=ids.indexOf(g.at?.id??g.fromId);
      if(index<0)return;
      ids.splice(index+1,0,p.id);
    }
  }else{
    const visited=ids.indexOf(p.id);
    if(visited===end)return;
    if(loop){
      g.invalid='chooseStop';return;
    }else if(visited===other&&ids.length>=3&&!retract){
      loop=true;
    }else if(visited>=0&&g.original?.ids.includes(p.id)){
      retract=true;
      ids=first?ids.slice(visited):ids.slice(0,visited+1);
    }else if(visited<0){
      if(first)ids.unshift(p.id);else ids.push(p.id);
    }else{
      g.invalid='chooseStop';return;
    }
  }
  g.invalid=null;
  if(rewind>=0)prior.length=rewind;
  else prior.push({ids:g.ids,loop:g.loop,retract:g.retract,at:g.at});
  g.ids=ids;g.loop=loop;g.at=p;g.retract=retract;
  g.changed=loop!==Boolean(g.original?.loop)||ids.join('/')!==(g.original?.ids??[g.from?.id]).join('/');
  uiSound('contact');
}
function outerNeighbor(g,stop){
  const {ids,loop}=g.original;
  const i=ids.indexOf(stop);
  if(i<0||!loop&&(i===0||i===ids.length-1))return null;
  return stop===g.fromId?ids[(i-1+ids.length)%ids.length]:ids[(i+1)%ids.length];
}
function shortcutStop(g,destination){
  if(g.changed)return null;
  for(const stop of [g.fromId,g.toId])if(outerNeighbor(g,stop)===destination)return stop;
  return null;
}
function pullOffStop(g,p){
  if(g.kind!=='insert'||g.changed||g.hover!=null)return null;
  const options=[g.fromId,g.toId].filter(id=>outerNeighbor(g,id)!==null)
    .map(id=>({id,stop:game.s.stations[id]})).sort((a,b)=>dist(g.anchor,a.stop)-dist(g.anchor,b.stop));
  const nearest=g.detachGrip??options[0];
  if(!nearest||!departureDrag(nearest.anchor??g.anchor,nearest.stop,p,view.cam.z,g.touch))return null;
  if(g.unhook?.id===nearest.id)return g.unhook;
  const ids=g.original.ids.filter(id=>id!==nearest.id),loop=g.original.loop&&ids.length>=3;
  return {id:nearest.id,ids,loop};
}
function attachGesture(event,g,capture){
  gesture={...g,pointer:event.pointerId,startX:event.clientX,startY:event.clientY,capture,samples:[]};
  if(g.kind==='route'&&event.pointerType==='touch'){
    const current=gesture;
    current.hold=setTimeout(()=>{
      if(gesture===current&&!current.changed&&!current.moved){
        removeStop(current.from);cancelDrag(false);
      }
    },565);
  }
  gesture.client={x:event.clientX,y:event.clientY};
  gesture.snapLine=g.train?.line??selected;
  dragPoint=view.world(event.clientX,event.clientY);
  capture.setPointerCapture(event.pointerId);
  uiSound('contact');
}
function resourceDown(event,kind,button){
  if(screen!=='game'||event.button!==0||gesture)return;
  if(event.pointerType==='mouse')sound.activate();
  event.preventDefault();
  attachGesture(event,{kind:'stock',resource:kind,touch:event.pointerType==='touch'},button);
}
function resourceKind(g){
  return g.kind==='stock'?g.resource:g.kind==='coach'?'car':g.train?.kind??'loco';
}
function validSource(g){
  if(g?.kind!=='train'&&g?.kind!=='coach')return true;
  return game.s.mode!=='Extreme'&&game.s.trains.includes(g.train)&&!g.train.retiring&&
    !g.train.pending&&!g.train.carMove&&(g.kind!=='coach'||g.train.coaches.includes(g.coach));
}
function targetFor(kind,p,g=null,track=null){
  if(!p||!validSource(g))return null;
  if(kind==='hub')return view.stationHit(game,p,26);
  const hit=track??snapTrack(view,game,p,{touch:g?.touch,line:g?.snapLine??selected,coach:kind==='car'});
  if(kind==='car')return snapCoach(view,game,p,hit,g?.train,g?.touch);
  if(!isEngineStock(kind)||!hit)return null;
  const reverse=g?.direction?.line===hit.line&&g.direction.reverse;
  const from=reverse?hit.to:hit.from,to=reverse?hit.from:hit.to;
  const train=g?.kind==='train'?g.train:null;
  if(!game.lineHasRoom(hit.line,train)){
    if(g)g.dropError='lineFull';
    return null;
  }
  const fraction=game.placement(hit.line,from,to,reverse?1-hit.fraction:hit.fraction,train);
  if(fraction==null)return null;
  const path=game.geo.lines.get(hit.line)?.get(from+':'+to);
  if(!path)return null;
  return {...hit,from,to,fraction,point:atDistance(path,fraction*path.length)};
}
function resourceDrop(g,p){
  g.dropError=null;
  if(!validSource(g))return null;
  if(g.kind!=='stock'&&inInventory(g.client,$('stock-dock').getBoundingClientRect(),g.touch))
    return {storage:true};
  return targetFor(resourceKind(g),p,g);
}
function applyStock(kind,p,g=null,hit=targetFor(kind,p,g)){
  const success=hit&&(isEngineStock(kind)?game.addTrain(hit.line,hit.from,hit.to,hit.fraction,true,kind):game.upgrade(kind,hit));
  if(!success){armed=null;if(hit||g?.kind==='stock'||g?.dropError)reject(g?.dropError??'tryDrop');return;}
  if(kind==='car')uiSound('car');
  if(kind==='loco'&&game.s.tutorial===3){game.s.tutorial=4;tutorial(4);}
  armed=null;save();
}
function placeStation(p){
  if(shapePick>=3&&game.s.stations.some(stop=>stop.shape===shapePick)){reject('uniqueStation');return;}
  if(!game.stationLocation(p)){reject('land');return;}
  game.addStation(Math.round(p.x),Math.round(p.y),shapePick);
  game.events.push({type:'station',station:game.s.stations.length-1,shape:shapePick});
  save();
}
$('map').tabIndex=0;
const canvas=$('map');
function pinchMeasure(){
  const [a,b]=[...touches.values()];
  return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,gap:Math.max(4,dist(a,b))};
}
function beginPinch(){
  cancelDrag(false);
  const mid=pinchMeasure();
  cameraGesture={kind:'pinch',previous:mid};
}
function beginPan(event,empty=false){
  event.preventDefault();
  const touch=event.pointerType==='touch';
  cameraGesture={kind:'pan',pointer:event.pointerId,x:event.clientX,y:event.clientY,
    threshold:empty?(touch?8:4):0,moved:false,clearOnTap:empty};
  if(!touch)canvas.focus({preventScroll:true});
  canvas.setPointerCapture(event.pointerId);
}
canvas.addEventListener('pointerdown',event=>{
  if(screen!=='game')return;
  if(event.pointerType==='touch'){
    touches.set(event.pointerId,{x:event.clientX,y:event.clientY});
    if(touches.size>=2){
      canvas.setPointerCapture(event.pointerId);
      beginPinch();return;
    }
  }
  if(gesture||cameraGesture)return;
  if(event.button===1||event.button===0&&event.shiftKey){
    beginPan(event);return;
  }
  if(event.button!==0)return;
  if(event.pointerType==='mouse')sound.activate();
  const touch=event.pointerType==='touch';
  const p=view.world(event.clientX,event.clientY);
  if(armed==='station'){placeStation(p);return;}
  if(armed){applyStock(armed,p,{touch});return;}
  const arrow=view.directionHit(game,p,selectedTrain,touch?22:14);
  if(arrow&&game.reverseTrain(arrow)){uiSound('confirm');save();return;}
  const endpoint=view.endpointHit(game,p,touch?22:13);
  const station=view.stationHit(game,p,touch?19:21);
  const hit=view.vehicleHit(game,p,touch?27:17);
  const track=view.trackHit(game,p,touch?16:12);
  const press=routePress(station?dist(p,station)*view.cam.z:Infinity,track?.gap??Infinity,endpoint?.gap??Infinity,hit?.gap??Infinity,touch);
  if(event.altKey&&station){removeStop(station);return;}
  if(press==='end'){
    attachGesture(event,{...stationGesture(game.s.stations[endpoint.stop],endpoint.line),touch},canvas);
  }else if(press==='train'){
    const carriage=hit.coach!=null&&game.s.mode!=='Extreme';
    attachGesture(event,{kind:carriage?'coach':'train',...hit,touch},canvas);
  }else if(press==='stop'){
    const g=stationGesture(station);
    if(g.id==null){reject('noSlots');return;}
    attachGesture(event,{...g,touch},canvas);
  }else if(press==='track'){
    const route=game.route(track.line);
    attachGesture(event,{kind:'insert',id:route.id,original:route,fromId:track.from,toId:track.to,
      at:null,anchor:track.point,ids:route.ids.slice(),loop:route.loop,touch},canvas);
  }else beginPan(event,true);
});
canvas.addEventListener('contextmenu',event=>{
  if(screen!=='game')return;
  event.preventDefault();
  const station=view.stationHit(game,view.world(event.clientX,event.clientY));
  if(station)removeStop(station);
});
canvas.addEventListener('wheel',event=>{
  if(screen!=='game')return;
  event.preventDefault();
  view.zoomAt(event.clientX,event.clientY,Math.exp(clamp(-event.deltaY*(event.deltaMode===1?.036:.0027),-.5,.5)));
},{passive:false});
function dragMove(event){
  if(touches.has(event.pointerId))touches.set(event.pointerId,{x:event.clientX,y:event.clientY});
  if(cameraGesture?.kind==='pinch'){
    if(touches.size<2)return;
    const now=pinchMeasure(),old=cameraGesture.previous;
    view.pan(now.x-old.x,now.y-old.y);
    view.zoomAt(now.x,now.y,now.gap/old.gap);
    cameraGesture.previous=now;
    return;
  }
  if(cameraGesture?.kind==='pan'&&event.pointerId===cameraGesture.pointer){
    const pan=cameraGesture,dx=event.clientX-pan.x,dy=event.clientY-pan.y;
    if((!dx&&!dy)||(!pan.moved&&Math.hypot(dx,dy)<=pan.threshold))return;
    view.pan(dx,dy);
    pan.moved=true;pan.x=event.clientX;pan.y=event.clientY;
    return;
  }
  const g=gesture;
  if(!g||event.pointerId!==g.pointer||screen!=='game'){
    if(event.pointerType==='mouse'&&screen==='game'&&event.target===canvas){
      canvas.style.cursor=view.trackHit(game,view.world(event.clientX,event.clientY),10)?'grab':'';
    }
    return;
  }
  g.client={x:event.clientX,y:event.clientY};
  if(Math.hypot(event.clientX-g.startX,event.clientY-g.startY)>(g.touch?8:4)){
    g.moved=true;clearTimeout(g.hold);
  }
  if(!g.moved)return;
  const samples=[...(event.getCoalescedEvents?.()??[])];
  const last=samples.at(-1);
  if(!last||last.clientX!==event.clientX||last.clientY!==event.clientY)samples.push(event);
  for(const sample of samples){
    const p=view.world(sample.clientX,sample.clientY), previous=dragPoint??p;
    const time=sample.timeStamp??performance.now();
    g.samples=g.samples.filter(s=>time-s.time<160);
    g.samples.push({...p,time});
    dragPoint=p;
    if(g.kind==='train'||g.kind==='coach'||g.kind==='stock'&&['loco','express','car'].includes(g.resource)){
      const kind=resourceKind(g);
      const hit=snapTrack(view,game,p,{touch:g.touch,line:g.snapLine,coach:kind==='car'});
      if(hit)g.snapLine=hit.line;
      else g.snapLine=null;
      if(hit&&isEngineStock(kind)){
        const origin=g.samples[0],dx=p.x-origin.x,dy=p.y-origin.y;
        const projection=dx*Math.cos(hit.point.angle)+dy*Math.sin(hit.point.angle);
        const moved=dist(p,previous)*view.cam.z>.55;
        if(moved&&Math.abs(projection)*view.cam.z>6){
          g.direction={line:hit.line,reverse:projection<0};
        }else if(g.direction?.line!==hit.line){
          g.direction={line:hit.line,reverse:g.direction===undefined&&g.kind==='train'&&g.train.line===hit.line&&g.train.dir<0};
        }
      }
    }
    if(g.kind!=='route'&&g.kind!=='insert')continue;
    const held=game.s.stations[g.hover];
    const radius=g.touch?18:16,near=view.stationHit(game,p,radius);
    // Keep a little hysteresis around the station but never let it hide a
    // closer stop on a busy map, especially when retracing the latest leg.
    if(held&&dist(p,held)*view.cam.z<(g.touch?22:21)&&
      (!near||near.id===held.id||(dist(p,near)+3/view.cam.z)>=dist(p,held))){g.unhook=null;continue;}
    g.hover=null;g.seen=null;
    for(const found of view.stationsAlong(game,previous,p,radius,g.at?.id)){
      if(found.id===held?.id || found.id===g.from?.id&&!g.changed)continue;
      updateDraft(g,found);
    }
    if(near){
      if(g.kind==='insert'&&!g.changed&&(near.id===g.fromId||near.id===g.toId)&&outerNeighbor(g,near.id)!==null){
        const path=game.geo.lines.get(g.id).get(g.fromId+':'+g.toId);
        const along=near.id===g.fromId?8:Math.max(0,path.length-8);
        g.detachGrip={id:near.id,stop:near,anchor:atDistance(path,along)};
      }
      g.hover=near.id;updateDraft(g,near);
    }else if(g.invalid){
      g.invalid=null;
    }
    if(g.kind==='insert')g.unhook=pullOffStop(g,p);
  }
}
function dragEnd(event){
  touches.delete(event.pointerId);
  if(cameraGesture?.kind==='pinch'){
    if(!touches.size)cameraGesture=null;
    else if(touches.size>=2)cameraGesture.previous=pinchMeasure();
    return;
  }
  if(cameraGesture?.pointer===event.pointerId){
    if(event.type==='pointerup'){
      dragMove(event);
      if(!cameraGesture.moved&&cameraGesture.clearOnTap){selected=null;selectedTrain=null;}
    }
    cameraGesture=null;return;
  }
  const g=gesture;
  if(!g||event.pointerId!==g.pointer)return;
  if(event.type==='pointerup')dragMove(event);
  const p=dragPoint;
  const drop=g.moved&&event.type==='pointerup'&&['stock','train','coach'].includes(g.kind)?resourceDrop(g,p):null;
  clearTimeout(g.hold);gesture=null;dragPoint=null;
  $('stock-dock').classList.remove('inventory-drop');
  if(g.capture.hasPointerCapture?.(event.pointerId))g.capture.releasePointerCapture(event.pointerId);
  if(event.type!=='pointerup'||screen!=='game')return;
  if(g.kind==='stock'){
    if(g.moved)applyStock(g.resource,p,g,drop);
    else{
      armed=armed===g.resource?null:g.resource;
      if(g.touch)say(stockTip(g.resource));
    }
  }else if(g.kind==='coach'&&g.moved){
    if(drop&&game.moveCoach(g.train,g.coach,drop.storage?null:drop)){uiSound('car');save();}
    else reject('tryDrop');
  }else if(g.kind==='train'&&g.moved){
    if(drop&&game.moveTrain(g.train,drop)){
      selectedTrain=g.train.id;save();
    }else reject(g.dropError??'tryDrop');
  }else if(g.kind==='coach'||g.kind==='train'){
    selectedTrain=g.train.id;selected=g.train.line;
  }else if(g.unhook){
    const {ids,loop}=g.unhook;
    edit(g.id,ids,loop,true,draftPlan(game,g));
  }else if(g.invalid){
    reject(g.invalid);
  }else if(g.changed){
    edit(g.id,g.ids,g.loop,!!g.original,draftPlan(game,g));
  }else if(g.kind==='insert'||g.original){
    selected=g.id;
  }
}
window.addEventListener('pointermove',dragMove);
window.addEventListener('pointerup',dragEnd);
window.addEventListener('pointercancel',dragEnd);
window.addEventListener('lostpointercapture',event=>{
  if(gesture?.pointer===event.pointerId||cameraGesture?.pointer===event.pointerId)cancelDrag();
});
window.addEventListener('resize',()=>cancelDrag());
window.addEventListener('blur',()=>{simulationClock.reset(performance.now());cancelDrag();});
function cancelDrag(resetPointers=true){
  const previous=gesture;
  clearTimeout(previous?.hold);
  gesture=null;dragPoint=null;armed=null;keyboardStop=null;cameraGesture=null;
  $('stock-dock').classList.remove('inventory-drop');
  if(resetPointers)touches.clear();
  if(previous?.capture?.hasPointerCapture?.(previous.pointer))previous.capture.releasePointerCapture(previous.pointer);
}
const isEngineStock=kind=>kind==='loco'||kind==='express';
function stockTip(kind){
  if(kind==='express'&&!game?.s.stock.express){
    const status=game?.expressFleet()>=2?strings.expressDeployed:game?.canOfferExpress()?strings.expressReward:strings.expressThreshold;
    return strings.stockTips.express+' '+status;
  }
  return strings.stockTips?.[kind]??strings[kind];
}
function mapOptions(){
  const g=gesture;
  let hoverStation=keyboardStop,track=null,ghost=null,preview=null,resourceTarget=null;
  let invalid=g?.invalid;
  if(g&&(g.kind==='insert'||g.kind==='route')&&(g.moved||g.keyboard)){
    const plan=draftPlan(game,g);
    g.remaining=plan?.remaining;
    invalid??=plan?.error;
    if(plan?.geo)preview={line:g.id,routes:plan.routes,lines:plan.geo.lines,invalid};
    hoverStation=g.unhook?.id??g.hover??keyboardStop;
    if(preview)preview.removing=g.unhook?.id??g.original?.ids.find(id=>!plan.ids.includes(id));
    // The free end is just a cursor guide. Once snapped, draw only the actual plan.
    if(g.hover==null&&!g.unhook&&dragPoint){
      const target={x:dragPoint.x,y:dragPoint.y-(g.touch?9/view.cam.z:0)};
      if(g.kind==='insert'&&!g.changed){
        ghost=previewLink(g.at??game.s.stations[g.fromId],target,game.s.stations[g.toId]);
      }else if(g.kind==='route'&&g.at&&!g.loop){
        ghost=previewLink(g.at,target);
      }
    }
  }
  if(g&&dragPoint&&g.moved&&['stock','train','coach'].includes(g.kind)){
    const kind=resourceKind(g),drop=resourceDrop(g,dragPoint);
    $('stock-dock').classList.toggle('inventory-drop',!!drop?.storage);
    if(drop?.storage)return {focus:hoverLine??selected,selectedTrain};
    resourceTarget=drop;
    if(isEngineStock(kind))track=resourceTarget;
    if(kind==='hub')hoverStation=resourceTarget?.id;
    return {focus:hoverLine??selected,hoverStation,track,resource:kind,resourceTarget,dragPoint,
      selectedTrain,trainGhost:g.kind==='train'?g.train:null,
      dragAngle:g.samples.length>1?Math.atan2(g.samples.at(-1).y-g.samples[0].y,g.samples.at(-1).x-g.samples[0].x):0};
  }
  return {focus:hoverLine??selected,hoverStation,track,ghost,ghostLine:g?.id,preview,invalid,selectedTrain,
    suggested:isEngineStock(armed)&&selected!==null?game.serviceGap(selected):null};
}
function mainMenu(){
  if(!game||screen!=='game')return;
  progress();save();show('home');uiSound();
}
function speed(value){
  if(!game||screen!=='game')return;
  const now=performance.now();
  // Close the previous speed segment at the click, not at the next frame.
  if(!game.s.paused&&!document.hidden)simulationClock.account(now,simRate(game.s.speed));
  else simulationClock.reset(now);
  if(value===0)game.s.paused=!game.s.paused;
  else{game.s.paused=false;game.s.speed=simRate(value);}
  uiSound();save();
}
for(const button of all('[data-speed]'))button.onclick=()=>speed(Number(button.dataset.speed));
$('main-menu').onclick=mainMenu;
$('delete-line').onclick=removeRoute;
$('camera-reset').onclick=()=>{view.manual=false;uiSound();};
const scoreToggle=$('score-toggle');
const openStatistics=()=>{if(screen==='game')show('statistics');};
let scorePress=null;
scoreToggle.addEventListener('pointerdown',event=>{
  if(screen!=='game'||gesture||event.button!==0||!event.isPrimary)return;
  scorePress={id:event.pointerId,x:event.clientX,y:event.clientY};
  scoreToggle.setPointerCapture(event.pointerId);
});
scoreToggle.addEventListener('pointerup',event=>{
  if(scorePress?.id!==event.pointerId)return;
  const press=scorePress;scorePress=null;
  const b=scoreToggle.getBoundingClientRect();
  if(Math.hypot(event.clientX-press.x,event.clientY-press.y)<=(event.pointerType==='touch'?14:8)&&
      event.clientX>=b.left-5&&event.clientX<=b.right+5&&event.clientY>=b.top-5&&event.clientY<=b.bottom+5)
    openStatistics();
});
for(const event of ['pointercancel','lostpointercapture'])scoreToggle.addEventListener(event,e=>{
  if(scorePress?.id===e.pointerId)scorePress=null;
});
scoreToggle.addEventListener('click',event=>{if(event.detail===0)openStatistics();});
$('stats-close').onclick=()=>show('game');
$('cancel-train-move').onclick=()=>{
  const train=game?.s.trains.find(t=>t.id===selectedTrain);
  if(game?.cancelTrainMove(train)){uiSound();save();}
};
const picker=document.createElement('select');
picker.id='shape-picker';picker.hidden=true;picker.setAttribute('aria-label','Station shape');
for(const [i,mark] of ['○','△','□','◇','☆','✚','⬠','⛨','☾','♡'].entries()){
  const option=document.createElement('option');option.value=i;option.textContent=mark;picker.append(option);
}
picker.onchange=()=>{shapePick=Number(picker.value);};
$('stock-dock').append(picker);
$('station-tool').onclick=()=>{
  armed=armed==='station'?null:'station';picker.hidden=armed!=='station';uiSound();
};
$('atlas-open').onclick=()=>{progress();modePick=profile.modePick??'Standard';show('atlas');uiSound();};
$('daily').onclick=()=>{modePick='Daily';show('atlas');uiSound();};
$('start').onclick=()=>{progress();begin(cityPick,modePick);};
$('resume').onclick=()=>{show(game.s.failed!==null?'results':game.s.reward?'reward':'game');uiSound();};
$('settings-open').onclick=()=>{show('settings');uiSound();};
$('info-open').onclick=()=>{show('info');uiSound();};
$('retry').onclick=()=>{
  const s=game.s, sameDaily=s.mode==='Daily'&&s.challengeRules===RULES_VERSION;
  begin(s.city,s.mode,sameDaily?s.seed:null,sameDaily?s.challenge:null);
};
$('freeplay').onclick=()=>{
  game.s.mode='Endless';game.s.failed=null;game.s.paused=false;
  show('game');uiSound('confirm');save();
};
$('results-home').onclick=()=>{show('home');uiSound();};
$('export').onclick=exportMap;
function back(){
  if(screen==='info'){show('settings');$('info-open').focus();}
  else if(screen==='settings')show('home');
  else if(screen==='statistics')show('game');
  else if(screen==='atlas')show('home');
  else if(screen==='results')show('home');
  uiSound();
}
for(const button of all('[data-back]'))button.onclick=back;
const fullscreenButtons=[$('fullscreen'),$('home-fullscreen')];
const toggleFullscreen=async()=>{
  try{
    if(document.fullscreenElement)await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
    uiSound('confirm');
  }catch{reject('fsFail');}
};
function syncFullscreenButtons(){
  for(const button of fullscreenButtons)button.setAttribute('aria-pressed',String(!!document.fullscreenElement));
  $('home-fullscreen').setAttribute('aria-label',strings.fullscreen);
  $('home-fullscreen').title=strings.fullscreen;
}
for(const button of fullscreenButtons)button.onclick=toggleFullscreen;
document.addEventListener('fullscreenchange',syncFullscreenButtons);
$('reset-tutorial').onclick=()=>{
  profile.taught=false;
  if(game){game.s.tutorial=0;game.s.crossTip=false;}
  save();say('resetDone');
};
for(const id of Object.keys(settings)){
  const el=$(id);
  if(!el)continue;
  el.addEventListener('input',()=>{
    settings[id]=el.type==='checkbox'?el.checked:el.type==='range'?Number(el.value):el.value;
    if(id==='language')translate();
    if(id==='language')syncFullscreenButtons();
    if(id==='resolution')view.dprLimit=null;
    if(['theme','access','motion','resolution'].includes(id))theme();
    sound.apply();
  });
  el.addEventListener('change',save);
}
systemTheme.addEventListener('change',theme);
// Touches grant user activation on release, not on pointerdown in Safari.
const activateSound=event=>{if(event.isTrusted)sound.activate(true);};
document.addEventListener('pointerdown',event=>{if(event.pointerType==='mouse')activateSound(event);},{passive:true,capture:true});
for(const name of ['pointerup','touchend','click'])document.addEventListener(name,activateSound,{passive:true,capture:true});
$('audio-test')?.addEventListener('click',async()=>{
  if(!settings.volume){say('audioVolume');return;}
  say(await sound.test()?'audioPlaying':'audioBlocked');
});
document.addEventListener('keydown',event=>{
  activateSound(event);
  if(event.key==='Escape'){
    if(gesture||armed){cancelDrag();return;}
    if(screen==='game'){
      const train=game.s.trains.find(t=>t.id===selectedTrain);
      if(game.cancelTrainMove(train)){uiSound();save();}
      else mainMenu();
    }else back();
    return;
  }
  if(screen!=='game'||event.metaKey||event.ctrlKey||['INPUT','SELECT'].includes(document.activeElement.tagName))return;
  const key=event.key;
  if(key===' '&&document.activeElement.tagName!=='BUTTON'){event.preventDefault();speed(0);}
  if(['1','2','4'].includes(key))speed(Number(key));
  if(key.toLowerCase()==='r'&&selectedTrain!==null){
    const train=game.s.trains.find(t=>t.id===selectedTrain);
    if(game.reverseTrain(train))save();
  }
  if(key==='0')view.manual=false;
  if(key==='Delete'||key==='Backspace'){event.preventDefault();removeRoute();}
  if(key.startsWith('Arrow')&&document.activeElement===$('map')){
    event.preventDefault();
    const d=key==='ArrowLeft'||key==='ArrowUp'?-1:1;
    if(armed==='station'){
      shapePick=(shapePick+d+SHAPES.length)%SHAPES.length;picker.value=shapePick;
      return;
    }
    const length=game.s.stations.length;
    keyboardStop=keyboardStop===null?0:(keyboardStop+d+length)%length;
    if(gesture?.keyboard)updateDraft(gesture,game.s.stations[keyboardStop]);
  }
  if(key==='Enter'&&document.activeElement===$('map')&&keyboardStop!==null){
    const p=game.s.stations[keyboardStop];
    if(armed)applyStock(armed,p);
    else if(gesture?.keyboard){
      const g=gesture;gesture=null;
      if(g.invalid)reject(g.invalid);else if(g.changed)edit(g.id,g.ids,g.loop,!!g.original,draftPlan(game,g));
    }else{
      const g=stationGesture(p);
      if(g.id==null)reject('noSlots');else gesture={...g,keyboard:true,hover:p.id};
    }
  }
});

function loop(now){
  const dt=clamp((now-lastFrame)/1000,0,.09);lastFrame=now;
  const live=screen==='game'&&game;
  if(live&&!document.hidden&&dt>0&&dt<.05){
    frameAverage=frameAverage*.981+dt*19;
    if(++framesSeen%120===0&&frameAverage>21&&view.dpr>1.45&&settings.resolution==='auto'){
      view.dprLimit=Math.max(1.45,view.dpr-.3);
    }
  }
  const n=game&&['game','reward','results','failure','statistics'].includes(screen)?game:demo;
  let playing=Boolean(live&&!n.s.paused&&!document.hidden&&!n.s.reward&&n.s.failed===null);
  const attract=n===demo&&screen==='home'&&!settings.motion&&!document.hidden;
  const alpha=simulationClock.frame(now,attract?1:playing?simRate(n.s.speed):0,step=>{
    n.tick(step);
    return !n.s.reward&&n.s.failed===null;
  });
  if(n.s.reward||n.s.failed!==null)playing=false;
  if(n===game){
    for(const action of n.events.splice(0)){
      const p=n.s.stations[action.station];
      if(action.type==='station'&&live)routePolish.queue(n);
      if(p)action.register=clamp(Math.round(-p.y/260),-1,1);
      if(p)action.pan=clamp((p.x-view.cam.x)*view.cam.z/Math.max(1,view.w*.5),-.7,.7);
      sound.event(action,n.city);view.event(n,action);
      if(action.type==='week'){show('reward');save();}
      if(action.type==='failure'){
        progress();show('failure');save();
        transitionTimer=setTimeout(()=>{if(screen==='failure')show('results');},settings.motion?30:1020);
      }
    }
    if(live){
      if(!profile.taught&&n.s.tutorial>=4){profile.taught=true;save();}
      saveClock+=dt;
      if(saveClock>3.5){saveClock=0;progress();saveInIdle();}
    }
    if(now-lastHud>=40){hud();lastHud=now;}
  }else if(demo.events.length)demo.events.length=0;
  if(['home','game','reward','results','failure','statistics'].includes(screen)){
    view.frame(n,dt,Boolean(gesture||cameraGesture),n===demo?'home':'game');
    const activeDraw=playing||attract||Boolean(gesture||cameraGesture)||view.flights.length>0||view.retiredPaint?.size>0||
      now-view.themeStart<230||view.crowdAnimating||Boolean(view.trainAnimationUntil)||screen==='failure';
    // Active frames already redraw; avoid serializing the entire fleet first.
    const stamp=activeDraw?null:[screen,n.s.time,n.s.stations.length,view.w,view.h,view.cam.x.toFixed(2),view.cam.y.toFixed(2),view.cam.z.toFixed(4),
      selected,hoverLine,selectedTrain,keyboardStop,armed,gesture,n.geo,settings.access,settings.motion,game?.s.paused,
      n.s.trains.map(t=>t.id+':'+t.distance+':'+t.cars+':'+t.dir+':'+t.reversed+':'+t.pending?.line+':'+t.carMove?.coach).join(',')];
    if(!stamp||!view.drawStamp||stamp.some((value,i)=>value!==view.drawStamp[i])){
      view.draw(n,playing||attract?alpha:1,screen==='game'?mapOptions():{noQueues:false});
      view.drawStamp=stamp;
    }
  }
  if(screen==='atlas'&&atlasPreview){
    const w=previewView.w,h=previewView.h;
    previewView.resize();
    if(w!==previewView.w||h!==previewView.h){
      previewView.frame(atlasPreview,0,false,'preview',true);previewView.draw(atlasPreview,1,{noQueues:true});
    }
  }
  $('camera-reset').hidden=screen!=='game'||!view.manual;
  if(screen==='game')picker.hidden=armed!=='station';else picker.hidden=true;
  sound.update(n,playing,view.cam);
  requestAnimationFrame(loop);
}
document.addEventListener('visibilitychange',()=>{
  simulationClock.reset(performance.now());
  if(document.hidden){cancelDrag();sound.ctx?.suspend().catch(()=>{});save();}
  else{if(sound.ctx)sound.activate();if(game&&screen==='game')routePolish.queue(game);}
});
window.addEventListener('pagehide',save);
window.addEventListener('pageshow',event=>{
  if(event.persisted)simulationClock.reset(performance.now());
});
for(const el of all('[data-icon]'))el.innerHTML=icon(el.dataset.icon);
if(debugging){
  const panel=$('balance-panel'),controls=$('balance-fields');
  panel.hidden=false;
  for(const [key,name,min,max,step] of [
    ['demand','Demand',.35,2.4,.05],['patience','Patience',.25,2.5,.05],
    ['firstSpawn','First station (s)',12,90,1],['seats','Locomotive capacity',.5,2,.1],
    ['speed','Train speed',.45,1.9,.05]
  ]){
    const row=document.createElement('label'),slider=document.createElement('input'),value=document.createElement('output');
    row.append(name,slider,value);controls.append(row);
    slider.type='range';slider.min=min;slider.max=max;slider.step=step;
    slider.value=BALANCE[key];value.textContent=slider.value;
    slider.oninput=()=>{balanceOverrides[key]=Number(slider.value);value.textContent=slider.value;};
  }
  $('balance-apply').onclick=()=>{
    if(!game||game.s.mode==='Daily')return;
    if('firstSpawn' in balanceOverrides&&game.s.stations.length===3){
      game.s.spawnAt=Math.max(game.s.time+.5,balanceOverrides.firstSpawn);
    }
    const safe={...balanceOverrides};
    if(game.s.trains.length)delete safe.seats;
    game=new Network(game.s.city,game.s.mode,game.s.seed,game.s,{...game.s.balance,...safe});
    game.dirty=true;save();
  };
  $('balance-default').onclick=()=>{
    balanceOverrides=Object.fromEntries(['demand','patience','firstSpawn','seats','speed'].map(key=>[key,BALANCE[key]]));
    const sliders=controls.querySelectorAll('input');
    sliders.forEach((slider,i)=>{slider.value=Object.values(balanceOverrides)[i];slider.oninput();});
    $('balance-apply').click();
  };
  $('balance-copy').onclick=()=>navigator.clipboard.writeText(JSON.stringify(balanceOverrides,null,2));
}
translate();syncFullscreenButtons();theme();show('home');
view.frame(demo,0,false,'home',true);
requestAnimationFrame(loop);

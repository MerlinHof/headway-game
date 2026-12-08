import {polishGeometry} from './network.mjs';

export class RoutePolish {
  constructor({ready,applied}){
    this.ready=ready;
    this.applied=applied;
    this.offline=location.protocol==='file:'||typeof Worker==='undefined';
  }
  cancel(){
    clearTimeout(this.timer);
    this.worker?.terminate();
    this.worker=null;
    this.pending=null;
    this.request=null;
  }
  queue(network){
    this.cancel();
    if(network.s.routes.length<2||network.s.failed!==null)return;
    const {geo:base,city}=network,{stations,routes,trackStyle:style}=network.s;
    const payload={city,stations:stations.map(({id,x,y,hub,activity,shape})=>({id,x,y,hub,activity,shape})),routes,style,base};
    const request=this.request={network,base,city,count:stations.length,payload};
    this.timer=setTimeout(()=>this.start(request),480);
  }
  fresh(request){
    const {network,base,city,count}=request;
    return this.request===request&&network.geo===base&&network.s.failed===null&&
      network.city===city&&network.s.stations.length===count;
  }
  later(cb){
    this.timer=setTimeout(cb,160);
  }
  start(request){
    if(!this.fresh(request))return;
    if(!this.ready(request.network)){this.later(()=>this.start(request));return;}
    if(!this.offline){
      let worker;
      try{
        const version=document.currentScript?.src?.split('?')[1]??document.querySelector('script[src*="game.js"]')?.src.split('?')[1];
        worker=this.worker=new Worker('./game/polish-worker.js'+(version?'?'+version:''));
        worker.onmessage=({data})=>{
          worker.terminate();
          if(this.worker!==worker)return;
          this.worker=null;
          this.finish(request,data);
        };
        worker.onerror=event=>{
          event.preventDefault();
          worker.terminate();
          if(this.worker!==worker)return;
          this.worker=null;this.offline=true;
          this.start(request);
        };
        worker.postMessage(request.payload);
        return;
      }catch{worker?.terminate();this.worker=null;this.offline=true;}
    }
    // A classic offline launch has no local Worker permissions in some
    // browsers. Run one bounded pass at a time, never during a gesture.
    const task=polishGeometry(request.payload);
    const step=()=>{
      if(!this.fresh(request))return;
      if(!this.ready(request.network)){this.later(step);return;}
      const next=task.next();
      if(next.done)this.finish(request,next.value);
      else this.later(step);
    };
    this.later(step);
  }
  finish(request,data){
    if(!this.fresh(request))return;
    if(!this.ready(request.network)){this.later(()=>this.finish(request,data));return;}
    this.request=null;
    if(data&&request.network.acceptPolish(data,request.base))this.applied();
  }
}

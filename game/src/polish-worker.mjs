import {polishGeometry} from './network.mjs';
self.onmessage=({data})=>{
  const task=polishGeometry(data);
  let result;
  do{result=task.next();}while(!result.done);
  self.postMessage(result.value);
};

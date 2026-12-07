export class Heap {
  items=[];
  push(item){
    let i=this.items.length;
    this.items.push(item);
    while(i>0){
      const p=(i-1)>>1;
      if(this.items[p][0]<=item[0])break;
      this.items[i]=this.items[p];i=p;
    }
    this.items[i]=item;
  }
  pop(){
    const first=this.items[0],last=this.items.pop();
    if(!this.items.length)return first;
    let i=0;
    while(i*2+1<this.items.length){
      let child=i*2+1;
      if(this.items[child+1]?.[0]<this.items[child][0])child++;
      if(this.items[child][0]>=last[0])break;
      this.items[i]=this.items[child];i=child;
    }
    this.items[i]=last;
    return first;
  }
}

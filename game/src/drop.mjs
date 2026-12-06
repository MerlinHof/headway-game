// Pick a route before a train so nearby tracks cannot steal a carriage.
export function snapTrack(view,network,point,{touch=false,line=null,coach=false}={}){
  const reach=coach?(touch?40:32):(touch?39:29);
  const nearest=view.trackHit(network,point,reach);
  if(!nearest)return null;
  if(line!=null&&line!==nearest.line){
    const held=view.trackHit(network,point,reach,line);
    if(held&&held.gap<=nearest.gap+(touch?9:6))return held;
  }
  if(line==null){
    const other=view.trackHit(network,point,reach,null,nearest.line);
    if(other&&other.gap-nearest.gap<=3&&other.gap<=10)return null;
  }
  return nearest;
}

export function snapCoach(view,network,point,track,source,touch){
  if(!track)return null;
  return view.trainHit(network,point,touch?58:45,
    train=>train.line===track.line&&train!==source&&network.canAttach(train),true)??null;
}

export function inInventory(client,bounds,touch=false){
  if(!client||!bounds.width||!bounds.height)return false;
  const margin=touch?26:19;
  return client.x>=bounds.left-margin&&client.x<=bounds.right+margin&&
    client.y>=bounds.top-margin&&client.y<=bounds.bottom+margin;
}

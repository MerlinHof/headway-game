import {MAP_REVISION} from './geography.mjs';

export const SAVE_KEY='headway.save.v2';
export const SAVE_FORMAT=2;

// A run belongs to its geography. Preserve preferences and the profile,
// but remove incompatible runs from storage before the game can read them.
export function readSave(storage){
  try{
    const state=JSON.parse(storage.getItem(SAVE_KEY));
    if(state?.version!==SAVE_FORMAT)return null;
    if(state.run&&state.run.mapRevision!==MAP_REVISION){
      state.run=null;
      try{storage.setItem(SAVE_KEY,JSON.stringify(state));}catch{}
    }
    return state;
  }catch{return null;}
}

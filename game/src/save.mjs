export const SAVE_KEY='headway.save.v2';
export const SAVE_FORMAT=3;

// This edition starts fresh. Old runs, scores and unlocks are discarded,
// never translated into the new maps and balance rules.
export function readSave(storage){
  try{
    const state=JSON.parse(storage.getItem(SAVE_KEY));
    if(state?.version===SAVE_FORMAT)return state;
    if(state)storage.removeItem(SAVE_KEY);
  }catch{}
  return null;
}

import assert from 'node:assert/strict';
import {Sound} from '../../src/sound.mjs';
let next='';
const session={set type(v){next=v;}};
globalThis.window={navigator:{audioSession:session}};
const sound=new Sound({music:true,effects:true,volume:.6});
window.AudioContext=class{constructor(){
  assert.equal(next,'playback','iOS media category is set before constructing the Web Audio context');
  throw new Error('test constructor sentinel');
}};
assert.throws(()=>sound.activate(true),/sentinel/);
assert.equal(sound.playbackSession,true);
const muted=new Sound({music:false,effects:false,volume:.6});
next='';
window.AudioContext=undefined;
assert.equal(await muted.activate(true),false);
assert.equal(next,'','muted play does not seize the media session');
assert.equal(await new Sound({music:true,volume:.5}).activate(),false);
assert.equal(next,'','a non-gesture call does not request the media session');

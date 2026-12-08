import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {Script} from 'node:vm';
const folder=new URL('../../',import.meta.url), root=new URL('../',folder);
const tmp=mkdtempSync(join(tmpdir(),'headway-build-'));
try {
  cpSync(new URL('src/',folder),join(tmp,'src'),{recursive:true});
  mkdirSync(join(tmp,'dev'));
  const generator=join(tmp,'dev','build.mjs');
  cpSync(new URL('dev/build.mjs',folder),generator);
  const generate=()=>execFileSync(process.execPath,[generator],{cwd:tmp});
  const html=readFileSync(new URL('index.html',root),'utf8');
  assert.match(html,/<link rel="stylesheet" href="\.\/game\/style\.css(?:\?v=\d+)?">/);
  assert.match(html,/<script defer src="\.\/game\/game\.js(?:\?v=\d+(?:\.\d+)?)?"><\/script>/);
  assert.doesNotMatch(html,/<script type="module"|<style>|save-import|save-export/);
  generate();
  const script=readFileSync(join(tmp,'game.js'),'utf8');
  assert.doesNotMatch(script,/^\s*(?:import|export)\b|\/api\/state|migration|legacy save/m);
  assert.doesNotThrow(()=>new Script(script));
  assert.equal(script,readFileSync(new URL('game.js',folder),'utf8'),'bundled game must match source');
  generate();
  assert.equal(readFileSync(join(tmp,'game.js'),'utf8'),script);
  const worker=readFileSync(join(tmp,'polish-worker.js'),'utf8');
  assert.doesNotThrow(()=>new Script(worker));
  assert.equal(worker,readFileSync(new URL('polish-worker.js',folder),'utf8'),'bundled worker must match source');
  console.log('PASS root index launches a separate, reproducible classic game bundle.');
} finally {
  rmSync(tmp,{recursive:true,force:true});
}

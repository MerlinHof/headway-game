import assert from 'node:assert/strict';
import {Network} from '../../src/network.mjs';

const read=run=>run.statistics().overallWait;
const copy=run=>JSON.parse(JSON.stringify(run.s));
const net=new Network(0,'Creative',910);
const [a,b,c]=net.s.stations;
for(const station of net.s.stations)station.queue=[];
assert.deepEqual(read(net),{average:null,complete:true});

net.addPassenger(a,c.shape);
assert.equal(net.edit(0,[a.id,b.id]),'');
assert.equal(net.edit(1,[b.id,c.id]),'');
const [first,second]=net.s.trains;
net.s.time=6;
assert.equal(net.board(first,a),1);
assert.deepEqual(read(net),{average:null,complete:true});
net.s.time=28; // 22 seconds on a train must not be counted.
net.disembark(first,b,{type:'transfer',passenger:first.people[0].id});
assert.equal(b.queue[0].waited,6);
assert.deepEqual(read(net),{average:null,complete:true});
net.s.time=37;
assert.equal(net.board(second,b),1);
net.s.time=65;
net.disembark(second,c,{type:'deliver',passenger:second.people[0].id});
assert.deepEqual(read(net),{average:15,complete:true}); // 6s + 9s, not 65s.
assert.equal(net.statistics().current.waitSeconds,15);

net.addPassenger(a,c.shape);
net.s.time=68;
assert.equal(net.board(first,a),1);
net.s.time=81;
net.disembark(first,b,{type:'transfer',passenger:first.people[0].id});
b.queue[0].patience=10;
net.addPassenger(c,a.shape); // Waiting/unfinished, even though its queue time grows.
net.s.time=96;
net.expireWaiting(b);
net.expireWaiting(b); // Its abandonment cannot be counted twice.
assert.equal(net.s.records.abandoned,1);
assert.deepEqual(read(net),{average:16.5,complete:true}); // (15 + 3 + 15) / 2.
assert.equal(net.statistics().current.waitSeconds,15);

assert.deepEqual(read(new Network(0,'Creative',1,copy(net))),{average:16.5,complete:true});
console.log('PASS overall passenger wait across queues/transfers, abandonment and current-save persistence.');

const assert=require('node:assert/strict');
const modelFactory=require('./workspace.js');
const C=require('./ontology.json').creative;
const m=modelFactory(C.records,C.axis_order);
assert.equal(m.byId.size,325);
const ids=C.records.slice(0,4).map(r=>r.id);
assert.deepEqual(m.cleanIds([ids[0],'invalid',ids[0],ids[1]]),ids.slice(0,2));
const s=m.normalize({...m.blank(),selection:[...ids,'invalid'],collections:[{name:'One',ids:[ids[0],'invalid']}],drafts:[{id:'d',title:'Draft',parents:ids,axes:{K:'law',P:'unknown',Z:'bad'}}]});
assert.equal(s.selection.length,4);assert.deepEqual(s.collections[0].ids,[ids[0]]);assert.deepEqual(s.drafts[0].axes,{K:'law'});
assert.deepEqual(m.normalize(JSON.parse(JSON.stringify(s))),s);
assert.throws(()=>m.normalize({version:2}));
for(const a of m.summarize(ids)){assert.equal(a.total,4);assert.equal(a.values.reduce((n,[v,count])=>n+count,0),a.known);assert(a.known<=a.total)}
const missing={axes:{K:'unknown'}}, known={axes:{K:'law'}};assert.deepEqual(m.compare(missing,known),{comparable:0,match:0});assert.deepEqual(m.compare(known,known),{comparable:1,match:1});
console.log('Workspace state, ID deduplication, persistence round-trip, cluster counts and known-axis comparison passed.');

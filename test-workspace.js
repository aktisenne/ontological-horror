const assert=require('node:assert/strict');
const modelFactory=require('./workspace.js');
const data=require('./ontology.json'), C=data.creative;
const m=modelFactory(C.records,C.axis_order,{...C.dimensions,W:data.dimensions.substrate,H:data.dimensions.mechanism,P:data.dimensions.purpose});
assert.equal(m.byId.size,325);
const ids=C.records.slice(0,4).map(r=>r.id);
assert.deepEqual(m.cleanIds([ids[0],'invalid',ids[0],ids[1]]),ids.slice(0,2));
const s=m.normalize({...m.blank(),selection:[...ids,'invalid'],collections:[{name:'One',ids:[ids[0],'invalid']}],drafts:[{id:'d',title:'Draft',parents:ids,axes:{K:'law',P:'unknown',Z:'bad'}}]});
assert.equal(s.selection.length,4);assert.deepEqual(s.collections[0].ids,[ids[0]]);assert.deepEqual(s.drafts[0].axes,{K:'law',P:'unknown'});
assert.deepEqual(m.normalize(JSON.parse(JSON.stringify(s))),s);
assert.throws(()=>m.normalize({version:2}));
for(const a of m.summarize(ids)){assert.equal(a.total,4);assert.equal(a.values.reduce((n,[v,count])=>n+count,0),a.known);assert(a.known<=a.total)}
const missing={axes:{K:'unknown'}}, known={axes:{K:'law'}};assert.deepEqual(m.compare(missing,known),{comparable:0,match:0});assert.deepEqual(m.compare(known,known),{comparable:1,match:1});
console.log('Workspace state, ID deduplication, persistence round-trip, cluster counts and known-axis comparison passed.');

const imported={...m.blank(),selection:[ids[0],'missing'],collections:[{name:'One',ids:[ids[0],'missing']}],drafts:[{id:'d',title:'Draft',notes:'Note',prompt:'Prompt',parents:ids,axes:{K:'law',P:'unknown'},tags:['tag']}]};
const preview=m.importPreview(imported);assert.deepEqual(preview.missing,['missing']);assert.deepEqual(preview.imported.selection,[ids[0]]);assert.deepEqual(preview.imported.drafts[0].axes,{K:'law',P:'unknown'});assert.equal(imported.selection.length,2);
assert.throws(()=>m.importPreview({version:1}));
assert.throws(()=>m.importPreview({...imported,selection:[123]}));
assert.throws(()=>m.importPreview({...imported,collections:[...imported.collections,...imported.collections]}));
assert.throws(()=>m.importPreview({...imported,drafts:[...imported.drafts,...imported.drafts]}));
assert.throws(()=>m.importPreview({...imported,drafts:[{...imported.drafts[0],axes:{K:'invalid'}}]}));
assert.throws(()=>m.importPreview({...imported,drafts:[{...imported.drafts[0],notes:'a'.repeat(20001)}]}));
assert.deepEqual(m.importPreview(m.blank()).imported,m.blank());
console.log('Strict import validation, missing IDs preview and explicit unknown preservation passed.');

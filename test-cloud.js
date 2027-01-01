'use strict';
const assert=require('node:assert/strict');
const cloud=require('./cloud.js'),data=require('./ontology.json');
const records=data.creative.records,keys=data.creative.axis_order,registry={...data.creative.dimensions,W:data.dimensions.substrate,H:data.dimensions.mechanism,P:data.dimensions.purpose};
const methods=['pca','umap','tsne'];
const valid=(p,n,d)=>{assert.equal(p.points.length,n);assert.ok(p.points.every(x=>x.length===3&&x.every(Number.isFinite)));assert.ok(p.fidelity===null||p.fidelity>=0&&p.fidelity<=1);if(d===2)assert.ok(p.points.every(x=>x[2]===0))};
for(const method of methods)for(const dimensions of [2,3]){
  const opts={method,dimensions,neighborhood:15,seed:42};
  const p=cloud.embed(records,keys,registry,opts);valid(p,records.length,dimensions);
  assert.deepEqual(p,cloud.embed(records,keys,registry,opts));
  assert.equal(p.explained===null,method!=='pca');
  assert.ok(p.points.some(x=>x.some(v=>Math.abs(v)>1e-6)));
  console.log(method,dimensions+'D',Math.round(p.fidelity*100)+'% 10-neighbor coverage');
}
const D=cloud.inputDistances(records,keys);
assert.equal(D[0][0],0);
const w=cloud.fuzzyGraph(D,15),p=cloud.tsneAffinities(D,15);
assert.ok(Math.abs(p.reduce((a,row)=>a+row.reduce((s,v)=>s+v,0),0)-1)<1e-9);
for(let i=0;i<records.length;i++)for(let j=0;j<records.length;j++){
  assert.equal(w[i][j],w[j][i]);assert.ok(w[i][j]>=0&&w[i][j]<=1);
  assert.equal(p[i][j],p[j][i]);assert.ok(p[i][j]>=0);
}
const synthetic=Array.from({length:36},(_,i)=>({axes:{K:'group'+Math.floor(i/12),W:'group'+Math.floor(i/12),V:'variant'+i%4}}));
const synReg={K:Array.from({length:3},(_,i)=>({id:'group'+i})),W:Array.from({length:3},(_,i)=>({id:'group'+i})),V:Array.from({length:4},(_,i)=>({id:'variant'+i}))};
const sq=(a,b)=>a.reduce((s,v,k)=>s+(v-b[k])**2,0);
for(const method of ['umap','tsne']){
  const opts={method,dimensions:2,neighborhood:5,seed:42};const result=cloud.embed(synthetic,['K','W','V'],synReg,opts);
  valid(result,36,2);
  assert.notDeepEqual(result.points,cloud.embed(synthetic,['K','W','V'],synReg,{...opts,seed:17}).points);
  let nearestSame=0;for(let i=0;i<36;i++){const j=result.points.map((y,j)=>({j,d:sq(result.points[i],y)})).filter(x=>x.j!==i).sort((a,b)=>a.d-b.d)[0].j;nearestSame+=Math.floor(i/12)===Math.floor(j/12)}
  assert.ok(nearestSame>=32,method+' failed synthetic grouping');
  valid(cloud.embed(records,['I'],registry,{method,dimensions:3,neighborhood:5,seed:17}),records.length,3);
  valid(cloud.embed([{axes:{}},{axes:{}},{axes:{}}],['K'],registry,{method,dimensions:2,neighborhood:5}),3,2);
  valid(cloud.embed([{axes:{}}],['K'],registry,{method,dimensions:2}),1,2);
}
assert.equal(cloud.distance({axes:{}},{axes:{}},keys).distance,Infinity);
console.log('All cloud projection tests passed.');

const hits=[{x:0,y:0},{x:5,y:5},{x:10,y:10},{x:15,y:15}];
const square=[[0,0],[10,0],[10,10],[0,10]];
assert.deepEqual(cloud.regionSelection(hits,square),hits.slice(0,3));
assert.deepEqual(cloud.regionSelection(hits,[[10,10],[0,0]],'box'),hits.slice(0,3));
assert.equal(cloud.regionSelection(hits,[[0,0],[5,5],[10,10]]),null);
assert.equal(cloud.regionSelection(hits,[[0,0],[2,2]],'box'),null);
assert.deepEqual(cloud.regionSelection(hits,[[20,20],[30,30]],'box'),[]);
console.log('Lasso and box geometry, boundary inclusion, invalid gesture and empty-region tests passed.');

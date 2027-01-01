// Categorical projection math (Node-testable, no dependencies).
function createOntologyCloud(){
  const unknown = v => !v || v === 'unknown';
  const dot = (a,b) => a.reduce((s,v,i)=>s+v*b[i],0);
  function project(records, keys, registry) {
    const features=keys.flatMap(k=>[...registry[k].filter(v=>!unknown(v.id)).map(v=>[k,v.id]),[k,'?']]);
    const n=records.length, m=features.length;
    const matrix=records.map(r=>features.map(([k,v])=> (unknown(r.axes[k])?'?':r.axes[k])===v?1:0));
    const means=features.map((_,j)=>matrix.reduce((s,r)=>s+r[j],0)/Math.max(n,1));
    const centered=matrix.map(r=>r.map((v,j)=>v-means[j]));
    const multiply=v=>{const out=Array(m).fill(0);for(const r of centered){const d=dot(r,v);for(let j=0;j<m;j++)out[j]+=r[j]*d}return out};
    const vectors=[], values=[];
    const orthogonal=v=>{for(const u of vectors){const d=dot(u,v);v=v.map((x,j)=>x-d*u[j])}return v};
    for(let k=0;k<3;k++){
      let v=orthogonal(Array.from({length:m},(_,j)=>Math.sin((j+1)*(k+1)*1.618)+Math.cos((j+1)*.71)));
      let norm=Math.sqrt(dot(v,v)); v=norm?v.map(x=>x/norm):Array(m).fill(0);
      for(let i=0;i<120;i++){let w=orthogonal(multiply(v));norm=Math.sqrt(dot(w,w));if(norm<1e-10){v=Array(m).fill(0);break}v=w.map(x=>x/norm)}
      const eigen=Math.max(0,dot(v,multiply(v)));vectors.push(v);values.push(eigen);
    }
    const variance=centered.reduce((s,r)=>s+dot(r,r),0);
    return {points:centered.map(r=>vectors.map(v=>dot(r,v))),explained:values.map(v=>variance?v/variance:0)};
  }
  // One-hot Euclidean squared distance: precisely twice the number of
  // categorical mismatches, including a distinct unresolved bucket.
  function inputDistances(records,keys){
    const n=records.length,D=Array.from({length:n},()=>new Float64Array(n));
    for(let i=0;i<n;i++)for(let j=i+1;j<n;j++){
      const d=2*keys.reduce((s,k)=>s+((unknown(records[i].axes[k])?'?':records[i].axes[k])!==(unknown(records[j].axes[k])?'?':records[j].axes[k])?1:0),0);
      D[i][j]=D[j][i]=d;
    }return D;
  }
  function random(seed){
    let state=seed>>>0;
    return ()=>{state=(state+0x6D2B79F5)>>>0;let t=state;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return ((t^(t>>>14))>>>0)/4294967296};
  }
  function sq(a,b,d){let s=0;for(let k=0;k<d;k++){const v=a[k]-b[k];s+=v*v}return s}
  function center(Y,d){for(let k=0;k<d;k++){const m=Y.reduce((s,y)=>s+y[k],0)/Math.max(Y.length,1);for(const y of Y)y[k]-=m}return Y}
  function init(records,keys,registry,d,seed,scale){
    const base=project(records,keys,registry).points,rng=random(seed);
    const spread=Math.sqrt(base.reduce((s,y)=>s+sq(y,[0,0,0],d),0)/Math.max(base.length,1))||1;
    return base.map(y=>Array.from({length:d},(_,k)=>y[k]/spread*scale+(rng()-.5)*scale*.04));
  }
  // Exact symmetrized conditional Gaussian affinities. Subtract the row
  // minimum for numerical stability; categorical ties can limit perplexity.
  function tsneAffinities(D,perplexity){
    const n=D.length,P=Array.from({length:n},()=>new Float64Array(n)),target=Math.log(Math.max(1,Math.min(perplexity,n-1)));
    for(let i=0;i<n;i++){
      const row=D[i],min=Math.min(...Array.from(row).filter((_,j)=>j!==i));
      let lo=0,hi=Infinity,beta=1,sum=0;
      for(let step=0;step<60;step++){
        sum=0;let weighted=0;
        for(let j=0;j<n;j++)if(i!==j){const x=row[j]-min,v=Math.exp(-beta*x);P[i][j]=v;sum+=v;weighted+=x*v}
        const h=Math.log(sum)+beta*weighted/sum;
        if(Math.abs(h-target)<1e-6)break;
        if(h>target){lo=beta;beta=Number.isFinite(hi)?(lo+hi)/2:beta*2}else{hi=beta;beta=(lo+hi)/2}
      }
      for(let j=0;j<n;j++)P[i][j]/=sum;
    }
    for(let i=0;i<n;i++)for(let j=i+1;j<n;j++)P[i][j]=P[j][i]=(P[i][j]+P[j][i])/(2*n);
    return P;
  }
  function tsne(records,keys,registry,D,d,perplexity,seed){
    const n=D.length,P=tsneAffinities(D,perplexity),Y=init(records,keys,registry,d,seed,.0001);
    const v=Y.map(()=>new Float64Array(d)),gains=Y.map(()=>new Float64Array(d).fill(1)),Q=Array.from({length:n},()=>new Float64Array(n));
    for(let step=0;step<750;step++){
      let Z=0;
      for(let i=0;i<n;i++)for(let j=i+1;j<n;j++){const q=1/(1+sq(Y[i],Y[j],d));Q[i][j]=q;Z+=2*q}
      const G=Y.map(()=>new Float64Array(d)),exaggeration=step<150?12:1;
      for(let i=0;i<n;i++)for(let j=i+1;j<n;j++){
        const q=Q[i][j],coeff=4*(exaggeration*P[i][j]-q/Z)*q;
        for(let k=0;k<d;k++){const g=coeff*(Y[i][k]-Y[j][k]);G[i][k]+=g;G[j][k]-=g}
      }
      for(let i=0;i<n;i++)for(let k=0;k<d;k++){
        const g=G[i][k];gains[i][k]=Math.sign(g)!==Math.sign(v[i][k])?gains[i][k]+.2:Math.max(.01,gains[i][k]*.8);
        v[i][k]=(step<150?.5:.8)*v[i][k]-Math.max(50,n/48)*gains[i][k]*g;Y[i][k]+=v[i][k];
      }center(Y,d);
    }
    return Y;
  }
  // Exact k-nearest search with fractional membership at a tied cutoff.
  // Local scales are fitted to log2(k), then the fuzzy union is formed.
  function fuzzyGraph(D,neighbors){
    const n=D.length,k=Math.max(1,Math.min(n-1,neighbors)),W=Array.from({length:n},()=>new Float64Array(n));
    for(let i=0;i<n;i++){
      const sorted=Array.from(D[i],(x,j)=>({j,d:Math.sqrt(x)})).filter(x=>x.j!==i).sort((a,b)=>a.d-b.d||a.j-b.j);
      const cutoff=sorted[k-1].d,near=sorted.filter(x=>x.d<=cutoff),strict=near.filter(x=>x.d<cutoff).length,frac=(k-strict)/(near.length-strict);
      const rho=sorted.find(x=>x.d>0)?.d||0,target=Math.log2(Math.max(2,k));
      const pref=x=>x.d<cutoff?1:frac,weight=(x,sigma)=>pref(x)*Math.exp(-Math.max(0,x.d-rho)/sigma);
      let lo=1e-6,hi=1;
      while(near.reduce((v,x)=>v+weight(x,hi),0)<target&&hi<1e6)hi*=2;
      for(let t=0;t<45;t++){const mid=(lo+hi)/2;if(near.reduce((v,x)=>v+weight(x,mid),0)>target)hi=mid;else lo=mid}
      for(const x of near)W[i][x.j]=weight(x,Math.max(1e-6,(lo+hi)/2));
    }
    for(let i=0;i<n;i++)for(let j=i+1;j<n;j++){const a=W[i][j],b=W[j][i];W[i][j]=W[j][i]=a+b-a*b}
    return W;
  }
  // UMAP fuzzy cross-entropy, evaluated over all pairs rather than sampled
  // negatives. Fixed min_dist=.1 / spread=1 curve fit; Adam optimization.
  // Deliberately small-data implementation, not a port of umap-learn.
  function umap(records,keys,registry,D,d,neighbors,seed){
    const n=D.length,W=fuzzyGraph(D,neighbors),Y=init(records,keys,registry,d,seed,3),a=1.57694346,b=.89506088;
    const m=Y.map(()=>new Float64Array(d)),v=Y.map(()=>new Float64Array(d));
    for(let step=1;step<=450;step++){
      const G=Y.map(()=>new Float64Array(d));
      for(let i=0;i<n;i++)for(let j=i+1;j<n;j++){
        const r2=Math.max(1e-6,sq(Y[i],Y[j],d)),q=1/(1+a*Math.pow(r2,b)),coeff=2*b*(W[i][j]-q)/Math.max(.001,r2);
        for(let k=0;k<d;k++){const g=coeff*(Y[i][k]-Y[j][k]);G[i][k]+=g;G[j][k]-=g}
      }
      const rate=.15*(1-.85*step/450),b1=1-Math.pow(.9,step),b2=1-Math.pow(.999,step);
      for(let i=0;i<n;i++)for(let k=0;k<d;k++){
        const g=G[i][k];m[i][k]=.9*m[i][k]+.1*g;v[i][k]=.999*v[i][k]+.001*g*g;
        Y[i][k]-=rate*(m[i][k]/b1)/(Math.sqrt(v[i][k]/b2)+1e-8);
      }center(Y,d);
    }return Y;
  }
  // Tie-aware local fidelity: share of projected k-nearest neighbors within
  // the input-space kth-neighbor radius. Coarse categorical ties can inflate it.
  function fidelity(D,Y,d,k=10){
    const n=D.length;k=Math.min(k,n-1);if(k<1)return null;let correct=0;
    for(let i=0;i<n;i++){
      const order=Array.from(D[i],(x,j)=>({j,x})).filter(x=>x.j!==i).sort((a,b)=>a.x-b.x);
      const cutoff=order[k-1].x;
      const near=order.map(({j})=>({j,x:sq(Y[i],Y[j],d)})).sort((a,b)=>a.x-b.x||a.j-b.j).slice(0,k);
      correct+=near.filter(({j})=>D[i][j]<=cutoff).length;
    }return correct/(n*k);
  }
  function embed(records,keys,registry,{method='pca',dimensions=3,neighborhood=15,seed=42}={}){
    if(!['pca','umap','tsne'].includes(method)||![2,3].includes(dimensions)||!keys.length)throw Error('Invalid projection options');
    const D=inputDistances(records,keys);
    const n=records.length;
    const pca=method==='pca'?project(records,keys,registry):null;
    let Y=pca?pca.points.map(p=>p.slice(0,dimensions)):n<2?records.map(()=>Array(dimensions).fill(0)):
      method==='umap'?umap(records,keys,registry,D,dimensions,neighborhood,seed):tsne(records,keys,registry,D,dimensions,neighborhood,seed);
    if(Y.some(p=>p.some(x=>!Number.isFinite(x))))throw Error('Projection produced non-finite coordinates');
    return {points:Y.map(p=>dimensions===2?[p[0],p[1],0]:p),explained:pca?.explained||null,fidelity:fidelity(D,Y,dimensions),method};
  }
  function distance(a,b,keys){
    let compared=0,mismatch=0;
    for(const k of keys){if(unknown(a.axes[k])||unknown(b.axes[k]))continue;compared++;if(a.axes[k]!==b.axes[k])mismatch++}
    return {compared,mismatch,distance:compared?mismatch/compared:Infinity}
  }
  // Screen-space selection; null means invalid gesture, not a valid empty region.
  function regionSelection(points,path,mode='lasso'){
    if(path.length<2)return null;
    const a=path[0],b=path[path.length-1];
    const xs=path.map(p=>p[0]),ys=path.map(p=>p[1]);
    if(mode==='box'){
      if(Math.abs(b[0]-a[0])<6||Math.abs(b[1]-a[1])<6)return null;
      return points.filter(p=>p.x>=Math.min(a[0],b[0])&&p.x<=Math.max(a[0],b[0])&&p.y>=Math.min(a[1],b[1])&&p.y<=Math.max(a[1],b[1]));
    }
    if(path.length<3||Math.max(...xs)-Math.min(...xs)<6||Math.max(...ys)-Math.min(...ys)<6)return null;
    let area=0;for(let i=0,j=path.length-1;i<path.length;j=i++)area+=xs[j]*ys[i]-xs[i]*ys[j];
    if(Math.abs(area)<60)return null;
    return points.filter(p=>{let yes=false;for(let i=0,j=path.length-1;i<path.length;j=i++){
      const [x,y]=path[i],[u,v]=path[j];
      if(Math.abs((p.x-u)*(y-v)-(p.y-v)*(x-u))<1e-6&&p.x>=Math.min(x,u)&&p.x<=Math.max(x,u)&&p.y>=Math.min(y,v)&&p.y<=Math.max(y,v))return true;
      if((y>p.y)!==(v>p.y)&&p.x<(u-x)*(p.y-y)/(v-y)+x)yes=!yes;
    }return yes});
  }
  return {project,embed,distance,unknown,inputDistances,fuzzyGraph,tsneAffinities,fidelity,regionSelection};
}
const OntologyCloud=createOntologyCloud();
if(typeof module!=='undefined'&&module.exports)module.exports=OntologyCloud;
if(typeof document!=='undefined')(()=>{
  'use strict';
  const C=data.creative, el=id=>document.getElementById('oc-'+id), records=C.records;
  const registry={...C.dimensions,W:data.dimensions.substrate,H:data.dimensions.mechanism,P:data.dimensions.purpose};
  const names={K:'Kind',W:'Substrate',V:'Violation',H:'Operation',P:'Purpose',E:'Knowledge',I:'Intent',L:'Reality level'};
  const palette=['#e6bd77','#78c9c5','#c6a4ef','#ef9489','#a4d17e','#8daef0','#f0a8d1','#c4c985','#79b6ef','#d4a68f','#a3b8ad','#d5d9de'];
  const node=(t,s)=>{let n=document.createElement(t);if(s!==undefined)n.textContent=s;return n};
  const option=(s,t,v)=>s.add(new Option(t,v));
  const label=(k,v)=>registry[k]?.find(x=>x.id===v)?.label||v||'Unresolved';
  const canvas=el('canvas'), ctx=canvas.getContext('2d');
  let keys=[...C.axis_order], projection, method='pca', points=[], shown=[], selected=null, hits=[], yaw=.48,pitch=-.30,zoom=1, mode3=true, hover=null;
  const cache=new Map();let job=0,worker=null;let tool="rotate",lassoPath=[];
  const pinned=()=>new Set(window.AtlasWorkspace?.selected()||[]);
  const legacy=new Map(data.examples.map(e=>[e.id,e.mappings]));
  const confidence=r=>r.confidence||legacy.get(r.example_id)?.[r.legacy_index]?.confidence||'unrated';
  const methodNames={pca:'PCA',umap:'UMAP',tsne:'t-SNE'};
  const colorValues=()=>el('color').value==='type'?['primary','researched','related','original']:registry[el('color').value].map(v=>v.id).filter(v=>v!=='unknown').concat('?');
  function category(r){const k=el('color').value,v=k==='type'?r.type:r.axes[k];return OntologyCloud.unknown(v)?'?':v}
  function color(r){return palette[Math.max(0,colorValues().indexOf(category(r)))%palette.length]}
  function recompute(){
    if(worker){worker.terminate();worker=null}
    const token=++job,dimensions=mode3?3:2,neighborhood=Number(el('neighborhood').value),seed=Number(el('seed').value);
    el('parameters').hidden=method==='pca';el('neighborhood-label').textContent=method==='tsne'?'Perplexity':'Neighbors';
    const cacheKey=[method,dimensions,keys.join(''),method==='pca'?0:neighborhood,method==='pca'?0:seed].join(':');
    el('variance').textContent='Computing '+methodNames[method]+'…';el('fidelity').textContent='';el('canvas').setAttribute('aria-busy','true');el('add-visible').disabled=true;drag=null;lassoPath=[];
    const request={method,dimensions,neighborhood,seed},activeKeys=[...keys];
    const finish=(result,error)=>{
      if(token!==job)return;
      try{
        if(error)throw new Error(error);
        projection=result||cache.get(cacheKey)||OntologyCloud.embed(records,activeKeys,registry,request);
        if(!cache.has(cacheKey)){if(cache.size>=20)cache.delete(cache.keys().next().value);cache.set(cacheKey,projection)}
        const groups=new Map();
        points=projection.points.map((p,i)=>{const key=p.map(v=>v.toFixed(7)).join(',');if(!groups.has(key))groups.set(key,[]);const point={p,r:records[i],offset:[0,0]};groups.get(key).push(point);return point});
        for(const group of groups.values())if(group.length>1)group.forEach((v,i)=>{const a=i*2.399963;const rad=5*Math.sqrt(i);v.offset=[rad*Math.cos(a),rad*Math.sin(a)]});
        const v=projection.explained;
        const info=v?Math.round(v.slice(0,dimensions).reduce((a,b)=>a+b,0)*100)+'% variance retained':(method==='tsne'?'perplexity ':'neighbors ')+neighborhood+' · seed '+seed;
        el('variance').textContent=dimensions+'D '+methodNames[method]+' · '+info+' · '+keys.length+' axes';
        el('fidelity').textContent=projection.fidelity===null?'Neighborhood coverage unavailable':Math.round(projection.fidelity*100)+'% 10-neighbor coverage (ties included)';
        filter();
      }catch(e){el('variance').textContent='Projection failed: '+e.message;el('fidelity').textContent='';points=[];filter()}
      finally{el('canvas').setAttribute('aria-busy','false');el('add-visible').disabled=false}
    };
    if(method==='pca'||cache.has(cacheKey))finish();else {
      try {
        const source='const engine=('+createOntologyCloud.toString()+')();onmessage=e=>{try{const {records,keys,registry,request}=e.data;postMessage({result:engine.embed(records,keys,registry,request)})}catch(err){postMessage({error:err.message})}}';
        const url=URL.createObjectURL(new Blob([source],{type:'text/javascript'}));
        try{worker=new Worker(url)}finally{URL.revokeObjectURL(url)}
        const w=worker;
        w.onmessage=e=>{w.terminate();if(token!==job)return;worker=null;finish(e.data.result,e.data.error)};
        w.onerror=()=>{w.terminate();if(token!==job)return;worker=null;setTimeout(()=>finish(),30)};
        w.postMessage({records,keys:activeKeys,registry,request});
      }catch(e){if(worker){worker.terminate();worker=null}setTimeout(()=>finish(),30)}
    }
  }
  function legend(){
    const out=el('legend');out.replaceChildren();
    for(const v of colorValues()){if(!shown.some(p=>category(p.r)===v))continue;const item=node('span'),dot=node('i');dot.style.background=palette[colorValues().indexOf(v)%palette.length];item.append(dot,node('span',v==='?'?'Unresolved':label(el('color').value,v)));out.append(item)}
  }
  function filter(){
    const q=el('search').value.toLowerCase().trim(), tag=el('tag').value,type=el('type').value,conf=el('confidence').value;
    shown=points.filter(({r})=>(!q||[r.name,r.description,r.example_id,...r.tags].join(' ').toLowerCase().includes(q))&&(!tag||r.tags.includes(tag))&&(!type||r.type===type)&&(!conf||confidence(r)===conf));
    if(selected&&!shown.some(p=>p.r===selected))selected=null;
    el('count').textContent=shown.length+' / '+records.length+' mappings · '+new Set(shown.map(p=>p.r.example_id)).size+' subjects';
    const pick=el('pick');pick.replaceChildren();option(pick,'Choose a point','');for(const {r} of [...shown].sort((a,b)=>a.r.name.localeCompare(b.r.name)||a.r.legacy_index-b.r.legacy_index))option(pick,r.name+' · '+r.legacy_coordinate,r.id);
    pick.value=selected?.id||'';legend();inspect();draw();
  }
  function draw(){
    const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return;
    const dpr=Math.min(window.devicePixelRatio||1,2);if(canvas.width!==Math.round(w*dpr)||canvas.height!==Math.round(h*dpr)){canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr)}
    ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,w,h);
    const radius=Math.max(.1,...points.map(({p})=>Math.hypot(...p))), scale=Math.min(w,h)*.40/radius*zoom;
    function screen(p){
      const [x,y,z]=p;if(!mode3)return [w/2+x*scale,h/2-y*scale,0];
      const a=x*Math.cos(yaw)+z*Math.sin(yaw),b=-x*Math.sin(yaw)+z*Math.cos(yaw);
      return [w/2+a*scale,h/2-(y*Math.cos(pitch)-b*Math.sin(pitch))*scale,y*Math.sin(pitch)+b*Math.cos(pitch)];
    }
    // A reference frame, not named ontological dimensions.
    ctx.lineWidth=1;for(let i=0;i< (mode3?3:2);i++){const a=[0,0,0],b=[0,0,0];a[i]=-radius;b[i]=radius;const x=screen(a),y=screen(b);ctx.strokeStyle='#344744';ctx.beginPath();ctx.moveTo(x[0],x[1]);ctx.lineTo(y[0],y[1]);ctx.stroke();ctx.fillStyle='#80968e';ctx.font='11px system-ui';ctx.fillText((method==='pca'?'PC':'Dim ')+(i+1),y[0]+4,y[1]-4)}
    hits=shown.map(p=>{const s=screen(p.p);return {...p,x:s[0]+p.offset[0],y:s[1]+p.offset[1],z:s[2]}}).sort((a,b)=>a.z-b.z);
    const focus=hits.find(p=>p.r===selected),pins=pinned();
    if(focus){for(const p of nearest(selected).slice(0,5)){const t=hits.find(h=>h.r===p.r);if(!t)continue;ctx.strokeStyle='#617b78';ctx.setLineDash([3,5]);ctx.beginPath();ctx.moveTo(focus.x,focus.y);ctx.lineTo(t.x,t.y);ctx.stroke();ctx.setLineDash([])}}
    for(const p of hits){const incomplete=keys.some(k=>OntologyCloud.unknown(p.r.axes[k]));const size=p.r===selected?8:4.5;ctx.beginPath();ctx.arc(p.x,p.y,size,0,2*Math.PI);ctx.fillStyle=incomplete?'#131a19':color(p.r);ctx.fill();ctx.strokeStyle=color(p.r);ctx.lineWidth=incomplete?1.8:1;ctx.stroke();if(pins.has(p.r.id)){ctx.beginPath();ctx.arc(p.x,p.y,8.5,0,2*Math.PI);ctx.strokeStyle='#a5e8b3';ctx.lineWidth=1.4;ctx.stroke()}if(p.r===selected){ctx.beginPath();ctx.arc(p.x,p.y,12,0,2*Math.PI);ctx.strokeStyle='#fff';ctx.lineWidth=1.5;ctx.stroke()}}
    if(focus){ctx.font='600 12px system-ui';ctx.fillStyle='#f7f2e4';ctx.fillText(focus.r.name,Math.min(focus.x+13,w-ctx.measureText(focus.r.name).width-5),Math.max(14,focus.y-12))}
    if(lassoPath.length>1){ctx.beginPath();if(tool==='box'){const [x,y]=lassoPath[0],[u,v]=lassoPath[lassoPath.length-1];ctx.rect(x,y,u-x,v-y)}else{ctx.moveTo(...lassoPath[0]);for(const p of lassoPath.slice(1))ctx.lineTo(...p);ctx.closePath()}ctx.fillStyle='#a5e8b329';ctx.fill();ctx.strokeStyle='#a5e8b3';ctx.lineWidth=1.5;ctx.stroke()}
    el('selection-status').textContent=pins.size+' pinned · '+shown.filter(p=>pins.has(p.r.id)).length+' visible in this view';
    if(!shown.length){ctx.fillStyle='#a9b5aa';ctx.font='14px system-ui';ctx.textAlign='center';ctx.fillText('No matches. Change the filters.',w/2,h/2);ctx.textAlign='start'}
  }
  function nearest(r){return shown.filter(p=>p.r!==r&&p.r.example_id!==r.example_id).map(p=>({...p,...OntologyCloud.distance(r,p.r,keys)})).filter(p=>p.compared).sort((a,b)=>a.distance-b.distance||b.compared-a.compared||a.r.id.localeCompare(b.r.id))}
  function visualNearest(r){const source=shown.find(p=>p.r===r);if(!source)return [];return shown.filter(p=>p.r!==r&&p.r.example_id!==r.example_id).map(p=>({...p,visual:Math.hypot(...p.p.map((x,k)=>x-source.p[k])),...OntologyCloud.distance(r,p.r,keys)})).sort((a,b)=>a.visual-b.visual||a.r.id.localeCompare(b.r.id)).slice(0,5)}
  function select(r){selected=r;el('pick').value=r?.id||'';inspect();draw()}
  function inspect(){
    const d=el('inspect');d.replaceChildren();if(!selected){d.append(node('p','Select a point to inspect its complete ontology and nearest neighbors.'));return}
    const r=selected;d.append(node('h3',r.name),node('p',r.type+' · '+r.assessment+' · '+r.legacy_coordinate));
    d.append(node('p','Mapping confidence: '+confidence(r)+(confidence(r)==='low'?' (provisional)':'')));if(r.evidence_basis)d.append(node('p',r.evidence_basis));
    const dl=node('dl');for(const k of C.axis_order){dl.append(node('dt',k+' · '+names[k]),node('dd',label(k,r.axes[k])))}d.append(dl,node('p',r.description),node('p','Tags: '+(r.tags.join(', ')||'none')));
    const pin=node('button',pinned().has(r.id)?'Remove from selection':'Pin mapping');pin.className='ws-primary';pin.onclick=()=>window.AtlasWorkspace.toggle(r.id);
    const b=node('button','Inspect evidence');b.addEventListener('click',()=>window.AtlasWorkspace.openRecord(r.id));d.append(pin,b,node('h4','Nearest by ontology'));
    const neighbors=nearest(r).slice(0,5);if(!neighbors.length)d.append(node('p','No comparable visible mappings.'));
    for(const p of neighbors){const b=node('button',p.r.name+' · '+p.mismatch+'/'+p.compared+' differ');b.className='oc-neighbor';b.addEventListener('click',()=>select(p.r));d.append(b)}
    d.append(node('h4','Nearest in projection'));
    for(const p of visualNearest(r)){const b=node('button',p.r.name+' · '+(p.compared?p.mismatch+'/'+p.compared+' differ':'no shared known axes'));b.className='oc-neighbor';b.addEventListener('click',()=>select(p.r));d.append(b)}
  }
  for(const k of C.axis_order){const l=node('label'),c=node('input');c.type='checkbox';c.checked=true;c.value=k;c.addEventListener('change',()=>{const chosen=[...el('axes').querySelectorAll('input:checked')].map(x=>x.value);if(!chosen.length){c.checked=true;return}keys=chosen;recompute()});l.className='creative-chip';l.append(c,document.createTextNode(k+' '+names[k]));el('axes').append(l);option(el('color'),names[k],k)}
  option(el('color'),'Mapping status','type');el('color').value='V';
  for(const t of C.tag_registry.values)option(el('tag'),t.label,t.id);
  for(const id of ['search','tag','type','confidence'])el(id).addEventListener(id==='search'?'input':'change',filter);
  el('method').addEventListener('change',()=>{method=el('method').value;yaw=.48;pitch=-.30;zoom=1;recompute()});
  for(const id of ['neighborhood','seed'])el(id).addEventListener('change',recompute);
  el('color').addEventListener('change',()=>{legend();draw()});el('pick').addEventListener('change',()=>select(records.find(r=>r.id===el('pick').value)||null));
  const rotate=(a,b)=>{if(!mode3)return;yaw+=a;pitch=Math.max(-1.5,Math.min(1.5,pitch+b));draw()};
  const changeZoom=f=>{zoom=Math.max(.5,Math.min(3,zoom*f));draw()};
  el('rotate-left').onclick=()=>rotate(-.27,0);el('rotate-right').onclick=()=>rotate(.27,0);el('rotate-up').onclick=()=>rotate(0,.27);el('rotate-down').onclick=()=>rotate(0,-.27);el('in').onclick=()=>changeZoom(1.2);el('out').onclick=()=>changeZoom(1/1.2);
  el('mode').onclick=()=>{mode3=!mode3;el('mode').textContent=mode3?'Switch to 2D':'Switch to 3D';recompute()};
  el('reset').onclick=()=>{yaw=.48;pitch=-.30;zoom=1;mode3=true;el('mode').textContent='Switch to 2D';keys=[...C.axis_order];for(const c of el('axes').querySelectorAll('input'))c.checked=true;el('search').value=el('tag').value=el('type').value=el('confidence').value='';el('color').value='V';el('method').value=method='pca';el('neighborhood').value='15';el('seed').value='42';selected=null;setTool("rotate");recompute()};
  function setTool(v){tool=v;drag=null;lassoPath=[];for(const k of ['lasso','box'])el(k).setAttribute('aria-pressed',String(v===k));canvas.dataset.tool=v;el('gesture-status').textContent=v==='rotate'?'Drag to rotate. Shift-click to pin.':'Drag to select; hold Shift to add. Click a point to toggle its pin.';draw()}
  for(const k of ['lasso','box'])el(k).onclick=()=>setTool(tool===k?'rotate':k);
  el('add-visible').onclick=()=>{if(shown.length)window.AtlasWorkspace.setSelection(shown.map(p=>p.r.id),{append:true})};
  document.addEventListener('atlas:selection',()=>{inspect();draw()});
  document.addEventListener('atlas:mode',e=>{if(e.detail==='explore')requestAnimationFrame(draw)});
  document.addEventListener('atlas:focus',e=>{const r=records.find(r=>r.id===e.detail);if(!r)return;el('search').value=el('tag').value=el('type').value=el('confidence').value='';filter();select(r)});
  let drag=null;
  const local=e=>{const b=canvas.getBoundingClientRect();return [e.clientX-b.left,e.clientY-b.top]};
  const nearestHit=e=>{const box=canvas.getBoundingClientRect(),x=e.clientX-box.left,y=e.clientY-box.top;return [...hits].reverse().map(p=>({p,d:Math.hypot(p.x-x,p.y-y)})).filter(p=>p.d<11).sort((a,b)=>a.d-b.d)[0]?.p};
  const clearGesture=()=>{drag=null;lassoPath=[];draw()};
  canvas.addEventListener('pointerdown',e=>{if(drag||e.button!==0||canvas.getAttribute('aria-busy')==='true')return;drag={id:e.pointerId,x:e.clientX,y:e.clientY,moved:false,shift:e.shiftKey,tool};if(tool!=='rotate')lassoPath=[local(e)];canvas.setPointerCapture(e.pointerId)});
  canvas.addEventListener('pointermove',e=>{const tip=el('tooltip');if(drag){if(e.pointerId!==drag.id)return;if(drag.tool!=='rotate'){const p=local(e),last=lassoPath[lassoPath.length-1];if(Math.hypot(p[0]-last[0],p[1]-last[1])>=2){if(drag.tool==='box')lassoPath=[lassoPath[0],p];else if(lassoPath.length<4096)lassoPath.push(p)}if(Math.hypot(e.clientX-drag.x,e.clientY-drag.y)>=5)drag.moved=true;draw();tip.hidden=true;return}const dx=e.clientX-drag.x,dy=e.clientY-drag.y;if(Math.abs(dx)+Math.abs(dy)>2)drag.moved=true;if(drag.moved){rotate(dx*.008,dy*.008);drag.x=e.clientX;drag.y=e.clientY}tip.hidden=true;return}const p=nearestHit(e);tip.hidden=!p;if(p){tip.textContent=p.r.name+' · '+p.r.legacy_coordinate;tip.style.left=Math.max(4,Math.min(canvas.clientWidth-180,e.offsetX+12))+'px';tip.style.top=(e.offsetY+55)+'px'}});
  canvas.addEventListener('pointerup',e=>{if(!drag||drag.id!==e.pointerId)return;const d=drag;
    if(d.tool!=='rotate'&&(d.moved||Math.hypot(e.clientX-d.x,e.clientY-d.y)>=5)){
      lassoPath.push(local(e));const picked=OntologyCloud.regionSelection(hits,lassoPath,d.tool);
      if(picked){window.AtlasWorkspace.setSelection(picked.map(p=>p.r.id),{append:d.shift});el('gesture-status').textContent=picked.length+' mappings in region · '+(d.shift?'added to':'replaced')+' selection.'}
      else el('gesture-status').textContent='Region too small or incomplete. Selection unchanged.';
    }else if(!d.moved){const p=nearestHit(e);if(p){select(p.r);if(d.shift||d.tool!=='rotate')window.AtlasWorkspace.toggle(p.r.id)}}
    clearGesture();
  });canvas.addEventListener('pointercancel',clearGesture);canvas.addEventListener('lostpointercapture',clearGesture);canvas.addEventListener('pointerleave',()=>el('tooltip').hidden=true);
  canvas.addEventListener('keydown',e=>{if(e.key==='Escape'){clearGesture();el('gesture-status').textContent='Gesture cancelled. Selection unchanged.'}});
  canvas.addEventListener('keydown',e=>{const actions={ArrowLeft:()=>rotate(-.2,0),ArrowRight:()=>rotate(.2,0),ArrowUp:()=>rotate(0,.2),ArrowDown:()=>rotate(0,-.2),'+':()=>changeZoom(1.2),'-':()=>changeZoom(1/1.2)};if(actions[e.key]){e.preventDefault();actions[e.key]()}});
  new ResizeObserver(draw).observe(canvas);recompute();
})();

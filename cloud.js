// Categorical projection math (Node-testable, no dependencies).
const OntologyCloud = (() => {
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
  function distance(a,b,keys){
    let compared=0,mismatch=0;
    for(const k of keys){if(unknown(a.axes[k])||unknown(b.axes[k]))continue;compared++;if(a.axes[k]!==b.axes[k])mismatch++}
    return {compared,mismatch,distance:compared?mismatch/compared:Infinity}
  }
  return {project,distance,unknown};
})();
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
  let keys=[...C.axis_order], projection, points=[], shown=[], selected=null, hits=[], yaw=.48,pitch=-.30,zoom=1, mode3=true, hover=null;
  const colorValues=()=>el('color').value==='type'?['primary','researched','related','original']:registry[el('color').value].map(v=>v.id).filter(v=>v!=='unknown').concat('?');
  function category(r){const k=el('color').value,v=k==='type'?r.type:r.axes[k];return OntologyCloud.unknown(v)?'?':v}
  function color(r){return palette[Math.max(0,colorValues().indexOf(category(r)))%palette.length]}
  function recompute(){
    projection=OntologyCloud.project(records,keys,registry);
    const groups=new Map();
    points=projection.points.map((p,i)=>{const key=p.map(v=>v.toFixed(7)).join(',');if(!groups.has(key))groups.set(key,[]);const point={p,r:records[i],offset:[0,0]};groups.get(key).push(point);return point});
    for(const group of groups.values())if(group.length>1)group.forEach((v,i)=>{const a=i*2.399963;const rad=5*Math.sqrt(i);v.offset=[rad*Math.cos(a),rad*Math.sin(a)]});
    const v=projection.explained;
    el('variance').textContent=(mode3?'3D':'2D')+' PCA · '+Math.round(v.slice(0,mode3?3:2).reduce((a,b)=>a+b,0)*100)+'% of categorical variance retained · '+keys.length+' axes';
    filter();
  }
  function legend(){
    const out=el('legend');out.replaceChildren();
    for(const v of colorValues()){if(!shown.some(p=>category(p.r)===v))continue;const item=node('span'),dot=node('i');dot.style.background=palette[colorValues().indexOf(v)%palette.length];item.append(dot,node('span',v==='?'?'Unresolved':label(el('color').value,v)));out.append(item)}
  }
  function filter(){
    const q=el('search').value.toLowerCase().trim(), tag=el('tag').value,type=el('type').value;
    shown=points.filter(({r})=>(!q||[r.name,r.description,r.example_id,...r.tags].join(' ').toLowerCase().includes(q))&&(!tag||r.tags.includes(tag))&&(!type||r.type===type));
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
    ctx.lineWidth=1;for(let i=0;i< (mode3?3:2);i++){const a=[0,0,0],b=[0,0,0];a[i]=-radius;b[i]=radius;const x=screen(a),y=screen(b);ctx.strokeStyle='#344744';ctx.beginPath();ctx.moveTo(x[0],x[1]);ctx.lineTo(y[0],y[1]);ctx.stroke();ctx.fillStyle='#80968e';ctx.font='11px system-ui';ctx.fillText('PC'+(i+1),y[0]+4,y[1]-4)}
    hits=shown.map(p=>{const s=screen(p.p);return {...p,x:s[0]+p.offset[0],y:s[1]+p.offset[1],z:s[2]}}).sort((a,b)=>a.z-b.z);
    const focus=hits.find(p=>p.r===selected);
    if(focus){for(const p of nearest(selected).slice(0,5)){const t=hits.find(h=>h.r===p.r);if(!t)continue;ctx.strokeStyle='#617b78';ctx.setLineDash([3,5]);ctx.beginPath();ctx.moveTo(focus.x,focus.y);ctx.lineTo(t.x,t.y);ctx.stroke();ctx.setLineDash([])}}
    for(const p of hits){const incomplete=keys.some(k=>OntologyCloud.unknown(p.r.axes[k]));const size=p.r===selected?8:4.5;ctx.beginPath();ctx.arc(p.x,p.y,size,0,2*Math.PI);ctx.fillStyle=incomplete?'#131a19':color(p.r);ctx.fill();ctx.strokeStyle=color(p.r);ctx.lineWidth=incomplete?1.8:1;ctx.stroke();if(p.r===selected){ctx.beginPath();ctx.arc(p.x,p.y,12,0,2*Math.PI);ctx.strokeStyle='#fff';ctx.lineWidth=1.5;ctx.stroke()}}
    if(focus){ctx.font='600 12px system-ui';ctx.fillStyle='#f7f2e4';ctx.fillText(focus.r.name,Math.min(focus.x+13,w-ctx.measureText(focus.r.name).width-5),Math.max(14,focus.y-12))}
    if(!shown.length){ctx.fillStyle='#a9b5aa';ctx.font='14px system-ui';ctx.textAlign='center';ctx.fillText('No matches. Change the filters.',w/2,h/2);ctx.textAlign='start'}
  }
  function nearest(r){return shown.filter(p=>p.r!==r&&p.r.example_id!==r.example_id).map(p=>({...p,...OntologyCloud.distance(r,p.r,keys)})).filter(p=>p.compared).sort((a,b)=>a.distance-b.distance||b.compared-a.compared||a.r.id.localeCompare(b.r.id))}
  function select(r){selected=r;el('pick').value=r?.id||'';inspect();draw()}
  function inspect(){
    const d=el('inspect');d.replaceChildren();if(!selected){d.append(node('p','Select a point to inspect its complete ontology and nearest neighbors.'));return}
    const r=selected;d.append(node('h3',r.name),node('p',r.type+' · '+r.assessment+' · '+r.legacy_coordinate));
    const dl=node('dl');for(const k of C.axis_order){dl.append(node('dt',k+' · '+names[k]),node('dd',label(k,r.axes[k])))}d.append(dl,node('p',r.description),node('p','Tags: '+(r.tags.join(', ')||'none')));
    const b=node('button','Open relational record');b.addEventListener('click',()=>document.dispatchEvent(new CustomEvent('atlas:record',{detail:r.id})));d.append(b,node('h4','Nearest mappings'));
    const neighbors=nearest(r).slice(0,5);if(!neighbors.length)d.append(node('p','No comparable visible mappings.'));
    for(const p of neighbors){const b=node('button',p.r.name+' · '+p.mismatch+'/'+p.compared+' differ');b.className='oc-neighbor';b.addEventListener('click',()=>select(p.r));d.append(b)}
  }
  for(const k of C.axis_order){const l=node('label'),c=node('input');c.type='checkbox';c.checked=true;c.value=k;c.addEventListener('change',()=>{const chosen=[...el('axes').querySelectorAll('input:checked')].map(x=>x.value);if(!chosen.length){c.checked=true;return}keys=chosen;recompute()});l.className='creative-chip';l.append(c,document.createTextNode(k+' '+names[k]));el('axes').append(l);option(el('color'),names[k],k)}
  option(el('color'),'Mapping status','type');el('color').value='V';
  for(const t of C.tag_registry.values)option(el('tag'),t.label,t.id);
  for(const id of ['search','tag','type'])el(id).addEventListener(id==='search'?'input':'change',filter);
  el('color').addEventListener('change',()=>{legend();draw()});el('pick').addEventListener('change',()=>select(records.find(r=>r.id===el('pick').value)||null));
  const rotate=(a,b)=>{if(!mode3)return;yaw+=a;pitch=Math.max(-1.5,Math.min(1.5,pitch+b));draw()};
  const changeZoom=f=>{zoom=Math.max(.5,Math.min(3,zoom*f));draw()};
  el('rotate-left').onclick=()=>rotate(-.27,0);el('rotate-right').onclick=()=>rotate(.27,0);el('rotate-up').onclick=()=>rotate(0,.27);el('rotate-down').onclick=()=>rotate(0,-.27);el('in').onclick=()=>changeZoom(1.2);el('out').onclick=()=>changeZoom(1/1.2);
  el('mode').onclick=()=>{mode3=!mode3;el('mode').textContent=mode3?'Switch to 2D':'Switch to 3D';recompute()};
  el('reset').onclick=()=>{yaw=.48;pitch=-.30;zoom=1;mode3=true;el('mode').textContent='Switch to 2D';keys=[...C.axis_order];for(const c of el('axes').querySelectorAll('input'))c.checked=true;el('search').value=el('tag').value=el('type').value='';el('color').value='V';selected=null;recompute()};
  let drag=null;
  const nearestHit=e=>{const box=canvas.getBoundingClientRect(),x=e.clientX-box.left,y=e.clientY-box.top;return [...hits].reverse().map(p=>({p,d:Math.hypot(p.x-x,p.y-y)})).filter(p=>p.d<11).sort((a,b)=>a.d-b.d)[0]?.p};
  canvas.addEventListener('pointerdown',e=>{drag={x:e.clientX,y:e.clientY,moved:false};canvas.setPointerCapture(e.pointerId)});
  canvas.addEventListener('pointermove',e=>{const tip=el('tooltip');if(drag){const dx=e.clientX-drag.x,dy=e.clientY-drag.y;if(Math.abs(dx)+Math.abs(dy)>2)drag.moved=true;if(drag.moved){rotate(dx*.008,dy*.008);drag.x=e.clientX;drag.y=e.clientY}tip.hidden=true;return}const p=nearestHit(e);tip.hidden=!p;if(p){tip.textContent=p.r.name+' · '+p.r.legacy_coordinate;tip.style.left=Math.max(4,Math.min(canvas.clientWidth-180,e.offsetX+12))+'px';tip.style.top=(e.offsetY+55)+'px'}});
  canvas.addEventListener('pointerup',e=>{if(drag&&!drag.moved){const p=nearestHit(e);if(p)select(p.r)}drag=null});canvas.addEventListener('pointercancel',()=>drag=null);canvas.addEventListener('pointerleave',()=>el('tooltip').hidden=true);
  canvas.addEventListener('keydown',e=>{const actions={ArrowLeft:()=>rotate(-.2,0),ArrowRight:()=>rotate(.2,0),ArrowUp:()=>rotate(0,.2),ArrowDown:()=>rotate(0,-.2),'+':()=>changeZoom(1.2),'-':()=>changeZoom(1/1.2)};if(actions[e.key]){e.preventDefault();actions[e.key]()}});
  new ResizeObserver(draw).observe(canvas);recompute();
})();

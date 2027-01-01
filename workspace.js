// Workspace state and presentation. The ontology is immutable; only record IDs,
// collections, notes and speculative drafts persist locally.
function createWorkspaceModel(records, axes, registry={}) {
  const ids=new Set(records.map(r=>r.id)), byId=new Map(records.map(r=>[r.id,r]));
  const known=v=>Boolean(v)&&v!=='unknown';
  const cleanIds=xs=>Array.isArray(xs)?[...new Set(xs.filter(x=>typeof x==='string'&&ids.has(x)))]:[];
  const text=(v,max=20000)=>typeof v==='string'?v.slice(0,max):'';
  const validAxes=a=>Object.fromEntries(axes.filter(k=>a&&typeof a[k]==='string'&&(registry[k]?registry[k].some(v=>v.id===a[k]):a[k].length>0)).map(k=>[k,text(a[k],100)]));
  const blank=()=>({version:1,selection:[],collections:[],notes:'',drafts:[]});
  function normalize(s,{strict=false}={}){
    if(!s||s.version!==1)throw new Error('Unsupported workspace format');
    if(strict&&(!Array.isArray(s.selection)||!Array.isArray(s.collections)||!Array.isArray(s.drafts)||typeof s.notes!=='string'))throw new Error('Workspace must contain selection, collections, drafts and notes.');
    if(strict&&(s.collections.length>100||s.drafts.length>100||s.notes.length>20000))throw new Error('Workspace exceeds the supported local limits.');
    const idList=v=>Array.isArray(v)&&v.every(id=>typeof id==='string');
    if(strict&&!idList(s.selection))throw new Error('Invalid selection IDs');
    const seenNames=new Set(),seenDrafts=new Set(),collections=[],drafts=[];
    for(const x of Array.isArray(s.collections)?s.collections.slice(0,100):[]){
      const name=text(x?.name,100).trim();
      if(!name||seenNames.has(name)||!Array.isArray(x?.ids)||(strict&&(!idList(x.ids)||x.name.length>100))){if(strict)throw new Error('Invalid or duplicate collection name / mapping list');continue}
      seenNames.add(name);collections.push({name,ids:cleanIds(x.ids)});
    }
    for(const x of Array.isArray(s.drafts)?s.drafts.slice(0,100):[]){
      const id=text(x?.id,100);
      if(!id||seenDrafts.has(id)||!Array.isArray(x?.parents)||(strict&&(!idList(x.parents)||x.id.length>100))){if(strict)throw new Error('Invalid or duplicate draft ID / parent list');continue}
      const selectedAxes=validAxes(x.axes);if(strict&&(!x.axes||typeof x.axes!=='object'||Array.isArray(x.axes)||Object.keys(x.axes).length!==Object.keys(selectedAxes).length))throw new Error('Draft contains an unrecognized axis or category');
      if(strict&&(['title','notes','prompt'].some(k=>typeof x[k]!=='string')||!Array.isArray(x.tags)||x.title.length>200||x.notes.length>20000||x.prompt.length>20000||x.tags.length>100||x.tags.some(t=>typeof t!=='string'||t.length>100)))throw new Error('Invalid draft text or tags');
      seenDrafts.add(id);drafts.push({id,title:text(x.title,200),notes:text(x.notes),parents:cleanIds(x.parents),axes:selectedAxes,prompt:text(x.prompt),tags:Array.isArray(x.tags)?[...new Set(x.tags.slice(0,100).filter(t=>typeof t==='string').map(t=>text(t,100)))]:[]});
    }
    return {version:1,selection:cleanIds(s.selection),notes:text(s.notes),collections,drafts};
  }
  function importPreview(raw){
    const imported=normalize(raw,{strict:true});
    const oldIds=[...raw.selection,...raw.collections.flatMap(c=>c.ids),...raw.drafts.flatMap(d=>d.parents)];
    const missing=[...new Set(oldIds.filter(id=>!ids.has(id)))];
    return {imported,missing};
  }
  function summarize(selected){
    const rs=cleanIds(selected).map(id=>byId.get(id));
    return axes.map(k=>{
      const counts=new Map();let n=0;
      for(const r of rs){const v=r.axes[k];if(known(v)){n++;counts.set(v,(counts.get(v)||0)+1)}}
      return {axis:k,total:rs.length,known:n,values:[...counts].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0]))};
    });
  }
  function compare(a,b){let comparable=0,match=0;for(const k of axes)if(known(a.axes[k])&&known(b.axes[k])){comparable++;if(a.axes[k]===b.axes[k])match++}return {comparable,match}}
  return {blank,normalize,importPreview,cleanIds,summarize,compare,byId,known};
}
if(typeof module!=='undefined'&&module.exports)module.exports=createWorkspaceModel;
if(typeof document!=='undefined')(()=>{
  'use strict';
  const C=data.creative, el=id=>document.getElementById('ws-'+id);
  const registry={...C.dimensions,W:data.dimensions.substrate,H:data.dimensions.mechanism,P:data.dimensions.purpose};
  const model=createWorkspaceModel(C.records,C.axis_order,registry);
  const axisNames={K:'Kind',W:'Substrate',V:'Violation',H:'Operation',P:'Purpose',E:'Knowledge',I:'Intent',L:'Reality level'};
  const byExample=new Map(data.examples.map(e=>[e.id,e])), legacy=r=>byExample.get(r.example_id)?.mappings[r.legacy_index], confidence=r=>r.confidence||legacy(r)?.confidence||'unrated';
  const label=(k,v)=>registry[k]?.find(x=>x.id===v)?.label||v||'Unresolved';
  const node=(t,s,c)=>{const n=document.createElement(t);if(s!==undefined)n.textContent=s;if(c)n.className=c;return n};
  const btn=(s,fn,c)=>{const b=node('button',s,c);b.type='button';b.onclick=fn;return b};
  const storageKey='ontological-horror.workspace.v1';
  let state=model.blank(), mode='explore', view='catalog', catalogPage=0, comparisonPage=0, record=null, currentDraft=null, pendingImport=null;
  try{const saved=localStorage.getItem(storageKey);if(saved)state=model.normalize(JSON.parse(saved))}catch(e){el('status').textContent='Local storage unavailable or unreadable; export to save your work.'}
  function save(){try{localStorage.setItem(storageKey,JSON.stringify(state));el('status').textContent='Saved on this device.'}catch(e){el('status').textContent='Local storage unavailable; export to save your work.'}}
  function change(){save();renderSelection();renderComparison();renderCatalog();if(record)renderRecord();document.dispatchEvent(new CustomEvent('atlas:selection',{detail:[...state.selection]}))}
  function setSelection(ids,{append=false}={}){comparisonPage=0;state.selection=model.cleanIds(append?[...state.selection,...ids]:ids);change()}
  function toggle(id){setSelection(state.selection.includes(id)?state.selection.filter(x=>x!==id):[...state.selection,id])}
  function researchView(v){
    view=v;
    for(const n of document.querySelectorAll('[data-research-view]'))n.hidden=n.dataset.researchView!==v;
    for(const b of document.querySelectorAll('[data-view]'))b.setAttribute('aria-pressed',String(b.dataset.view===v));
    if(v==='compare')renderComparison();if(v==='catalog')renderCatalog();
  }
  function setMode(m,v){
    mode=m;
    for(const n of document.querySelectorAll('[data-workspace-mode]'))n.hidden=n.dataset.workspaceMode!==m;
    for(const a of document.querySelectorAll('[data-mode]')){if(a.dataset.mode===m)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')}
    if(m==='research')researchView(v||view);
    if(m==='create')renderDrafts();
    document.dispatchEvent(new CustomEvent('atlas:mode',{detail:m}));
  }
  function navigate(m,v){const h=m==='explore'?'#cloud':m==='research'?(v==='coverage'?'#space':v==='leads'?'#research-leads':v==='compare'?'#compare':v==='taxonomy'?'#taxonomy':'#research'):'#creative';if(location.hash!==h)history.pushState(null,'',h);setMode(m,v);window.scrollTo(0,0)}
  function route(){const h=location.hash;let v={'#space':'coverage','#research-leads':'leads','#compare':'compare','#taxonomy':'taxonomy','#research':'catalog'}[h];setMode(v?'research':h==='#creative'?'create':'explore',v)}
  for(const a of document.querySelectorAll('[data-mode]'))a.addEventListener('click',e=>{e.preventDefault();navigate(a.dataset.mode,a.dataset.mode==='research'?view:undefined)});
  for(const b of document.querySelectorAll('[data-view]'))b.onclick=()=>navigate('research',b.dataset.view);
  window.addEventListener('popstate',route);window.addEventListener('hashchange',route);
  function openRecord(id){record=model.byId.get(id);if(!record)return;navigate('research','catalog');renderRecord();el('record').scrollIntoView({block:'nearest'})}
  function renderSelection(){
    const out=el('selection');out.replaceChildren();el('total').textContent=state.selection.length+' selected';el('jump').textContent='Workspace · '+state.selection.length;
    if(!state.selection.length)out.append(node('p','Pin examples from the cloud or catalog.','ws-stat'));
    for(const id of state.selection){const r=model.byId.get(id),row=node('div',undefined,'ws-pinned');const focus=btn(r.name,()=>{navigate('explore');document.dispatchEvent(new CustomEvent('atlas:focus',{detail:id}))});focus.title='Locate in cloud';const remove=btn('×',()=>toggle(id));remove.setAttribute('aria-label','Remove '+r.name);row.append(focus,remove);out.append(row)}
    el('compare').disabled=!state.selection.length;el('clear').disabled=!state.selection.length;
    const c=el('collections'),previous=c.value;c.replaceChildren(new Option('Saved collections',''));state.collections.forEach((v,i)=>c.add(new Option(v.name,String(i))));if([...c.options].some(o=>o.value===previous))c.value=previous;
    el('save').disabled=!state.selection.length;el('load').disabled=c.value==='';el('delete').disabled=c.value==='';
  }
  function renderComparison(){
    const rs=state.selection.map(id=>model.byId.get(id));const out=el('comparison');out.replaceChildren();el('comparison-count').textContent=rs.length+' mappings';
    const cluster=el('cluster');cluster.replaceChildren();
    if(!rs.length){comparisonPage=0;out.append(node('p','Select mappings in Explore or Catalog.'));return}
    const pages=Math.max(1,Math.ceil(rs.length/6));comparisonPage=Math.min(comparisonPage,pages-1);
    const subset=rs.slice(comparisonPage*6,comparisonPage*6+6);
    if(pages>1){const bar=node('div',undefined,'spacebar');const prev=btn('Previous profiles',()=>{comparisonPage--;renderComparison()}),next=btn('Next profiles',()=>{comparisonPage++;renderComparison()});prev.disabled=comparisonPage===0;next.disabled=comparisonPage+1>=pages;bar.append(node('p','Profiles '+(comparisonPage*6+1)+'–'+Math.min(rs.length,comparisonPage*6+6)+' of '+rs.length+'; summary includes all.','ws-stat'),prev,next);out.append(bar)}
    const table=node('table'),head=node('thead'),body=node('tbody'),row=node('tr');row.append(node('th','Axis'));for(const r of subset){const h=node('th');h.append(btn(r.name,()=>openRecord(r.id)));row.append(h)}head.append(row);
    for(const k of C.axis_order){const row=node('tr'),vs=subset.map(r=>r.axes[k]),same=vs.every(model.known)&&new Set(vs).size===1;row.append(node('td',k+' · '+axisNames[k]));for(const v of vs)row.append(node('td',label(k,v),!model.known(v)?'ws-unresolved':same?'ws-same':'ws-diff'));body.append(row)}
    for(const [name,get] of [['Confidence',confidence],['Assessment',r=>r.assessment],['Tags',r=>r.tags.join(', ')||'—']]){const tr=node('tr');tr.append(node('td',name));subset.forEach(r=>tr.append(node('td',get(r))));body.append(tr)}
    table.append(head,body);out.append(table);
    if(rs.length===2){const c=model.compare(rs[0],rs[1]);out.append(node('p',c.comparable?c.match+' of '+c.comparable+' mutually known axes match; '+(C.axis_order.length-c.comparable)+' unresolved.':'No mutually known axes.'))}
    cluster.append(node('h3','Cluster profile'),node('p','Distributions across all selected mappings. This is a user-selected group, not a statistically inferred cluster.','ws-stat'));
    const bars=node('div',undefined,'ws-bars');
    for(const s of model.summarize(state.selection)){const card=node('div',undefined,'ws-card');card.append(node('h3',s.axis+' · '+axisNames[s.axis]),node('p',s.known+' / '+s.total+' known','ws-stat'));for(const [v,n] of s.values.slice(0,5)){const line=node('div',undefined,'ws-line');line.append(node('span',label(s.axis,v)),node('span',n+' / '+s.known,'ws-stat'));const bar=node('div',undefined,'ws-bar'),i=node('i');i.style.width=(100*n/s.known)+'%';bar.append(i);card.append(line,bar)}if(s.values.length>5)card.append(node('p','+'+(s.values.length-5)+' other values','ws-stat'));bars.append(card)}cluster.append(bars);
  }
  function renderCatalog(){
    const q=el('search').value.toLowerCase().trim(),conf=el('confidence').value,kind=el('status-filter').value;
    const rs=C.records.filter(r=>(!conf||confidence(r)===conf)&&(!kind||kind===r.type)&&(!q||[r.name,byExample.get(r.example_id)?.work,r.description,r.legacy_coordinate,...r.tags,...C.axis_order.map(k=>label(k,r.axes[k]))].join(' ').toLowerCase().includes(q))).sort((a,b)=>a.name.localeCompare(b.name));
    const size=20;catalogPage=Math.min(catalogPage,Math.max(0,Math.ceil(rs.length/size)-1));const from=catalogPage*size;
    el('catalog-count').textContent=rs.length+' / '+C.records.length+' mappings';el('catalog-page').textContent=rs.length?(from+1)+'–'+Math.min(rs.length,from+size)+' of '+rs.length:'No matching mappings';el('prev').disabled=catalogPage===0;el('next').disabled=from+size>=rs.length;
    const out=el('catalog');out.replaceChildren();for(const r of rs.slice(from,from+size)){const tr=node('tr'),name=node('td');name.append(btn(r.name,()=>openRecord(r.id)),node('p',r.legacy_coordinate,'ws-stat'));const cell=node('td');cell.append(node('span',label('V',r.axes.V)+' / '+label('H',r.axes.H)),node('p',r.type+' · '+r.assessment,'ws-stat'));const pin=node('td');pin.append(btn(state.selection.includes(r.id)?'Remove':'Pin',()=>toggle(r.id)));tr.append(name,cell,node('td',confidence(r),'confidence-'+confidence(r)),pin);out.append(tr)}
  }
  function renderRecord(){
    const r=record,out=el('record');out.replaceChildren();if(!r)return;
    const title=node('div',undefined,'spacebar');title.append(node('h3',r.name),btn(state.selection.includes(r.id)?'Remove from selection':'Pin mapping',()=>toggle(r.id),'ws-primary'));out.append(title,node('p',r.type+' · '+r.assessment+' · '+confidence(r)+' confidence · '+r.legacy_coordinate));
    const axes=node('div',undefined,'ws-summary-grid');for(const k of C.axis_order){const p=node('p');p.append(node('span',k+' · '+axisNames[k]+' — ','ws-stat'),node('strong',label(k,r.axes[k])));axes.append(p)}out.append(axes,node('p',r.description),node('p','Tags: '+(r.tags.join(', ')||'none')),node('h3','Relational interpretation'));
    const relation=node('div',undefined,'creative-graph');for(const [k,v] of Object.entries(r.relation)){const card=node('div');card.append(node('small',k.replaceAll('_',' ')),node('strong',v));relation.append(card)}out.append(relation,node('h3','Evidence'));
    if(r.evidence_basis)out.append(node('p',r.evidence_basis,'ws-stat'));const m=legacy(r);if(m?.rationale)out.append(node('p',m.rationale));if(!m?.sources?.length)out.append(node('p','No source links attached to this mapping.','ws-stat'));for(const s of m?.sources||[]){const a=node('a',s.title+(s.quality?' ['+s.quality+']':''));a.href=s.url;a.target='_blank';a.rel='noopener noreferrer';out.append(a,node('br'))}
    out.append(btn('Locate in cloud',()=>{navigate('explore');document.dispatchEvent(new CustomEvent('atlas:focus',{detail:r.id}))}))
  }
  function addDraft(payload={}){
    if(state.drafts.length>=100){el('status').textContent='Draft limit reached; export a backup before removing old drafts.';return}
    const d={id:'draft-'+Date.now()+'-'+Math.random().toString(36).slice(2,7),title:payload.title||'Untitled concept',notes:'',parents:[...state.selection],axes:payload.selected_axes||{},prompt:payload.prompt||'',tags:payload.tags||[]};state.drafts.unshift(d);currentDraft=d.id;save();navigate('create');renderDrafts();
  }
  function renderDrafts(){
    el('draft-count').textContent='('+state.drafts.length+')';const links=el('draft-links'),out=el('drafts');links.replaceChildren();out.replaceChildren();
    for(const d of state.drafts){const link=btn(d.title||'Untitled concept',()=>{currentDraft=d.id;navigate('create')},'ws-quiet');links.append(link);const card=node('div',undefined,'ws-card'),bar=node('div',undefined,'spacebar');const heading=btn(d.title||'Untitled concept',()=>{currentDraft=currentDraft===d.id?null:d.id;renderDrafts()});heading.setAttribute('aria-expanded',String(d.id===currentDraft));bar.append(heading,btn('Remove draft',()=>{if(confirm('Remove this local concept draft?')){state.drafts=state.drafts.filter(x=>x.id!==d.id);save();renderDrafts()}}));card.append(bar,node('p',d.parents.length+' parent mappings · speculative concept','ws-stat'));
      if(d.id===currentDraft){const title=node('input');title.value=d.title;title.setAttribute('aria-label','Concept title');title.maxLength=200;title.oninput=()=>{d.title=title.value;heading.textContent=link.textContent=d.title||'Untitled concept';save()};const notes=node('textarea');notes.className='ws-draft';notes.style.width='100%';notes.rows=5;notes.maxLength=20000;notes.value=d.notes;notes.placeholder='Describe the hostile reality, its trigger and consequences…';notes.setAttribute('aria-label','Concept notes');notes.oninput=()=>{d.notes=notes.value;save()};card.append(title,notes);if(d.prompt)card.append(node('p',d.prompt,'ws-draft'));if(Object.keys(d.axes).length)card.append(node('p',Object.entries(d.axes).map(([k,v])=>k+':'+v).join(' · '),'ws-stat'));if(d.tags.length)card.append(node('p','Tags: '+d.tags.join(', '),'ws-stat'));card.append(node('h3','Parent mappings'));for(const id of d.parents)card.append(btn(model.byId.get(id).name,()=>openRecord(id)));card.append(btn('Use parents as selection',()=>setSelection(d.parents)))}
      out.append(card)
    }if(!state.drafts.length)out.append(node('p','No drafts yet. Create one from your pinned examples or save a generated coordinate.','ws-stat'));
  }
  el('compare').onclick=()=>navigate('research','compare');el('clear').onclick=()=>setSelection([]);
  el('collections').onchange=()=>{el('load').disabled=el('delete').disabled=el('collections').value===''};
  el('save').onclick=()=>{const name=el('collection-name').value.trim();if(!name){el('status').textContent='Enter a collection name.';el('collection-name').focus();return}const prior=state.collections.find(x=>x.name===name);if(prior){if(!confirm('Replace collection "'+name+'"?'))return;prior.ids=[...state.selection]}else {if(state.collections.length>=100){el('status').textContent='Collection limit reached.';return}state.collections.push({name,ids:[...state.selection]})};el('collection-name').value='';save();renderSelection();el('collections').value=String(state.collections.findIndex(x=>x.name===name));el('collections').onchange()};
  el('load').onclick=()=>{if(el('collections').value==='')return;const c=state.collections[Number(el('collections').value)];if(c)setSelection(c.ids)};
  el('delete').onclick=()=>{const i=Number(el('collections').value);if(state.collections[i]&&confirm('Remove this saved collection?')){state.collections.splice(i,1);el('collections').value='';save();renderSelection()}};
  el('notes').value=state.notes;el('notes').oninput=()=>{state.notes=el('notes').value;save()};
  el('new-draft').onclick=()=>addDraft();
  el('export').onclick=()=>{const url=URL.createObjectURL(new Blob([JSON.stringify(state,null,2)],{type:'application/json'}));const a=node('a');a.href=url;a.download='ontological-horror-workspace.json';a.click();URL.revokeObjectURL(url)};
  function closeImport(){pendingImport=null;el('import-preview').hidden=true;el('import-file').value=''}
  el('import').onclick=()=>el('import-file').click();
  el('import-file').onchange=async()=>{const f=el('import-file').files[0];if(!f)return;try{
      if(f.size>2e6)throw Error('Workspace file too large');
      pendingImport=model.importPreview(JSON.parse(await f.text()));
      const {imported,missing}=pendingImport;el('import-summary').textContent=imported.selection.length+' pinned mappings · '+imported.collections.length+' collections · '+imported.drafts.length+' drafts.'+(missing.length?' '+missing.length+' unavailable mapping IDs will be omitted.':' All mapping IDs recognized.');
      el('import-preview').hidden=false;el('import-cancel').focus();
    }catch(e){closeImport();el('status').textContent='Import failed: '+e.message}finally{el('import-file').value=''}};
  el('import-cancel').onclick=()=>{closeImport();el('status').textContent='Import cancelled; workspace unchanged.'};
  el('import-replace').onclick=()=>{if(!pendingImport)return;if(!confirm('Replace the local workspace? Export a backup first if needed.'))return;state=pendingImport.imported;currentDraft=null;closeImport();el('notes').value=state.notes;change();renderDrafts();el('status').textContent='Workspace imported. '+el('status').textContent};
  el('jump').onclick=()=>{el('panel').scrollIntoView({block:'start'});el('panel').focus({preventScroll:true})};
  el('back-top').onclick=()=>{window.scrollTo(0,0);document.querySelector('[data-mode][aria-current=page]')?.focus({preventScroll:true})};
  for(const id of ['search','confidence','status-filter'])el(id).addEventListener(id==='search'?'input':'change',()=>{catalogPage=0;renderCatalog()});
  el('prev').onclick=()=>{catalogPage--;renderCatalog()};el('next').onclick=()=>{catalogPage++;renderCatalog()};
  document.addEventListener('atlas:open-record',e=>openRecord(e.detail));document.addEventListener('atlas:save-concept',e=>addDraft(e.detail));
  window.AtlasWorkspace={selected:()=>[...state.selection],toggle,setSelection,openRecord,navigate};
  renderSelection();renderCatalog();renderComparison();renderDrafts();route();
})();

// v0.3.0 creative and relational overlay. Loaded inline by build.py.
(() => {
  'use strict';
  const C=data.creative, el=id=>document.getElementById('c-'+id);
  const old={W:'substrate',H:'mechanism',P:'purpose'};
  const axes=Object.fromEntries(C.axis_order.map(k=>[k,old[k]?data.dimensions[old[k]].map(v=>({...v,creative:!(k==='P'&&v.id==='unknown')})):C.dimensions[k]]));
  const names={K:'Kind',W:'Substrate',V:'Violation',H:'Operation',P:'Purpose',E:'Epistemic access',I:'Intentionality',L:'Reality level'};
  const tags=C.tag_registry.values, labels=(k,id)=>axes[k].find(v=>v.id===id)?.label||'Unclassified';
  const format=(obj,ks,semantic=false)=>ks.map(k=>obj[k]?(semantic?k+':'+obj[k]:axes[k].find(v=>v.id===obj[k])?.code):k+'?').join('.');
  const projections={WHP:['W','H','P'],KVH:['K','V','H'],KWVHP:['K','W','V','H','P'],KWVHPE:['K','W','V','H','P','E'],full:C.axis_order};
  let active=projections.KWVHPE, filters={}, page=0, selected=null, lastPrompt='', currentTags=[];
  const SIZE=20;
  const node=(tag,text,klass)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(klass)n.className=klass;return n};
  const button=(text,action)=>{const b=node('button',text);b.type='button';b.addEventListener('click',action);return b};
  const choice=(sel,name,value)=>sel.append(new Option(name,value));
  const number=n=>n.toLocaleString();
  function usable(k){return axes[k].filter(v=>v.creative!==false)}
  function domains(){return active.map(k=>filters[k]?[axes[k].find(v=>v.id===filters[k])]:usable(k))}
  function total(ds){return ds.reduce((n,vals)=>n*vals.length,1)}
  function at(i,ds){const a={};for(let k=ds.length-1;k>=0;k--){a[active[k]]=ds[k][i%ds[k].length].id;i=Math.floor(i/ds[k].length)}return a}
  function indexOf(a,ds){let i=0;for(let j=0;j<active.length;j++){let v=ds[j].findIndex(x=>x.id===a[active[j]]);if(v<0)return -1;i=i*ds[j].length+v}return i}
  function recordMatches(r){return (!el('tag').value||r.tags.includes(el('tag').value))&&(!el('type').value||r.type===el('type').value)&&(!el('search').value||[r.name,r.example_id,r.description,r.relation.source,r.relation.affected_subject,...r.tags].join(' ').toLowerCase().includes(el('search').value.toLowerCase()))}
  function calc(){
    const ds=domains(), count=total(ds), mapped=new Map(), global=new Set(), partial=[];
    for(const r of C.records){
      if(active.some(k=>filters[k]&&r.axes[k]!==filters[k]))continue;
      const i=indexOf(r.axes,ds);
      if(i>=0)global.add(i);
      if(!recordMatches(r))continue;
      if(i<0){partial.push(r);continue}
      if(!mapped.has(i))mapped.set(i,[]);
      mapped.get(i).push(r);
    }
    const ids=[...mapped.keys()].sort((a,b)=>a-b);
    return {ds,count,mapped,ids,occupied:[...global].sort((a,b)=>a-b),partial}
  }
  function missingIndex(rank,mapped){let n=rank;for(const m of mapped){if(m<=n)n++;else break}return n}
  function activeCount(state){return el('coverage').value==='mapped'?state.ids.length:el('coverage').value==='empty'?state.count-state.occupied.length:state.count}
  function getIndex(rank,s){return el('coverage').value==='mapped'?s.ids[rank]:el('coverage').value==='empty'?missingIndex(rank,s.occupied):rank}
  function fillFilters(){
    el('filters').replaceChildren(); active.forEach(k=>{
      const wrap=node('div'), label=node('label',k+' — '+names[k]), sel=node('select');sel.id='c-axis-'+k;label.htmlFor=sel.id;choice(sel,'Any (creative values)','');
      axes[k].forEach(v=>choice(sel,v.label+(v.creative===false?' (unresolved)':''),v.id));
      sel.value=filters[k]||'';sel.addEventListener('change',()=>{if(sel.value)filters[k]=sel.value;else delete filters[k];page=0;el('query').value=format(filters,active.filter(k=>filters[k]),true);render()});
      wrap.append(label,sel);el('filters').append(wrap)
    })
  }
  function parseQuery(q){
    const out={};let wantedTag='';
    for(const part of q.trim().split(/[.\s]+/).filter(Boolean)){
      const k=part[0].toUpperCase(), raw=part.slice(1).replace(/^:/,'').toLowerCase();
      if(k==='D'){const t=tags.find(v=>v.id===raw||v.code.toLowerCase()===part.toLowerCase());if(!t)throw Error('Unknown tag: '+part);if(wantedTag&&wantedTag!==t.id)throw Error('Select one tag at a time');wantedTag=t.id;continue}
      if(!active.includes(k))throw Error('Axis '+k+' is not in this projection');
      if(raw==='*')continue;
      const v=axes[k].find(v=>v.id===raw||v.code.toLowerCase()===part.toLowerCase());
      if(!v||out[k])throw Error('Invalid or duplicate axis: '+part);
      out[k]=v.id
    }
    return {out,wantedTag}
  }
  function setQuery(){
    try{const q=parseQuery(el('query').value);filters=q.out;el('tag').value=q.wantedTag;el('error').textContent='';page=0;fillFilters();render()}
    catch(e){el('error').textContent=e.message}
  }
  function render(){
    const s=calc(), n=activeCount(s), max=Math.max(0,Math.ceil(n/SIZE)-1);page=Math.min(page,max);
    const filtered=!!(el('tag').value||el('type').value||el('search').value);
    el('stats').textContent=number(s.count)+' theoretical combinations · '+number(s.occupied.length)+' occupied cells'+(filtered?' · '+number(s.ids.length)+' filter-matching':'')+' · '+number(s.partial.length)+' partial / unresolved mappings';
    el('partial').textContent=s.partial.length?'Unresolved records are excluded from exact occupancy, not treated as negative evidence. Use the records view to inspect them.':'';
    el('position').textContent=n?number(page*SIZE+1)+'–'+number(Math.min(n,(page+1)*SIZE))+' of '+number(n):'No cells for these filters';
    el('prev').disabled=page===0;el('next').disabled=page>=max;
    el('rows').replaceChildren();
    for(let j=page*SIZE;j<Math.min(n,(page+1)*SIZE);j++){
      const i=getIndex(j,s), a=at(i,s.ds), rec=s.mapped.get(i)||[], row=node('tr');
      const addr=node('td');addr.append(button(format(a,active),()=>inspect(a)));row.append(addr,node('td',active.map(k=>labels(k,a[k])).join(' / ')),node('td',rec.length?rec.length+' mapped':s.occupied.includes(i)?'Mapped (filtered out)':'Unmapped in this projection'),node('td',[...new Set(rec.map(r=>r.name))].join('; ')||'—'));el('rows').append(row)
    }
    const rs=C.records.filter(r=>recordMatches(r)&&active.every(k=>!filters[k]||r.axes[k]===filters[k]));
    el('record-count').textContent=rs.length+' matching mapping records';
    el('records').replaceChildren();for(const r of rs){const tr=node('tr');let td=node('td');td.append(button(r.name,()=>showRecord(r)));tr.append(td,node('td',format(r.axes,active)),node('td',r.type+' · '+r.assessment),node('td',r.tags.join(', ')||'—'));el('records').append(tr)}
  }
  const action={confines:'restricts movement or escape',enforces:'imposes a rule',adapts:'changes in response to its subjects',directs:'steers their decisions',transforms:'alters their form or state',transmits:'passes an effect between subjects',obscures:'hides or distorts access to information',erases:'removes a state or trace',assimilates:'incorporates subjects into another whole',bargains:'offers a conditional exchange',substitutes:'replaces a subject with a distinct counterpart'};
  const awareness={observable:'Subjects can perceive the effects directly.',concealed:'Subjects must discover what is hidden.',misleading:'Available evidence leads subjects toward false conclusions.',antimemetic:'Subjects cannot retain reliable knowledge of the phenomenon.',incomprehensible:'Subjects cannot fully understand the phenomenon.',performative:'Knowledge or observation itself changes the outcome.',recursive:'Learning changes the conditions under which learning is possible.'};
  const functions={'rule-execution':'rules execute regardless of motive',propagation:'the effect spreads','defense-feeding':'the source protects or sustains itself','power-order':'control or order is maintained',preservation:'something is preserved at a cost','entertainment-test':'subjects are tested or observed',exchange:'an exchange or sacrifice is demanded','no-intended-purpose':'the effect is unintended',unknown:'its function remains unresolved'};
  function promptFor(a){
    let source=a.K?labels('K',a.K).toLowerCase():'phenomenon', domain=a.W?' within '+labels('W',a.W).toLowerCase():'', op=action[a.H]||'acts in an unresolved way', v=a.V?labels('V',a.V).toLowerCase():'a foundational condition';
    return 'Imagine a '+source+domain+' that '+op+', destabilizing '+v+'. '+(a.P?'Its apparent function: '+functions[a.P]+'. ':'')+(a.E?awareness[a.E]+' ':'')+(a.I?'Intentionality: '+labels('I',a.I).toLowerCase()+'. ':'')+(a.L?'Reality relationship: '+labels('L',a.L).toLowerCase()+'. ':'')+'What can the affected subject still rely on? What condition activates the effect, and what is the cost of resisting it?'+(currentTags.length?' Explore these themes: '+currentTags.join(', ')+'.':'')
  }
  function cautions(a){
    const warnings=[];
    if(a.K==='absence'&&['bargains','directs','adapts'].includes(a.H))warnings.push('Absence cannot literally act without a mediating rule or agent; define that relation.');
    if(a.I==='accidental'&&a.P&&a.P!=='no-intended-purpose'&&a.P!=='unknown')warnings.push('Distinguish the system’s intended function from the accidental harmful outcome.');
    if(a.I==='intentional'&&a.P==='no-intended-purpose')warnings.push('Specify which act is deliberate and which effect is unintended.');
    if(a.E==='antimemetic'&&a.H!=='erases'&&a.H!=='obscures')warnings.push('Explain the separate memory-retention mechanism; antimemetics need not be the primary operation.');
    if(a.K==='unknown'||a.P==='unknown')warnings.push('Unresolved categories are not substantive generative values.');
    return warnings
  }
  function inspect(a){
    selected={...a};el('export').disabled=false;lastPrompt=promptFor(a);el('detail').replaceChildren(node('h3',format(a,active,true)),node('p',format(a,active)));
    const fullMatches=C.records.filter(r=>active.every(k=>r.axes[k]===a[k]));
    el('detail').append(node('p',fullMatches.length?fullMatches.length+' existing interpretive mappings (all evidence statuses).':'No exact mapping in the current atlas; this is a speculative candidate, not an established novel work.'));
    const graph=node('div',undefined,'creative-graph');
    for(const [role,value] of [['Source',a.K?labels('K',a.K):'?'],['Medium',a.W?labels('W',a.W):'?'],['Operation',a.H?labels('H',a.H):'?'],['Affected principle',a.V?labels('V',a.V):'?'],['Access',a.E?labels('E',a.E):'?']]){let box=node('div');box.append(node('small',role),node('strong',value));graph.append(box)}
    el('detail').append(graph,node('h4','Speculative writing prompt'),node('p',lastPrompt,'creative-prompt'));
    for(const w of cautions(a))el('detail').append(node('p','Coherence check: '+w,'creative-warning'));
    if(!cautions(a).length)el('detail').append(node('p','No heuristic warning; coherence still requires creative review.','note'));
    el('detail').append(button('Save as workspace draft',()=>document.dispatchEvent(new CustomEvent('atlas:save-concept',{detail:{selected_axes:{...a},tags:[...currentTags],prompt:lastPrompt}}))));
    const matches=fullMatches.length?fullMatches:C.records.map(r=>({r,d:active.reduce((n,k)=>n+(r.axes[k]===a[k]?0:1),0)})).sort((x,y)=>x.d-y.d).slice(0,5).map(x=>x.r);
    el('detail').append(node('h4',fullMatches.length?'Exact examples':'Closest mapped examples (Hamming distance)'));
    for(const r of matches.slice(0,12))el('detail').append(button(r.name+' · Δ'+active.reduce((n,k)=>n+(r.axes[k]===a[k]?0:1),0),()=>showRecord(r)));
    el('detail').scrollIntoView({block:'nearest',behavior:'smooth'})
  }
  function showRecord(r){
    const legacy=data.examples.find(e=>e.id===r.example_id)?.mappings[r.legacy_index];
    const d=el('record-detail');d.replaceChildren(node('h3',r.name),node('p',format(r.axes,C.axis_order,true)),node('p',r.type+' · '+r.assessment+' · confidence: '+(legacy?.confidence||'unrated')+(legacy?.confidence==='low'?' (provisional)':'')+' · interpretive classification'));
    const graph=node('div',undefined,'creative-graph');
    for(const [role,value] of [['Source',r.relation.source],['Operation',r.relation.operation],['Subject',r.relation.affected_subject],['Violation',r.relation.threatened_principle],['Consequence',r.relation.consequence]]){const box=node('div');box.append(node('small',role),node('strong',value));graph.append(box)}
    d.append(graph,node('p','Legacy: '+r.legacy_coordinate+' · Tags: '+(r.tags.join(', ')||'none')),node('p',r.description||''));
    if(r.evidence_basis)d.append(node('p',r.evidence_basis));
    for(const s of legacy?.sources||[]){const a=node('a',s.title+(s.quality?' ['+s.quality+']':''));a.href=s.url;a.target='_blank';a.rel='noopener noreferrer';d.append(a,node('br'))}
    d.append(button('Pin mapping',()=>window.AtlasWorkspace?.toggle(r.id)));
    d.append(button('Use mapped axes in explorer',()=>{filters=Object.fromEntries(active.filter(k=>r.axes[k]).map(k=>[k,r.axes[k]]));fillFilters();el('query').value=format(filters,active.filter(k=>filters[k]),true);page=0;render();if(active.every(k=>r.axes[k]))inspect(r.axes)}));d.scrollIntoView({block:'nearest',behavior:'smooth'})
  }
  function sample(empty){const s=calc(), n=empty?s.count-s.occupied.length:s.count;if(!n){el('error').textContent='No combinations available';return}const rank=Math.floor(Math.random()*n);inspect(at(empty?missingIndex(rank,s.occupied):rank,s.ds))}
  function download(){if(!selected)return;const payload={version:'0.3.0',selected_axes:selected,tags:currentTags,prompt:lastPrompt,warnings:cautions(selected),status:'speculative'};const url=URL.createObjectURL(new Blob([JSON.stringify(payload,null,2)],{type:'application/json'}));const a=node('a');a.href=url;a.download='horror-concept.json';a.click();URL.revokeObjectURL(url)}
  Object.entries(projections).forEach(([id,ks])=>choice(el('projection'),ks.join(' × '),id));el('projection').value='KWVHPE';
  for(const t of tags)choice(el('tag'),t.family+' / '+t.label,t.id);
  for(const t of tags){const label=node('label',undefined,'creative-chip');const ch=node('input');ch.type='checkbox';ch.value=t.id;ch.addEventListener('change',()=>{currentTags=[...el('theme-tags').querySelectorAll('input:checked')].map(e=>e.value);if(selected)inspect(selected)});label.append(ch,document.createTextNode(t.label));el('theme-tags').append(label)}
  el('projection').addEventListener('change',()=>{active=projections[el('projection').value];filters={};page=0;selected=null;el('query').value='';el('detail').textContent='Select or sample a coordinate.';el('export').disabled=true;fillFilters();render()});
  el('query-go').addEventListener('click',setQuery);el('query').addEventListener('keydown',e=>{if(e.key==='Enter')setQuery()});
  for(const id of ['tag','type','coverage','search'])el(id).addEventListener(id==='search'?'input':'change',()=>{page=0;render()});
  el('prev').addEventListener('click',()=>{page--;render()});el('next').addEventListener('click',()=>{page++;render()});
  el('clear').addEventListener('click',()=>{filters={};page=0;el('query').value='';el('tag').value='';el('type').value='';el('search').value='';el('coverage').value='all';el('error').textContent='';fillFilters();render()});
  el('sample').addEventListener('click',()=>sample(false));el('sample-empty').addEventListener('click',()=>sample(true));el('export').addEventListener('click',download);
  document.addEventListener('atlas:record',e=>{const r=C.records.find(r=>r.id===e.detail);if(r)showRecord(r)});
  el('export').disabled=true;fillFilters();render();
})();

const $=s=>document.querySelector(s),D=$('dialog'),Q=$('#quick'),L=$('section'),key='little-by-little-v1',day=86400000,now=Date.now(),esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const paths={Spaces:'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',Focus:'M12 2l3 6.6 7.2.9-5.3 5 .13.8 1.17 6.4L12 18l-6.2 3.7 1.3-7.2-5.3-5L9 8.6Z',Inbox:'M2 13l4-9h12l4 9v7H2z M2 13h6l2 3h4l2-3h6',All:'M8 6h13M8 12h13M8 18h13M3 6h.2M3 12h.2M3 18h.2',Someday:'M20 8a9 9 0 1 0 1 7M13 2q0 9 9 9Q13 11 13 2',Forgotten:'M3 10a9 9 0 1 1 2 8M3 4v6h6M12 7v6l4 2',Completed:'M21 10a9 9 0 1 1-5-6M8 11l4 4 10-11',Search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M15 15l6 6',Settings:'M3 7h5m4 0h9M3 17h10m4 0h4M12 7a2 2 0 1 1-4 0 2 2 0 1 1 4 0M17 17a2 2 0 1 1-4 0 2 2 0 1 1 4 0',plus:'M5 12h14M12 5v14',down:'M6 9l6 6 6-6',right:'M9 6l6 6-6 6',more:'M4 12h.1M12 12h.1M20 12h.1',drag:'M9 6h.1M15 6h.1M9 12h.1M15 12h.1M9 18h.1M15 18h.1',note:'M5 3h14v12l-6 6H5zM13 21v-6h6M9 8h6M9 12h3',check:'M5 12l5 5 9-10'}
const icon=(k,f=false)=>'<svg viewBox="0 0 24 24" aria-hidden="true" fill="'+(f?'currentColor':'none')+'" stroke="currentColor" stroke-width="'+(['more','drag'].includes(k)?3.3:1.7)+'" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[k]+'"/></svg>'
const colors=['#d78362','#699985','#8f88bc','#c29a46','#6997bd'],uid=()=>crypto.randomUUID()
let state=JSON.parse(localStorage.getItem(key)||'null')||{spaces:{w:'Work',l:'Life',r:'Research'},items:[],focus:[],days:30},view='Focus',query='',destination='Inbox',backup,timer
const all=()=>state.items,get=id=>all().find(t=>t.id===id),kids=t=>all().filter(a=>a.p===t.id),root=t=>get(t.p)||t,space=t=>root(t).s,name=s=>state.spaces[s]||({Trash:"Recently Deleted",Archive:"Archived Spaces",All:'All tasks'}[s]||s),pinned=t=>state.focus.includes(t.id)
function add(title,s,p='',sample=false){let t={title,s,p,id:uid(),note:'',updated:Date.now(),sample};all().push(t);if(p)sync(get(p));return t}
function sync(t){let k=kids(t);t.done=k.length&&k.every(a=>a.done)?Math.max(...k.map(a=>a.done)):0;t.updated=Date.now()}
function save(){
 if(state.trash)state.trash=recent()
 const previous=localStorage.getItem(key),text=JSON.stringify(state)
 if(previous===text)return
 snapshot(previous)
 try{localStorage.setItem(key,text)}catch{
  state=JSON.parse(previous||backup);render();alert('Storage full. This change was not saved. Export your list and free up space.');throw Error('Storage full')
 }
 cloud.schedule()
}
function change(fn,msg){
 backup=JSON.stringify(state);fn();save();D.close();render();toast(msg)
}
function undo(){if(backup){state=JSON.parse(backup);backup=null;save();D.close();$('#toast').hidden=true;render()}}
function list(v){
 if(v==='Focus')return state.focus.map(get).filter(t=>t&&!t.done&&!root(t).later&&!archived(space(t)))
 return all().filter(t=>{
  if(v==='Completed')return t.done&&(!t.p||!root(t).done)
  if(archived(space(t)))return false
  if(v==='Search')return (t.title+' '+t.note).toLowerCase().includes(query.toLowerCase())
  if(v==='Someday')return t.later&&!t.done&&(!t.p||!root(t).later)
  if(v==='Forgotten')return !t.done&&!t.later&&!root(t).later&&!kids(t).length&&Date.now()-t.updated>=state.days*day
  return !t.done&&!t.later&&!t.p&&(v==='All'||t.s===v)
 })
}
function go(v){inlineId='';filterSpace='';view=v;destination=state.spaces[v]?v:'Inbox';document.body.classList.remove('open');D.close();render();window.scrollTo(0,0);animateIn(L)}
function tone(s){return palette[styleOf(s).color]||'#99897b'}
function dot(s){return spaceIcon(s)}
function nav(v){let n=v==='Archive'?Object.keys(state.spaces).filter(archived).length:v==='Templates'?state.templates?.length||0:v==='Trash'?recent().length:list(v).length;return `<button class="${view===v?'active':''}" onclick="go('${v}')">${paths[v]?icon(v):dot(v)}<span>${esc(name(v))}</span><small>${n||(state.spaces[v]?0:'')}</small></button>`}
function closedSpaces(){return available().filter(id=>state.closed?.[id]===true)}
function spaceLinks(){
 const closed=closedSpaces()
 return available().filter(id=>!closed.includes(id)).map(id=>
 `<div class=spaceLink>${nav(id)}</div>`).join('')+
 (closed.length?`<button class=closedLink onclick="reopenBox()">Closed spaces <small>${closed.length}</small></button>`:'')
}
function hideSpace(id){
 if(!state.spaces[id]||!confirm('Hide “'+name(id)+'” from Spaces?\n\nIts tasks will stay in this space. Reopen it from Spaces → Closed spaces.'))return
 if(view===id){view='All';destination='Inbox'}
 change(()=>{(state.closed??={})[id]=true},'Space hidden')
}
function reopenBox(){
 popup('<h2>Closed spaces</h2><p>Closing a space hides its shortcut. Its tasks stay in your lists.</p>'+closedSpaces().map(id=>`<button class=restoreSpace onclick="reopenSpace('${id}')">${dot(id)}${esc(name(id))}<small>Reopen</small></button>`).join('')+'<div class=end><button onclick="D.close()">Done</button></div>')
}
function reopenSpace(id){change(()=>delete state.closed[id]);go(id)}
function folded(t){return view==='All'?(t.allFold??true):!!t.fold}
function setFold(t,value){if(view==='All')t.allFold=value;else t.fold=value}
function renderFoldControl(arr){
 const btn=$('#foldAll'),parents=arr.filter(t=>kids(t).length)
 btn.hidden=view!=='All'||!parents.length
 if(btn.hidden)return
 const collapse=parents.some(t=>!folded(t))
 btn.innerHTML=icon(collapse?'down':'right')+(collapse?'Collapse all subtasks':'Expand all subtasks')
 btn.onclick=()=>{parents.forEach(t=>setFold(t,collapse));save();render()}
}
function render(){
 if(!['Focus','All','Spaces','Inbox','Trash','Templates','Archive','Someday','Completed','Forgotten','Search'].includes(view)&&(!state.spaces[view]||archived(view)))view='All'
 if(destination!=='Inbox'&&(!state.spaces[destination]||archived(destination)))destination='Inbox'
 L.classList.toggle('compactInbox',view==='Inbox')
 drawPlant()
 document.body.classList.toggle('quietPage',['Trash','Archive','Templates'].includes(view))
$('aside').innerHTML=`<header><svg viewBox="0 0 34 34" fill="#cb6041"><path d="M15 30Q-1 28 2 11Q17 13 15 30M18 23Q14 6 30 2Q33 17 18 23M18 31Q21 21 33 21Q32 32 18 31"/></svg>Little by Little</header>
<button onclick="searchBox()">${icon('Search')}Search<small>⌘ K</small></button>
<div class=desktopOnly>${['Focus','Inbox','All'].map(nav).join('')}<hr><div class=label>SPACES<button aria-label="New space" onclick="spaceBox()">${icon('plus')}</button></div>${spaceLinks()}</div>
${moreGroups()}`

let arr=list(view);$('h1').textContent=name(view);$('.count').textContent=arr.length;$('.hero').classList.toggle('long',name(view).length>10)
$('#brand').innerHTML=$('header').innerHTML
$('#find').innerHTML=icon('Search')
$('#menu').innerHTML=icon('more')
const currentTab=state.spaces[view]?'Spaces':['Focus','Inbox','All','Spaces'].includes(view)?view:'More'
$('#tabs').innerHTML=['Focus','Inbox','All','Spaces','More'].map(v=>{
 const active=v===currentTab
 return `<button ${active?'aria-current="page"':''} onclick="${v==='More'?"document.body.classList.add('open')":"go('"+v+"')"}">${v==='Focus'?$('header svg').outerHTML:icon(v==='More'?'more':v)}${v==='All'?'All Tasks':v}</button>`
}).join('')
$('.capture').classList.toggle('secondary',['Completed','Forgotten','Search'].includes(view))
$('#dest').innerHTML=(destination==='Inbox'?icon('Inbox'):dot(destination))+esc(name(destination))+icon('down')
Q.placeholder=view==='Focus'?'Add to Focus…':view==='Spaces'&&destination==='Inbox'?'Add to Inbox…':'Add a task…'
 queueMicrotask(()=>cloud.health())
renderFoldControl(arr)
if(view==='Spaces'){
 const visible=available().filter(id=>!state.closed?.[id])
 $('.count').textContent=visible.length
 L.innerHTML=`<div class="spaceList"><button class="newSpace" onclick="spaceBox()">${icon('plus')}Add space</button>${spaceLinks()}${visible.length?'':'<p class="empty">Create a space to group related tasks.</p>'}</div>`
 return
}
renderList(arr)
}
function row(t,child=false){
let id=t.id,k=kids(t),n=k.filter(x=>x.done).length,s=space(t),on=pinned(t),fn=(f)=>f+"('"+id+"')"
return `<div class=group><div data-id="${id}" class="row ${child?'child':''} ${t.done?'done':''}">
${view==='Completed'?'':`<button class=handle aria-label="Reorder" title="Drag to reorder or use arrow keys">${icon('drag')}</button>`}
<button class=check aria-label="${t.done?'Reopen':k.length?'Show remaining steps':'Complete'}" onclick="finish(this,'${id}')">${t.done?icon('check'):''}</button>
<div class=middle><button class=title onclick="${fn('edit')}">${esc(t.title)}</button>
<div class=meta>${child||view==='Inbox'?'':'<span class=tag style="--tone:'+tone(s)+'">'+dot(s)+esc(name(s))+'</span>'}${t.p&&!child?` › <button onclick="parentBox('${t.p}')">${esc(root(t).title)}</button>`:''}
${view==='Focus'&&!child?`<button class=oneLink onclick="one('${id}')">${icon('one')}One Thing</button>`:''}
${t.later&&view!=='Someday'?'<span>Someday</span>':''}
${t.note?`<button title="Notes" onclick="${fn('edit')}">${icon('note')}</button>`:''}
${k.length?`<button aria-expanded="${!folded(t)}" title="${folded(t)?'Expand':'Collapse'} subtasks" aria-label="${folded(t)?'Expand':'Collapse'} subtasks for ${esc(t.title)}" onclick="${fn('fold')}"><span class=bar><i style="width:${100*n/k.length}%"></i></span>${n}/${k.length}${icon(folded(t)?'right':'down')}</button>`:''}</div></div>
${t.done?'':`<button class="star ${on?'on':''}" aria-label="${on?'Remove from':'Add to'} Focus" onclick="${fn('pin')}">${icon('Focus',on)}</button>`}
<button class=more aria-label="Task options" onclick="${fn('actions')}">${icon('more')}</button></div>
${k.length&&!folded(t)?k.map(x=>row(x,true)).join(''):''}${!t.p&&((k.length&&!folded(t))||inlineId===id)?inlineField(t):''}</div>`}
function fold(id){
 let t=get(id),el=L.querySelector('[data-id="'+id+'"]')?.parentElement
 inlineId=''
 if(!folded(t)&&el&&!reduceMotion()){
  const h=el.firstElementChild.offsetHeight
  el.style.overflow='hidden'
  el.animate([{height:el.offsetHeight+'px'},{height:h+'px'}],{duration:155}).finished.then(()=>{if(el.isConnected){setFold(t,true);save();render()}})
 }else{setFold(t,!folded(t));save();render();L.querySelectorAll('[data-id="'+id+'"] ~ .group').forEach(animateIn)}
}
function toggle(id){
 const t=get(id);if(!t)return
 if(kids(t).length)return parentBox(id)
 const done=!!t.done,wasFocused=pinned(t)||pinned(root(t)),parent=get(t.p)
 change(()=>{t.done=done?0:Date.now();t.updated=Date.now();if(parent)sync(parent)},done?'Reopened':'Completed')
 if(!done&&wasFocused&&parent&&!parent.done&&!parent.later&&!archived(parent.s)){
  const siblings=kids(parent),i=siblings.indexOf(t)
  const next=[...siblings.slice(i+1),...siblings.slice(0,i)].find(x=>!x.done&&!x.later)
  if(next&&!pinned(next))toast('Completed',next)
 }
}
function pin(id){let t=get(id);if(!t)return;change(()=>{if(t.later||root(t).later){root(t).later=false;t.later=false}else if(pinned(t)){state.focus=state.focus.filter(x=>x!==id);return}if(!pinned(t))state.focus.push(id);t.updated=Date.now()},pinned(t)&&!root(t).later&&!t.later?'Removed from Focus':'Added to Focus');if(pinned(t))L.querySelectorAll('[data-id="'+id+'"] .star').forEach(popStar)}
function popup(html){D.classList.remove('solo');D.innerHTML=html;if(!D.open)D.showModal();D.scrollTop=0}
D.onclick=e=>{if(e.target===D){let r=D.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)D.close()}}
const opts=(s,retain=false)=>['Inbox',...available(),...(retain&&s&&archived(s)&&state.spaces[s]?[s]:[])].map(x=>`<option value="${x}" ${x===s?'selected':''}>${esc(name(x))}</option>`).join('')
$('#dest').onclick=()=>popup('<h2>Add to</h2><select onchange="destination=this.value;D.close();render();Q.focus()">'+opts(destination)+'</select><button onclick="D.close()">Done</button>')
$('.capture').onsubmit=e=>{e.preventDefault();if(Q.value.trim())capture([Q.value.trim()])}
function form(title,html,cb,label='Save'){popup('<h2>'+esc(title)+'</h2><form>'+html+'<div class=end><button type=button onclick="D.close()">Cancel</button><button class=primary>'+label+'</button></div></form>');$('dialog form').onsubmit=e=>{e.preventDefault();let val=$('dialog input').value.trim();if(val)cb(val)};$('dialog input').focus()}
function searchBox(){form('Search','<input placeholder="Search tasks and notes" required>',v=>{query=v;go('Search')},'Search')}
function sub(id){
 const t=get(id);D.close()
 if(t.done||archived(t.s)){
  if(archived(t.s))return popup('<h2>Archived space</h2><p>Restore this space to add steps.</p><button onclick="D.close()">Close</button>')
  return form('Add subtask','<p>'+esc(t.title)+'</p><input placeholder="Next step…" required>',v=>{
   change(()=>{add(v,'',id);t.fold=false},'Task reopened')
   go(t.later?'Someday':t.s);focusInline(id)
  },'Add')
 }
 if(!L.querySelector('[data-id="'+id+'"]')||['Completed','Forgotten','Search'].includes(view))go(t.later?'Someday':t.s)
 inlineId=id;setFold(t,false);render();focusInline(id)
}
function parentBox(id){let t=get(id);if(!t)return;popup('<h2>'+esc(t.title)+'</h2><p>Complete each step to finish this task.</p>'+kids(t).map(x=>row(x,true)).join('')+`<button onclick="sub('${id}')">＋ Add subtask</button><button onclick="D.close()">Close</button>`)}
function edit(id){let t=get(id),a=root(t)
form('Task details',`<label>Task<input required value="${esc(t.title)}"></label><label>Notes<textarea rows=3 placeholder="Optional">${esc(t.note)}</textarea></label>${t.p?`<button type=button onclick="parentBox('${a.id}')">↑ ${esc(a.title)}</button>`:`<label>Space<select>${opts(t.s,true)}</select></label>`}
<button type=button class=danger onclick="removeTask('${id}')">Delete</button>
${t.p?'':`<button type=button onclick="sub('${id}')">＋ Subtask</button><button type=button onclick="later('${id}')">${a.later?'Restore':'Someday'}</button>`}`,v=>change(()=>{t.title=v;t.note=$('textarea').value;if(!t.p)t.s=$('dialog select').value;t.updated=Date.now()},'Saved'))}
function later(id){let a=get(id);change(()=>{a.later=!a.later;a.updated=Date.now();kids(a).forEach(x=>x.updated=a.updated)},a.later?'Restored':'Moved to Someday')}

function dropSpace(){
 const id=view
 if(!state.spaces[id]||!confirm('Remove “'+name(id)+'” and move all its tasks to Inbox?\n\nThe space itself will be deleted.'))return
 change(()=>{
  all().forEach(x=>{if(x.s===id)x.s='Inbox'})
  delete state.spaces[id]
  if(state.closed)delete state.closed[id]
  if(state.styles)delete state.styles[id]
  view=destination='Inbox'
 },'Space removed')
 go('Inbox')
}
function settings(){document.body.classList.remove("open");popup(`<h2>Settings</h2><label>Show forgotten tasks after<select onchange="state.days=+this.value;save();render()">${[7,14,30,60,90].map(n=>'<option '+(n===state.days?'selected':'')+' value='+n+'>'+n+' days</option>').join('')}</select></label><button onclick="appearance()">Appearance</button><button onclick="snapshotsBox()">Local recovery</button><p>Tasks are saved on this device.</p><button class="primary" onclick="cloud.show()">${esc(cloud.settingsStatus())}</button><p>File backups are unencrypted.</p>${localStorage.getItem(key+'-before-restore')?'<button onclick="recoverPrevious()">Recover pre-restore list</button>':''}<button onclick="exportData()">Export backup</button><button onclick="$('#file').click()">Restore backup</button><input hidden style="display:none" id=file type=file accept=".json" onchange="restore(this)">${all().some(t=>t.sample)?'<button class=danger onclick="clearSamples()">Remove sample tasks</button>':''}<div class=end><button class=primary onclick="D.close()">Done</button></div>`)}
function clearSamples(){if(confirm('Remove all sample tasks, including changes to them? New subtasks will move to Inbox.'))change(()=>{state.items=all().filter(t=>!t.sample);for(let t of all())if(t.p&&!get(t.p)){t.p='';t.s='Inbox'}state.focus=state.focus.filter(get)},'Samples removed')}
function exportData(){let a=document.createElement('a');a.download='Little-by-Little.json';a.href=URL.createObjectURL(new Blob([JSON.stringify(state)],{type:'application/json'}));a.click()}
function validList(o){
 const valid=x=>typeof x==='string'&&/^[a-z0-9-]+$/.test(x)&&!(x in Object.prototype)
 return o&&validExtras(o,valid)&&o.spaces&&Object.keys(o.spaces).every(valid)&&Object.values(o.spaces).every(x=>typeof x==='string')&&Array.isArray(o.items)&&new Set(o.items.map(t=>t.id)).size===o.items.length&&o.items.every(t=>valid(t.id)&&typeof t.title==='string'&&typeof t.note==='string'&&(!t.s||typeof t.s==='string')&&(!t.p||valid(t.p)&&o.items.some(a=>a.id===t.p&&!a.p)))&&Array.isArray(o.focus)&&o.focus.every(valid)&&[7,14,30,60,90].includes(o.days)
}
function recoverPrevious(){
 const prev=JSON.parse(localStorage.getItem(key+'-before-restore'))
 if(validList(prev)&&confirm('Replace this list with the local copy from before the GitHub restore?')){change(()=>state=prev,'Recovered');go('Focus')}
}
async function restore(el){if(!el.files.length)return;try{let o=JSON.parse(await el.files[0].text());if(!validList(o))throw Error();if(confirm('Replace this list with the backup?')){snapshot(JSON.stringify(state),true);change(()=>state=o,'Restored');go('Focus')}}catch{alert('Unable to read this backup.')}}
function reorder(a,b){if(!a||!b||a===b)return;let focus=view==='Focus'&&!a.matches('.child'),x=get(a.dataset.id),y=get(b.dataset.id);if(!focus&&x.p!==y.p||a.matches('.child')!==b.matches('.child'))return
change(()=>{let arr=focus?state.focus:all(),i=arr.indexOf(focus?x.id:x),j=arr.indexOf(focus?y.id:y);arr.splice(j,0,arr.splice(i,1)[0])},'Reordered')}
L.onpointerdown=e=>{let h=e.target.closest('.handle');if(!h)return;let a=h.closest('.row'),b;h.setPointerCapture(e.pointerId);h.onpointermove=m=>{b?.classList.remove('drop');b=document.elementFromPoint(m.clientX,m.clientY)?.closest('.row');if(b&&a!==b)b.classList.add('drop')};h.onpointerup=()=>{h.onpointermove=null;b?.classList.remove('drop');reorder(a,b)}}
L.onkeydown=e=>{if(!e.target.closest('.handle')||!['ArrowUp','ArrowDown'].includes(e.key))return;e.preventDefault();let a=e.target.closest('.row'),rows=[...L.querySelectorAll('.row')].filter(b=>b.parentNode.parentNode===a.parentNode.parentNode);reorder(a,rows[rows.indexOf(a)+(e.key==='ArrowUp'?-1:1)]);L.querySelector('[data-id="'+a.dataset.id+'"] .handle')?.focus()}
$('#menu').onclick=()=>document.body.classList.add('open')
document.onkeydown=e=>{if(D.open)return;if(e.key==='Escape')document.body.classList.remove('open');if((e.metaKey||e.ctrlKey)&&e.key==='k'){e.preventDefault();searchBox()}if(e.target.matches('input,select,textarea'))return;if(e.key==='n'&&!e.ctrlKey&&!e.metaKey){e.preventDefault();go('Inbox');Q.focus()}if((e.metaKey||e.ctrlKey)&&e.key==='z')undo()}
window.onstorage=e=>{if(e.key==='little-appearance')applyTheme();if(e.key===key&&e.newValue){if(D.open&&!D.querySelector('.cloud'))D.close();state=JSON.parse(e.newValue);backup=null;render()}}
function liftCapture(){
 const v=window.visualViewport
 const lift=v&&document.activeElement===Q?Math.max(0,innerHeight-v.height-v.offsetTop):0
 document.documentElement.style.setProperty('--lift',lift+'px')
}
window.visualViewport?.addEventListener('resize',liftCapture)
window.visualViewport?.addEventListener('scroll',liftCapture)
Q.addEventListener('focus',liftCapture)
Q.addEventListener('blur',()=>requestAnimationFrame(liftCapture))
initFeatures();document.addEventListener("DOMContentLoaded",render);
if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js').catch(()=>console.warn('Offline mode unavailable'))

'use strict'
let inlineId='',filterSpace=''
const available=()=>Object.keys(state.spaces).filter(id=>!archived(id)),archived=id=>!!state.archived?.[id]
const reduceMotion=()=>matchMedia('(prefers-reduced-motion: reduce)').matches
const palette=['#c56946','#52846a','#9279ad','#b88634','#497eaa','#bd6e88','#60848c','#997055']
const symbols={
 briefcase:'M3 7h18v13H3z M8 7V4h8v3 M3 12q9 5 18 0 M12 13v3',
 leaf:'M4 21 17 8M7 18Q-2 6 21 3Q21 24 7 18Z',
 flask:'M9 3h6M10 3v7L4 20q8 2 16 0l-6-10V3M8 14h8',
 book:'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14',
 basket:'M3 10h18l-3 10H6z M7 10l4-7m2 0 4 7M10 14v3m4-3v3',
 wallet:'M21 9H4q-3-4 1-4l13-2v6M3 7v13h18V9M21 13h-6v4h6',
 folder:'M2 5h8l2 3h10l-2 12H3Z',
 heart:'M12 21 4 13C-3 5 8 0 12 7c4-7 15-2 8 6Z',
 home:'M2 11l10-8 10 8M5 9v12h14V9M10 21v-7h4v7'
}
function autoStyle(label,i){
 const choices=[/work|office/i,/life|personal/i,/research|lab/i,/teach|book|class/i,/shop|grocer/i,/money|financ/i,/project/i,/health/i,/home/i]
 const n=choices.findIndex(r=>r.test(label))
 return {color:n<0?i%8:n%8,symbol:Object.keys(symbols)[n<0?i%9:n]}
}
function styleOf(id){return state.styles?.[id]||autoStyle(name(id),Math.max(0,Object.keys(state.spaces).indexOf(id)))}
function spaceIcon(id){
 if(id==='Inbox')return icon('Inbox')
 const style=styleOf(id)
 return '<i class="spaceIcon" style="color:'+tone(id)+'">'+icon(style.symbol)+'</i>'
}
function moreGroups(){
 const label=x=>'<div class="label">'+x+'</div>'
 return '<hr>'+label('Lists')+['Someday','Forgotten','Completed','Trash'].map(nav).join('')+
 '<hr>'+label('Library')+['Templates','Archive'].map(nav).join('')+
 '<hr>'+label('Preferences')+'<button onclick="appearance()">'+icon('sun')+'Appearance</button><button id=health onclick="openRecovery()">'+icon('cloud')+'Backup and restore</button><button onclick="settings()">'+icon('Settings')+'Settings</button>'
}
function toast(msg,next){
 const b=$('#toast');clearTimeout(timer);b.hidden=!msg
 if(!msg)return
 b.innerHTML=msg+' <button onclick="undo()">Undo</button>'
 if(next)b.innerHTML+='<button class=nextStep onclick="pin(\''+next.id+'\')">Focus next · '+esc(next.title)+'</button>'
 timer=setTimeout(()=>b.hidden=true,next?10500:5200)
}
function animateIn(el){if(el&&!reduceMotion())el.animate([{opacity:.3,transform:'translateY(5px)'},{opacity:1,transform:'none'}],{duration:185,easing:'ease-out'})}
function popStar(el){if(!reduceMotion())el.animate([{transform:'scale(.8)'},{transform:'scale(1.28)'},{transform:'scale(1)'}],230)}
function finish(button,id){
 const t=get(id)
 if(!t||t.done||kids(t).length||reduceMotion()||button.closest('dialog'))return toggle(id)
 const r=button.closest('.row')
 if(r.classList.contains('finishing'))return
 r.classList.add('finishing');button.innerHTML=icon('check')
 r.animate([{opacity:1,height:r.offsetHeight+'px'},{opacity:0,height:'0px',minHeight:0,padding:0,overflow:'hidden'}],{delay:170,duration:160,fill:'forwards'}).finished.then(()=>{if(get(id)===t&&!t.done)toggle(id)})
}
function groupDate(ms){
 const local=new Date(),date=new Date(ms)
 const diff=Math.round((new Date(local.getFullYear(),local.getMonth(),local.getDate())-new Date(date.getFullYear(),date.getMonth(),date.getDate()))/day)
 return diff===0?'Today':diff===1?'Yesterday':diff>1&&diff<=(local.getDay()+6)%7?'Earlier this week':date.toLocaleDateString(undefined,{month:'short',day:'numeric',year:'numeric'})
}
function renderList(arr){
 const empty=s=>'<div class=empty>'+s+'</div>'
 if(view==='Trash'||view==='Templates'||view==='Archive')return libraryView(empty)
 let top=state.spaces[view]?'<div class=tools><button onclick="spaceBox(view)">Edit space</button><button onclick="archiveSpace()">Archive</button></div>':''
 if(view==='Search')top='<p>Results for “'+esc(query)+'”</p>'
 if(view==='Forgotten'){
  top='<div class=between><small>Untouched for '+state.days+'+ days</small>'+(arr.length?'<button class=primary onclick="review()">Review</button>':'')+'</div>'
  arr.sort((a,b)=>a.updated-b.updated)
 }
 if(view==='Completed'){
  if(filterSpace&&filterSpace!=='Inbox'&&!state.spaces[filterSpace])filterSpace=''
  top='<select class=filter aria-label="Filter completed tasks by space" onchange="filterSpace=this.value;render()"><option value="">All spaces</option>'+['Inbox',...Object.keys(state.spaces)].map(s=>'<option value="'+s+'" '+(filterSpace===s?'selected':'')+'>'+esc(name(s))+'</option>').join('')+'</select>'
  arr=arr.filter(t=>!filterSpace||space(t)===filterSpace).sort((a,b)=>b.done-a.done)
  $('.count').textContent=arr.length
 }
 let prev=''
 L.innerHTML=top+arr.map((t,i)=>{
  let title=view==='Focus'&&i===5?'<h3>Up next</h3>':''
  if(view==='Completed'){
   const d=groupDate(t.done);if(d!==prev)title='<h3>'+d+'</h3>';prev=d
  }
  return title+row(t)
 }).join('')+(!arr.length?empty(({Focus:'Star any task or subtask to bring it here.',Completed:'No completed tasks here yet.',Forgotten:'Nothing forgotten.',Search:'No matching tasks.',Someday:'Set a task aside using its ••• menu.'}[view]||'No tasks here yet.')):'')
}
function capture(lines,parent=''){
 const dest=destination
 if(parent&&!get(parent))return
 change(()=>{
  const created=lines.map(line=>add(line,parent?'':dest,parent))
  if(parent){inlineId=parent;setFold(get(parent),false)}
  else{
   if(view==='Focus')state.focus.unshift(...created.map(t=>t.id))
   if(view==='Someday')created.forEach(t=>t.later=true)
   Q.value=''
  }
 },parent?(lines.length===1?'Subtask added':'Subtasks added'):lines.length>1?lines.length+' tasks added':'Added to '+esc(view==='Focus'?'Focus':view==='Someday'?'Someday':name(dest)))
 if(parent){
  const a=get(parent)
  if(!L.querySelector('[data-parent="'+parent+'"]'))go(a.later?'Someday':a.s)
  focusInline(parent)
 }else Q.focus()
}
function inlineField(t){
 return `<form class=inlineEntry data-parent="${t.id}" onsubmit="event.preventDefault();if(this.elements.step.value.trim())capture([this.elements.step.value.trim()],this.dataset.parent)"><button aria-label="Save subtask" type=submit>＋</button><input name=step autocomplete=off enterkeyhint=next placeholder="Add subtask…" aria-label="Add subtask"></form>`
}
function focusInline(id){
 const input=L.querySelector('[data-parent="'+id+'"] input')
 if(input){input.focus();input.scrollIntoView({block:'center'})}
}
function pasteLines(e){
 if(e.target!==Q&&!e.target.closest('.inlineEntry'))return
 const lines=e.clipboardData.getData('text/plain').split(/\r?\n/).map(x=>x.trim().replace(/^(?:[-*•]|\d+[.)])\s+/,'').replace(/^\[[ xX]\]\s*/,'')).filter(Boolean)
 if(lines.length<2||e.target.value.trim())return
 e.preventDefault()
 const parent=e.target.closest('.inlineEntry')?.dataset.parent||''
 popup('<h2>Paste list</h2><p>'+lines.length+' '+(parent?'subtasks':'tasks')+'</p><ol class=preview>'+lines.map(x=>'<li>'+esc(x)+'</li>').join('')+'</ol><div class=end><button onclick="D.close()">Cancel</button><button id=single>Keep together</button><button class=primary id=split>Add separately</button></div>')
 $('#split').onclick=()=>capture(lines,parent)
 $('#single').onclick=()=>capture([lines.join(' · ')],parent)
}
function actions(id){
 const t=get(id);if(!t)return
 popup(`<h2>${esc(t.title)}</h2><div class=choices>
 <button onclick="one('${id}')">${icon('one')}One Thing</button>
 <button onclick="edit('${id}')">Edit task and notes</button>
 ${!t.p?'<button onclick="sub(\''+id+'\')">＋ Add subtask</button>':''}
 <button onclick="moveTask('${id}')">Move</button>
 ${!t.done?`<button onclick="later('${id}')">${t.later?'Bring back':'Someday'}</button>`:''}
 <button onclick="duplicate('${id}')">Duplicate</button>
 <button onclick="makeTemplate('${id}')">Save as template</button>
 <button class=danger onclick="removeTask('${id}')">Delete</button>
 </div><div class=end><button onclick="D.close()">Close</button></div>`)
}
function moveTask(id){
 const t=get(id)
 if(!t)return
 popup(`<h2>Move task</h2>
 <label>Destination<select id=moveSpace>${opts(space(t))}</select></label>
 <label>Move as<select id=moveParent></select></label>
 <p id=moveHint></p>
 <div class=end><button onclick="D.close()">Cancel</button><button class=primary id=move>Move</button></div>`)
 const dest=$('#moveSpace'),parent=$('#moveParent'),hint=$('#moveHint')
 function refresh(){
  const grouped=kids(t).length>0
  const targets=grouped?[]:list(dest.value).filter(x=>x.id!==id)
  parent.innerHTML='<option value="">Standalone task</option>'+(targets.length?
   '<optgroup label="Subtask of">'+targets.map(x=>'<option value="'+esc(x.id)+'">Subtask of '+esc(x.title)+'</option>').join('')+'</optgroup>':'')
  parent.disabled=!targets.length
  hint.textContent=grouped?'This task already has subtasks. They’ll move with it.':
   !targets.length?'No other active tasks here. Choose another destination to move this as a subtask.':''
  hint.hidden=!hint.textContent
 }
 dest.onchange=refresh
 refresh()
 $('#move').onclick=()=>{
  const old=get(t.p),next=get(parent.value),s=dest.value
  if(parent.value&&(!next||next===t||kids(t).length||!list(s).includes(next)))return refresh()
  change(()=>{
   t.p=next?.id||''
   t.s=s
   t.updated=Date.now()
   t.later=false
   kids(t).forEach(child=>child.s=s)
   if(old&&old!==next)sync(old)
   if(next){sync(next);next.fold=false}
  },next?'Moved as subtask':'Moved')
 }
}
function one(id){
 const t=get(id);if(!t)return
 const k=kids(t),siblings=kids(root(t)),n=siblings.filter(x=>x.done).length
 popup(`<div class=between><button onclick="D.close()">‹ Back to ${esc(name(view))}</button><button onclick="edit('${id}')">Edit</button></div><div class=oneBody><small>${esc(t.p?root(t).title:name(space(t)))}</small><h2>${esc(t.title)}</h2><p class=noteText>${esc(t.note)}</p>
 ${siblings.length?`<p>${n} of ${siblings.length} steps completed</p><progress value="${n}" max="${siblings.length}"></progress>`:''}
 ${k.map(c=>`<button class="soloStep ${c.done?'done':''}" onclick="stepOne('${id}','${c.id}')"><span class=check>${c.done?icon('check'):''}</span><span class=title>${esc(c.title)}</span></button>`).join('')}
 ${!k.length?`<button class=primary onclick="toggle('${id}')">${t.done?'Reopen':'Mark complete'}</button>`:'<button onclick="sub(\''+id+'\')">＋ Add subtask</button>'}</div>`)
 D.classList.add('solo')
}
function stepOne(id,child){toggle(child);if(!get(id).done){one(id);if($('#toast .nextStep'))D.querySelector('.oneBody').append($('#toast .nextStep').cloneNode(true))}}
function review(){
 const t=list('Forgotten').sort((a,b)=>a.updated-b.updated)[0]
 if(!t){D.close();render();return}
 popup(`<div class=between><small>Forgotten · ${list('Forgotten').length} left</small><button onclick="D.close()">Done</button></div>
 <h2>${esc(t.title)}</h2><p>${esc(name(space(t)))} · Untouched for ${Math.floor((Date.now()-t.updated)/day)} days</p><p>${esc(t.note)}</p>
 <div class=choices><button onclick="reviewAct('${t.id}','focus')">${pinned(t)?'Keep in Focus':'Add to Focus'}</button><button onclick="reviewAct('${t.id}','keep')">Keep for later</button><button onclick="reviewAct('${t.id}','later')">Move to Someday</button><button class=danger onclick="reviewAct('${t.id}','delete')">Delete</button></div>`)
}
function reviewAct(id,type){
 const t=get(id)
 if(type==='delete')removeTask(id)
 else change(()=>{t.updated=Date.now();if(type==='focus'&&!pinned(t))state.focus.push(id);if(type==='later')t.later=true},'Reviewed')
 if(list('Forgotten').length){review();D.insertAdjacentHTML('beforeend','<button onclick="undo()">Undo previous</button>')}
}
function templateData(t){return {title:t.title,note:t.note,s:space(t),steps:kids(t).map(c=>({title:c.title,note:c.note}))}}
function makeTemplate(id){
 const data=templateData(get(id))
 form('Save as template','<input required aria-label="Template name" value="'+esc(data.title)+'"><p>Notes and all steps will be copied with their checkboxes reset.</p>',v=>change(()=>{(state.templates??=[]).push({...data,title:v})},'Template saved'))
}
function instantiate(data,title,s){
 const t=add(title,s);t.note=data.note
 data.steps.forEach(x=>{add(x.title,'',t.id).note=x.note})
 return t
}
function duplicate(id){
 const t=get(id),s=space(t)
 change(()=>{
  const copy=t.p?add(t.title,'',t.p):instantiate(templateData(t),t.title,s)
  copy.note=t.note;copy.later=t.later
  if(pinned(t))state.focus.push(copy.id)
  const block=[copy,...kids(copy)]
  state.items=all().filter(x=>!block.includes(x))
  all().splice(all().indexOf(t)+1,0,...block)
 },'Duplicated')
 if(['Completed','Forgotten'].includes(view))go(root(t).later?'Someday':s)
}
function useTemplate(i){
 const data=state.templates[i]
 form('Use template','<label>Task<input required value="'+esc(data.title)+'"></label><label>Space<select>'+opts(data.s)+'</select></label><ol>'+data.steps.map(x=>'<li>'+esc(x.title)+'</li>').join('')+'</ol>',v=>{
  const s=$('dialog select').value
  change(()=>instantiate(data,v,s),'Checklist created');go(s)
 },'Create')
}
function removeTask(id){
 const t=get(id),group=[t,...kids(t)],ids=group.map(x=>x.id)
 if(group.length>1&&!confirm('Move this task and its steps to Recently Deleted for 30 days?'))return
 change(()=>{
  const record={time:Date.now(),items:group,index:all().indexOf(t),stars:state.focus.filter(x=>ids.includes(x))}
  state.trash=[record,...recent()]
  state.items=all().filter(x=>!ids.includes(x.id));state.focus=state.focus.filter(x=>!ids.includes(x))
  if(t.p)sync(root(t))
 },'Moved to Recently Deleted')
}
const recent=()=> (state.trash||[]).filter(r=>Date.now()-r.time<30*day)
function recoverItem(id){
 const r=recent().find(x=>x.items[0].id===id)
 if(!r||r.items.some(t=>get(t.id)))return
 change(()=>{
  const t=r.items[0]
  if(t.p&&!get(t.p)){t.p='';t.s='Inbox'}
  if(!t.p&&!state.spaces[t.s])t.s='Inbox'
  all().splice(r.index,0,...r.items);state.focus.push(...r.stars)
  if(t.p)sync(root(t))
  state.trash=recent().filter(x=>x!==r)
 },'Task restored')
}
function archiveSpace(){
 const s=view
 if(!state.spaces[s]||!confirm('Archive “'+name(s)+'”?\n\nIts tasks will disappear from active lists until you restore the space from Archived Spaces.'))return
 change(()=>{(state.archived??={})[s]=true;view='Spaces';destination='Inbox'},'Space archived')
}
function unarchive(s){
 change(()=>{delete state.archived[s];if(state.closed)delete state.closed[s]},'Space restored');go(s)
}
function libraryView(empty){
 const card=(title,note,buttons)=>'<div class=libraryCard><div><strong>'+esc(title)+'</strong><small>'+esc(note)+'</small></div>'+buttons+'</div>'
 let records=[],hint=''
 if(view==='Templates'){
  records=(state.templates||[]).map((t,i)=>card(t.title,t.steps.length+' steps',`<button class=primary onclick="useTemplate(${i})">Use</button><button aria-label="Remove template" onclick="change(()=>state.templates.splice(${i},1),'Template removed')">×</button>`))
  hint='Open a task’s ••• menu and choose Save as template.'
 }else if(view==='Trash'){
  records=recent().map(r=>card(r.items[0].title,'Deleted '+new Date(r.time).toLocaleDateString(),`<button onclick="recoverItem('${r.items[0].id}')">Restore</button>`))
  hint='No tasks in Recently Deleted.'
 }else{
  records=Object.keys(state.spaces).filter(archived).map(s=>card(name(s),listCount(s)+' tasks',`<button onclick="unarchive('${s}')">Restore</button>`))
  hint='Archive a space from its task list to put it aside.'
 }
 $('.count').textContent=records.length
 L.innerHTML=(view==='Trash'?'<p>Restore deleted tasks here for 30 days.</p>':'')+(records.join('')||empty(hint))
}
const listCount=s=>all().filter(t=>!t.p&&t.s===s).length
function spaceBox(id){
 const style=id?styleOf(id):{}
 form(id?'Edit space':'New space',`<label>Name<input maxlength=32 required placeholder="Space name" value="${id?esc(name(id)):''}"></label>
 <fieldset><legend>Colour</legend><div class=swatches><button type=button data-color="" aria-pressed="${!id}">Auto</button>${palette.map((c,i)=>`<button type=button aria-label="${['Clay','Sage','Violet','Ochre','Blue','Rose','Teal','Walnut'][i]}" data-color="${i}" aria-pressed="${style.color===i}"><i style="background:${c}"></i></button>`).join('')}</div></fieldset>
 <fieldset><legend>Icon</legend><div class=swatches><button type=button data-symbol="" aria-pressed="${!id}">Auto</button>${Object.keys(symbols).map(k=>`<button type=button data-symbol="${k}" aria-label="${k}" aria-pressed="${style.symbol===k}">${icon(k)}</button>`).join('')}</div></fieldset>
 ${id&&!state.closed?.[id]?'<button type=button onclick="hideSpace(view)">Hide from Spaces</button>':''}
 ${id?'<button type=button class=danger onclick="dropSpace()">Remove space</button>':''}`,v=>{
  const s=id||uid(),auto=autoStyle(v,Object.keys(state.spaces).length)
  const color=$('[data-color][aria-pressed=true]').dataset.color,symbol=$('[data-symbol][aria-pressed=true]').dataset.symbol
  change(()=>{state.spaces[s]=v;(state.styles??={})[s]={color:color===''?auto.color:+color,symbol:symbol||auto.symbol}},'Space saved');go(s)
 })
 D.querySelectorAll('.swatches button').forEach(b=>b.onclick=()=>{for(const x of b.parentElement.children)x.setAttribute('aria-pressed',x===b)})
}
function validExtras(o,valid){
 const task=t=>t&&typeof t.title==='string'&&typeof t.note==='string'
 return (!o.styles||Object.values(o.styles).every(x=>x&&Number.isInteger(x.color)&&palette[x.color]&&Object.hasOwn(symbols,x.symbol)))&&
 (!o.templates||Array.isArray(o.templates)&&o.templates.every(t=>task(t)&&Array.isArray(t.steps)&&t.steps.every(task)))&&
 (!o.trash||Array.isArray(o.trash)&&o.trash.every(r=>r&&Number.isFinite(r.time)&&Array.isArray(r.stars)&&r.stars.every(valid)&&Array.isArray(r.items)&&r.items.length&&r.items.every(t=>task(t)&&valid(t.id)&&(!t.p||valid(t.p)))))
}
function snapshot(text,force=false){
 if(!text)return
 try{
  const records=JSON.parse(localStorage.getItem(key+'-copies')||'[]')
  if(records[0]?.text===text||(!force&&Date.now()-records[0]?.time<900000))return
  records.unshift({text,time:Date.now()})
  records.length=Math.min(records.length,8)
  while(records.length&&JSON.stringify(records).length>1200000)records.pop()
  if(records.length)localStorage.setItem(key+'-copies',JSON.stringify(records))
 }catch{document.body.dataset.snapshot='failed'}
}
function snapshotsBox(){
 const records=JSON.parse(localStorage.getItem(key+'-copies')||'[]')
 popup('<h2>Local recovery</h2><p>Up to eight earlier lists on this device. Restoring replaces your current list and queues a new backup.</p>'+(document.body.dataset.snapshot?'<p>Device storage is low. Export a copy now.</p>':'')+
 records.map((r,i)=>'<button class=restoreSpace data-copy="'+i+'">'+new Date(r.time).toLocaleString()+' · '+JSON.parse(r.text).items.length+' items</button>').join('')+
 (!records.length?'<p>No earlier copies yet.</p>':'')+'<button onclick="settings()">Back</button>')
 D.querySelectorAll('[data-copy]').forEach(b=>b.onclick=()=>{
  const previous=JSON.parse(records[b.dataset.copy].text)
  if(validList(previous)&&confirm('Replace this device’s list with this local copy?')){
   snapshot(JSON.stringify(state),true);change(()=>state=previous,'Restored');go('Focus')
  }
 })
}
function openRecovery(){
 document.body.classList.remove('open')
 popup('<h2>Backup and restore</h2><p>'+esc(cloud.settingsStatus())+'</p><div class=choices><button onclick="cloud.show()">GitHub backup &amp; history</button><button onclick="snapshotsBox()">Local recovery</button><button onclick="settings()">Export or restore a file</button></div><div class=end><button onclick="D.close()">Done</button></div>')
}
function applyTheme(){
 const choice=localStorage.getItem('little-appearance')||'system'
 const dark=choice==='dark'||(choice==='system'&&matchMedia('(prefers-color-scheme: dark)').matches)
 document.documentElement.dataset.theme=dark?'dark':'light'
 $('meta[name=theme-color]').content=dark?'#24211f':'#fcf5eb'
}
function appearance(){
 document.body.classList.remove('open')
 popup('<h2>Appearance</h2><label>Colour scheme<select id=scheme><option value=system>Follow device</option><option value=light>Light</option><option value=dark>Dark</option></select></label><div class=end><button class=primary onclick="D.close()">Done</button></div>')
 $('#scheme').value=localStorage.getItem('little-appearance')||'system'
 $('#scheme').onchange=e=>{localStorage.setItem('little-appearance',e.target.value);applyTheme()}
}
let olive
function drawPlant(){
 const plant=$('.art')
 if(!olive)olive=plant.innerHTML
 const defs=olive.slice(0,olive.indexOf('</defs>')+7)
 const stem=d=>'<path d="'+d+'" fill="none" stroke="#7a8051" stroke-width="1.7" stroke-linecap="round"/>'
 const leaf=(x,y,r,s=1)=>'<use href="#leaf" transform="translate('+x+' '+y+') rotate('+r+') scale('+s+')"/>'
 const bloom=(x,y,r,c)=>'<g transform="translate('+x+' '+y+')">'+Array.from({length:8},(_,i)=>'<ellipse cy="-'+r+'" rx="'+r*.54+'" ry="'+r+'" fill="'+c+'" stroke="#ad7548" stroke-width=".5" transform="rotate('+45*i+')"/>').join('')+'<circle r="'+r*.58+'" fill="url(#berry)"/></g>'
 const branch=stem('M30 95Q70 75 85 20')+leaf(53,79,-100)+leaf(64,64,8,1.2)+leaf(75,46,-107,.82)
 const designs={
 Inbox:stem('M64 91Q59 63 75 39 M39 92Q62 85 91 92')+leaf(69,50,-132,1.38)+leaf(70,51,-19,1.6)+leaf(65,64,22,.88),
 All:branch+leaf(83,27,-32,1.1)+leaf(42,88,16,1.4)+leaf(75,45,-10,1.38)+leaf(62,66,-126,1.55)+leaf(84,25,-110,.7),
 Spaces:stem('M62 95Q67 61 66 34M62 95Q50 68 39 54M62 95Q81 69 95 61')+leaf(66,35,-80)+leaf(65,58,-142,1.45)+leaf(68,54,-26,1.5)+leaf(41,56,-135)+leaf(93,63,-13)+leaf(56,82,-153,1.4)+leaf(74,82,8,1.3),
 Someday:stem('M38 98Q87 74 84 35')+leaf(64,77,-110,1.2)+leaf(75,61,-14,1.36)+'<path d="M84 40Q62 24 89 7Q107 30 84 40" fill="#ce8061"/><path d="M85 43Q70 38 71 26L84 36L99 25Q96 41 85 43" fill="#77885e"/>',
 Forgotten:stem('M46 97L85 23M54 82Q66 52 48 37M63 65Q95 54 101 39')+leaf(57,76,-117,.95)+leaf(58,78,7,1.3)+bloom(85,23,7,'#cb9c62')+bloom(48,37,5,'#e1bc81')+bloom(101,39,5,'#d2ad76'),
 Completed:stem('M37 96Q77 75 79 36')+leaf(55,83,-117,1.1)+leaf(66,69,6,1.35)+bloom(81,32,14,'#e6a27f')
 }
 plant.innerHTML=designs[view]?defs+designs[view]:olive
}
function touchRows(){
 let press,timer,frame,ignore=0
 function clear(){
  clearTimeout(timer);cancelAnimationFrame(frame)
  if(!press)return
  const {row,target,ghost}=press
  row.style.transform=''
  row.classList.remove('lifting')
  target?.classList.remove('insertAbove','insertBelow')
  ghost?.remove()
  press=null
 }
 function cancel(){
  if(press?.held)ignore=Date.now()+400
  clear()
 }
 function lift(){
  if(!press||!press.row.isConnected)return clear()
  press.held=true
  press.row.classList.add('lifting')
 }
 function begin(e,p,touch){
  clear()
  const row=e.target.closest('.row')
  if(!row||e.target.closest('.check,.more,.star,input,.meta'))return
  const handle=!!e.target.closest('.handle')
  press={row,id:row.dataset.id,x:p.clientX,y:p.clientY,touch,handle,pointer:e.pointerId}
  if(handle)lift()
  else timer=setTimeout(lift,420)
 }
 function locate(){
  const s=press
  s.target?.classList.remove('insertAbove','insertBelow')
  s.target=null
  const el=document.elementFromPoint(s.cx,s.cy)
  if(!el||!L.contains(el))return
  let group=el.closest('.group')
  const container=s.row.parentElement.parentElement
  while(group&&group.parentElement!==container)group=group.parentElement.closest('.group')
  const b=group?.firstElementChild
  if(!b?.matches('.row')||b===s.row||!canReorder(s.row,b))return
  s.target=b
  b.classList.add(s.row.compareDocumentPosition(b)&4?'insertBelow':'insertAbove')
 }
 function scrollEdge(){
  const s=press
  if(!s?.ghost||!s.row.isConnected)return cancel()
  const bottom=Math.min(innerHeight,$('#tabs').getBoundingClientRect().top||innerHeight)
  const dy=s.cy<65?-8:s.cy>bottom-60?8:0
  if(dy){window.scrollBy(0,dy);locate()}
  frame=requestAnimationFrame(scrollEdge)
 }
 function move(e,p){
  const s=press,dx=p.clientX-s.x,dy=p.clientY-s.y
  if(!s.held){
   if(Math.abs(dy)>Math.abs(dx)&&Math.abs(dy)>8)return clear()
   if(Math.abs(dx)>8){
    clearTimeout(timer)
    s.row.style.transform='translateX('+Math.max(-72,Math.min(dx,72))+'px)'
   }
   return
  }
  if(e.cancelable)e.preventDefault()
  if(!s.ghost&&Math.hypot(dx,dy)<6)return
  if(!s.ghost){
   const rect=s.row.getBoundingClientRect()
   s.ghost=document.createElement('div')
   s.ghost.className='dragPreview'
   s.ghost.setAttribute('aria-hidden','true')
   s.ghost.textContent=s.row.querySelector('.title').textContent
   s.ghost.style.left=rect.left+'px'
   s.ghost.style.width=rect.width+'px'
   document.body.append(s.ghost)
   frame=requestAnimationFrame(scrollEdge)
  }
  s.cx=p.clientX;s.cy=p.clientY
  s.ghost.style.top=Math.max(0,s.cy-64)+'px'
  locate()
 }
 function end(e,p){
  const s=press
  if(!s.row.isConnected)return cancel()
  const dx=p.clientX-s.x
  if(s.ghost){s.cx=p.clientX;s.cy=p.clientY;locate()}
  clear()
  if(!s.held&&Math.abs(dx)<56)return
  if(e.cancelable)e.preventDefault()
  ignore=Date.now()+400
  if(s.ghost)return reorder(s.row,s.target)
  if(s.handle)return
  if(s.held||dx<0)actions(s.id)
  else if(!get(s.id).done)finish(s.row.querySelector('.check'),s.id)
 }
 // Touch events let a quick vertical pan scroll natively until a hold takes effect.
 L.addEventListener('touchstart',e=>{
  if(e.touches.length!==1)return cancel()
  begin(e,e.touches[0],true)
 },{passive:true})
 L.addEventListener('touchmove',e=>{
  if(!press?.touch)return
  if(e.touches.length!==1||!e.cancelable)return cancel()
  move(e,e.touches[0])
 },{passive:false})
 L.addEventListener('touchend',e=>{if(press?.touch)end(e,e.changedTouches[0])},{passive:false})
 L.addEventListener('touchcancel',cancel)
 L.addEventListener('pointerdown',e=>{
  if(e.pointerType!=='touch'&&e.button===0)begin(e,e,false)
 })
 document.addEventListener('pointermove',e=>{
  if(press&&!press.touch&&press.pointer===e.pointerId)move(e,e)
 })
 document.addEventListener('pointerup',e=>{
  if(press&&!press.touch&&press.pointer===e.pointerId)end(e,e)
 })
 document.addEventListener('pointercancel',()=>{if(!press?.touch)cancel()})
 window.addEventListener('blur',cancel)
 document.addEventListener('keydown',e=>{if(e.key==='Escape')cancel()})
 L.addEventListener('contextmenu',e=>{
  const row=e.target.closest('.row')
  if(!row)return
  e.preventDefault()
  if(!press&&e.pointerType!=='touch'&&Date.now()>=ignore)actions(row.dataset.id)
 })
 L.addEventListener('click',e=>{if(Date.now()<ignore){e.preventDefault();e.stopPropagation()}},true)
}
function initFeatures(){
 Object.assign(paths,symbols,{
  one:'M3 9V4h5m8 0h5v5m0 6v5h-5m-8 0H3v-5M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
  Trash:'M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7',
  Templates:'M8 8h12v13H8z M16 5V3H4v13h1M11 12h6m-6 4h4',
  Archive:'M3 4h18v5H3z M5 9v11h14V9M10 13h4',
  sun:'M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l2 2m10 10 2 2m0-14-2 2M7 17l-2 2',
  cloud:'M7 18a5 5 0 1 1 0-10 6 6 0 0 1 11 2 4 4 0 0 1 0 8M12 21V11m-4 4 4-4 4 4'
 })
 applyTheme();matchMedia('(prefers-color-scheme: dark)').addEventListener('change',applyTheme)
 document.addEventListener('paste',pasteLines);touchRows()
 document.addEventListener('visibilitychange',()=>{if(!document.hidden&&view==='Trash')render()})
 L.addEventListener('focusin',e=>{if(e.target.closest('.inlineEntry'))e.target.scrollIntoView({block:'center'})})
 L.addEventListener('keydown',e=>{if(e.key==='Escape'&&e.target.closest('.inlineEntry'))e.target.blur()})
 if(state.trash)state.trash=recent()
 $('#toast').setAttribute('role','status')
}

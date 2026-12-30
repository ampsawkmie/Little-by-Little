'use strict'
// Independent device backup. The public repository never receives task data.
const cloud=(()=>{
 const repo='ampsawkmie/Little-by-Little-Data',api='https://api.github.com/repos/'+repo,file='/contents/little-by-little.json'
 const enc=new TextEncoder(),dec=new TextDecoder(),sub=crypto.subtle
 const random=n=>crypto.getRandomValues(new Uint8Array(n))
 const b64=a=>{let s='';for(const b of new Uint8Array(a))s+=String.fromCharCode(b);return btoa(s)}
 const bytes=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0))
 const digest=async s=>b64(await sub.digest('SHA-256',enc.encode(s)))
 const fail=m=>{let e=new Error(m);e.safe=true;throw e}
 async function derive(pass,salt){
  const material=await sub.importKey('raw',enc.encode(pass),'PBKDF2',false,['deriveKey'])
  return sub.deriveKey({name:'PBKDF2',salt:bytes(salt),iterations:600000,hash:'SHA-256'},material,{name:'AES-GCM',length:256},false,['encrypt','decrypt'])
 }
 async function seal(k,text){
  const iv=random(12)
  return {iv:b64(iv),body:b64(await sub.encrypt({name:'AES-GCM',iv},k,enc.encode(text)))}
 }
 async function openBox(k,o){
  try{return dec.decode(await sub.decrypt({name:'AES-GCM',iv:bytes(o.iv)},k,bytes(o.body)))}
  catch{fail('Could not unlock this backup. Check the backup passphrase.')}
 }
 function store(value){
  return new Promise((resolve,reject)=>{
   const req=indexedDB.open('little-by-little-backups',1)
   req.onupgradeneeded=()=>req.result.createObjectStore('device')
   req.onerror=()=>reject(req.error)
   req.onsuccess=()=>{
    const db=req.result,tx=db.transaction('device',value===undefined?'readonly':'readwrite'),s=tx.objectStore('device')
    const q=value===undefined?s.get(1):value===null?s.delete(1):s.put(value,1)
    tx.oncomplete=()=>{db.close();resolve(q.result)}
    tx.onabort=()=>{db.close();reject(tx.error)}
   }
  })
 }
 let cfg,busy=false,pending=false,job,notice='',loaded=false
 const when=v=>new Date(v).toLocaleString()
 function status(msg){
  notice=msg
  const out=$('#cloudState')
  if(out)out.textContent=msg
  const last=$('#cloudDate')
  if(last)last.textContent=cfg?.last?'Last backup · '+when(cfg.last):''
  D.querySelectorAll('[data-action]').forEach(b=>b.disabled=busy)
  if(cfg&&/failed|check the private|expired|changed|denied|unavailable|stopped|too large|offline|could not be verified/i.test(msg))localStorage.setItem(problemKey,msg)
  if(!cfg||/Backed up successfully|Backup verified|^Restored\./.test(msg))localStorage.removeItem(problemKey)
  health()
 }
 const expiryKey='little-backup-expiry',problemKey='little-backup-warning'
 function health(){
  const expires=localStorage.getItem(expiryKey)
  let msg=cfg?localStorage.getItem(problemKey)||'':''
  if(cfg&&expires){
   const left=Math.ceil((new Date(expires+'T00:00:00')-Date.now())/86400000)
   if(left<=7)msg+=(msg?' ':'')+(left<=0?'Check your GitHub token expiry.':'Renew your GitHub token by '+expires+'.')
  }
  const box=$('#backupAlert')
  if(box){box.textContent=msg;box.hidden=!msg}
  for(const e of document.querySelectorAll('#menu,#health,#tabs button:last-child')){
   e.classList.toggle('warn',!!msg)
   e.title=msg||''
  }
 }
 function setExpiry(date){
  if(date)localStorage.setItem(expiryKey,date)
  else localStorage.removeItem(expiryKey)
  health()
 }
 async function historyPage(page=1){
  const token=await openBox(cfg.device,cfg.secret)
  await check(token)
  const entries=await request(token,'/commits?path=little-by-little.json&per_page=12&page='+page)
  const box=$('#history')
  if(!box)return
  box.innerHTML='<p>Select a version to review before restoring it.</p>'
  for(const entry of entries){
   if(!/^[a-f0-9]{40}$/.test(entry.sha))continue
   const button=document.createElement('button')
   button.className='restoreSpace'
   button.textContent=when(entry.commit.committer.date)
   button.onclick=()=>run(async()=>{
    const token=await openBox(cfg.device,cfg.secret)
    const version=await read(token,entry.sha)
    const historyKey=version?.salt===cfg.salt?cfg.k:cfg.historyKeys?.find(item=>item.salt===version?.salt)?.k
    if(!historyKey)fail('This device lacks the key for this earlier version.')
    const data=parse(await openBox(historyKey,version))
    if(!confirm('Restore '+data.items.length+' tasks and subtasks from '+when(version.saved)+'? The current list will be saved on this device. A new GitHub version will be queued.'))return status('Restore cancelled.')
    snapshot(JSON.stringify(state),true)
    change(()=>state=data,'Earlier list restored')
    go('Focus');schedule(1000);status('Earlier list restored. Checking backup…')
   })
   box.append(button)
  }
  if(!entries.length)box.append('No more versions.')
  for(const [label,n] of [['Newer',page-1],['Older',page+1]]){
   if(n<1||n>page&&entries.length<12)continue
   const b=document.createElement('button');b.textContent=label;b.onclick=()=>run(()=>historyPage(n));box.append(b)
  }
  status('Backup history')
 }
 async function request(token,path='',body=null,optional=false){
  const res=await fetch(api+path,{method:body?'PUT':'GET',headers:{Authorization:'Bearer '+token,Accept:'application/vnd.github+json',...(body?{'Content-Type':'application/json'}:{})},body:body?JSON.stringify(body):undefined,cache:'no-store',redirect:'error',credentials:'omit',signal:AbortSignal.timeout(25000)})
  if(optional&&res.status===404)return null
  if([401,403,404].includes(res.status))fail('Check the private repository and token permissions or expiry. Your local list is safe.')
  if([409,422].includes(res.status))fail('Backup changed or write denied. Review the remote copy before trying again.')
  if(!res.ok)fail('GitHub unavailable ('+res.status+'). Try again later.')
  return res.json()
 }
 async function check(token){
  const r=await request(token)
  if(r.private!==true||r.full_name?.toLowerCase()!==repo.toLowerCase())fail('Backup stopped. A matching private repository is required.')
 }
 async function read(token,ref){
  await check(token)
  const f=await request(token,file+(ref?'?ref='+ref:''),null,true)
  if(!f)return null
  try{
   const o=JSON.parse(dec.decode(bytes(f.content)))
   if(o.version!==1||!f.sha||bytes(o.salt).length!==16)throw Error()
   return {...o,sha:f.sha}
  }catch{fail('Backup format unavailable. No changes made.')}
 }
 function parse(text){
  const data=JSON.parse(text)
  if(!validList(data))fail('Invalid backup. Your list was left unchanged.')
  return data
 }
 async function run(fn){
  if(busy)return
  busy=true;status(navigator.onLine?'Checking GitHub…':'Offline. Changes stay on this device until you reconnect.')
  try{
   if(cfg?.rotation && fn!==connect){
    await finishRotation(await openBox(cfg.device,cfg.secret))
    status('Passphrase changed and backup verified. Reconnect other devices with the new passphrase.')
    schedule()
   }else await fn()
  }catch(e){
   status(!navigator.onLine?'Offline. Reopen online to retry.':e.safe?e.message:'Backup failed. Check your connection or device storage and try again.')
   if(cfg&&!e.safe)schedule(120000)
  }finally{busy=false;status(notice);if(pending){pending=false;schedule()}}
 }
 function schedule(ms=12000){
  if(!cfg)return
  clearTimeout(job)
  job=setTimeout(()=>{if(busy){pending=true;return}run(()=>upload(false))},ms)
 }
 // Keep the staged key through interrupted writes. Only switch after reading
 // the encrypted file back from the private repository.
 async function finishRotation(token){
  const remote=await read(token),{rotation,...prior}=cfg
  if(remote && remote.salt===rotation.salt){
   const text=await openBox(rotation.k,remote)
   parse(text)
   if(await digest(text)!==rotation.hash)fail('Backup changed during verification. Reconnect with your new passphrase to review it.')
   await remember({...prior,...rotation,sha:remote.sha,last:remote.saved,
    historyKeys:[...(prior.historyKeys||[]),{salt:prior.salt,k:prior.k}]})
   return true
  }
  if(remote && remote.salt===prior.salt){
   await openBox(prior.k,remote)
   await remember(prior)
  }
  fail('Passphrase change could not be verified. Keep both passphrases and check the latest backup.')
 }
 async function passphrase(changeKey,pass,repeat,input){
  if(!pass.trim())fail('Enter a passphrase.')
  if(changeKey && (pass.trim().length<14||pass!==repeat))fail('Enter the same new passphrase twice, with at least 14 characters.')
  const token=await openBox(cfg.device,cfg.secret)
  const remote=await read(token)
  if(!remote)fail('No backup found. Use Back up now first.')
  if(!changeKey){
   const text=await openBox(await derive(pass,remote.salt),remote)
   parse(text)
   return status(text===localStorage.getItem(key)?'Passphrase verified. The GitHub backup matches this list.':'Passphrase verified. The GitHub backup differs from this list.')
  }
  if(remote.sha!==cfg.sha||remote.salt!==cfg.salt)fail('Backup changed elsewhere. Review the latest copy before changing your passphrase.')
  const text=await openBox(cfg.k,remote)
  parse(text)
  if(text!==localStorage.getItem(key))fail('This list differs from GitHub. Use Back up now and review any differences first.')
  const salt=b64(random(16)),k=await derive(pass,salt),hash=await digest(text)
  const payload={version:1,salt,saved:Date.now(),...await seal(k,text)}
  const data=JSON.stringify(payload)
  if(data.length>980000)fail('Backup too large. Export a local copy from Settings.')
  if(await openBox(await derive(repeat,salt),payload)!==text)fail('New passphrase could not be verified.')
  if(!D.open||$('#candidate')!==input||!confirm('Have you saved the new passphrase outside this device? Change the latest backup now? Older versions keep their original passphrases.'))return status('Change cancelled.')
  await remember({...cfg,rotation:{k,salt,hash}})
  await request(token,file,{message:'Update backup encryption',content:b64(enc.encode(data)),sha:remote.sha})
  await finishRotation(token)
  status('Passphrase changed and backup verified. Reconnect other devices with the new passphrase.')
 }
 function phraseDialog(changeKey){
  const title=changeKey?'Change passphrase':'Verify passphrase'
  popup(`<div class="cloud"><h2>${title}</h2>
   <p>${changeKey?'Save your new passphrase in a password manager accessible from another device. You can change it here without the old one.':'Check whether your passphrase unlocks the latest GitHub backup. This check leaves your list and backup unchanged.'}</p>
   ${changeKey?'<p>Only the latest backup will use the new passphrase. This device keeps access to older versions until you disconnect or clear its data. Other devices need the original passphrases for those versions.</p>':''}
   <label>${changeKey?'New passphrase (14+ characters)':'Backup passphrase'}<input id="candidate" type="password" autocomplete="${changeKey?'new-password':'off'}"></label>
   ${changeKey?'<label>Repeat new passphrase<input type="password" autocomplete="new-password" id="again"></label>':''}
   <p role="status" id="cloudState"></p>
   <button class="primary" data-action="submit">${title}</button>
   <button data-action="back">Back</button></div>`)
  const input=$('#candidate'),again=$('#again')
  const clear=()=>{input.value='';if(again)again.value=''}
  D.addEventListener('close',clear,{once:true})
  $('[data-action="back"]').onclick=()=>{clear();show()}
  $('[data-action="submit"]').onclick=()=>{
   const pass=input.value,repeat=again?.value
   clear()
   return run(async()=>{
    await passphrase(changeKey,pass,repeat,input)
    if(input===$('#candidate')&&D.open && /^(Passphrase verified|Passphrase changed)/.test(notice)){
     const message=notice
     show()
     const result=document.createElement('p')
     result.setAttribute('role','status')
     result.textContent=message
     $('#cloudState').before(result)
     status('')
    }
   })
  }
 }
 async function upload(manual){
  const text=localStorage.getItem(key)
  const listData=text&&parse(text)
  if(!listData||!listData.items.length&&!listData.templates?.length&&!listData.trash?.length)return status('Waiting for tasks. An empty list never replaces a backup.')
  const hash=await digest(text)
  if(hash===cfg.hash&&!manual)return status('No pending changes on this device.')
  const token=await openBox(cfg.device,cfg.secret)
  const remote=await read(token)
  if((remote?.sha||null)!==cfg.sha) {
   if(!remote||remote.salt!==cfg.salt)fail('Backup changed. Reconnect to review it before writing.')
   const previous=await openBox(cfg.k,remote)
   if(previous===text){
    await remember({...cfg,sha:remote.sha,hash,last:remote.saved})
    return status('Backup verified.')
   }
   if(!manual||!confirm('The GitHub backup changed elsewhere. Replace its latest version with the list on this device? Cancel to keep it.'))fail('Backup changed elsewhere. Restore it or choose Back up now to review.')
  }
  if(remote&&hash===cfg.hash&&remote.sha===cfg.sha&&await openBox(cfg.k,remote)===text)return status('Backup verified.')
  const saved=Date.now(),data=JSON.stringify({version:1,salt:cfg.salt,saved,...await seal(cfg.k,text)})
  if(data.length>980000)fail('Backup too large. Export a local copy from Settings.')
  const result=await request(token,file,{message:'Back up encrypted list',content:b64(enc.encode(data)),...(remote?{sha:remote.sha}:{})})
  if(!result.content?.sha)fail('Upload could not be verified. Try again.')
  await remember({...cfg,sha:result.content.sha,hash,last:saved})
  status('Backed up successfully.')
 }
 async function remember(v){await store(v);cfg=v}
 async function restoreRemote(remote,k){
  if(!remote)fail('No GitHub backup found.')
  const text=await openBox(k,remote),data=parse(text)
  if(!confirm('Restore '+data.items.length+' tasks and subtasks from '+when(remote.saved)+'? This replaces the current list on this device.'))return false
  const hash=await digest(text)
  snapshot(JSON.stringify(state),true);if(all().length)localStorage.setItem(key+'-before-restore',JSON.stringify(state))
  localStorage.setItem(key,text);state=data;backup=null;go('Focus')
  await remember({...cfg,k,salt:remote.salt,sha:remote.sha,hash,last:remote.saved})
  status('Restored.');return true
 }
 async function connect(){
  const token=$('#pat').value.trim(),pass=$('#phrase').value,expiry=$('#expiry').value
  if(!token.startsWith('github_pat_'))fail('Use a fine-grained token limited to the private backup repository.')
  if(pass.length<14||pass!==$('#repeat').value)fail('Use a matching backup passphrase of at least 14 characters.')
  const remote=await read(token),salt=remote?.salt||b64(random(16)),k=await derive(pass,salt)
  const device=await sub.generateKey({name:'AES-GCM',length:256},false,['encrypt','decrypt'])
  const next={historyKeys:cfg?.historyKeys||[],salt,k,device,secret:await seal(device,token),sha:remote?.sha||null,last:remote?.saved||0}
  if(remote){
   const text=await openBox(k,remote);parse(text)
   if(text!==localStorage.getItem(key)){
    if(!confirm('A backup already exists. Review and restore it now? Cancel leaves both lists unchanged and stops setup.'))return status('Setup cancelled.')
    const old=cfg;cfg=next
    try{if(!await restoreRemote(remote,k)){cfg=old;return status('Setup cancelled.')}}catch(e){cfg=old;throw e}
    setExpiry(expiry);return
   }
   next.hash=await digest(text)
  }
  await remember(next);setExpiry(expiry);show();await upload(true)
 }
 function show(setup=false){
  popup(`<div class="cloud"><h2>GitHub backup</h2>
  <p id="backupAlert"></p><p id="cloudDate"></p><p role="status" id="cloudState"></p>
  ${cfg&&!setup?`<p>Changes are backed up automatically while the app is open and online. Keep your backup passphrase for recovery.</p>
  <button class=primary data-action="send">Back up now</button><button data-action="restore">Restore from GitHub</button>
  <button data-action="history">Backup history</button><div id="history"></div>
  <button data-action="verify">Verify passphrase</button><button data-action="rotate">Change passphrase</button>
  <label>Token expiry · reminder 7 days before<input type=date id="expiry" value="${esc(localStorage.getItem(expiryKey)||'')}"></label>
  <p>Enter the expiry date shown in GitHub. Reminders appear in the app.</p>
  <button data-action="replace">Renew token</button><button data-action="off" class=danger>Disconnect</button>`:
  `<p>Use a private <b>Little-by-Little-Data</b> repository under ampsawkmie. Grant a fine-grained token access only to that repository, with Contents read and write.</p>
  <p>This device remembers the token and encryption key. Save your unique backup passphrase in a password manager. Without it, you cannot recover an encrypted backup on a new phone.</p>
  <label>Fine-grained GitHub token<input id=pat type=password autocomplete=off></label>
  <label>Token expiry for reminders (optional)<input id="expiry" type=date></label>
  <label>Backup passphrase (14+ characters)<input id=phrase type=password autocomplete=new-password></label>
  <label>Repeat passphrase<input id=repeat type=password autocomplete=new-password></label>
  <button class=primary data-action="connect">Connect and back up</button>`}
  <button onclick="settings()">Back</button></div>`)
  if(cfg&&!setup)$('#expiry').onchange=e=>setExpiry(e.target.value)
  status(notice)
  D.querySelectorAll('[data-action]').forEach(b=>b.onclick=()=>{
   const op=b.dataset.action
   if(op==='verify'||op==='rotate')return phraseDialog(op==='rotate')
   if(op==='replace')return show(true)
   if(op==='connect')return run(connect)
   run(async()=>{
    if(op==='history')await historyPage()
    if(op==='send')await upload(true)
    if(op==='restore'&&!await restoreRemote(await read(await openBox(cfg.device,cfg.secret)),cfg.k))status('Restore cancelled.')
    if(op==='off'){
     if(!confirm('Stop backups and remove credentials from this device? Your GitHub backup stays intact.'))return status('Still connected.')
     clearTimeout(job);await remember(null);setExpiry('');status('Disconnected. Revoke the token in GitHub if no longer needed.');show()
    }
   })
  })
 }
 function settingsStatus(){return loaded?(cfg?'GitHub backup · '+(notice||'Connected'):'Set up GitHub backup'):'GitHub backup'}
 store().then(v=>{cfg=v;loaded=true;health();schedule(1000)}).catch(()=>status('Device storage unavailable. Use file export.'))
 addEventListener('online',()=>schedule(500))
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)schedule(500);else if(cfg&&!busy)schedule(0)})
 setInterval(health,3600000)
 return {show,schedule,settingsStatus,health}
})()

'use strict';
const CLIENT=globalThis.LOCO_DEX_CONFIG?.googleClientId || '';
const API='https://www.googleapis.com/drive/v3', UP='https://www.googleapis.com/upload/drive/v3';
let token='', expiry=0, cloudStatus='Not connected', syncing=false, timer, enabled=false;
function status(s){cloudStatus=s;let el=$('cloudStatus');if(el)el.textContent=s;headerStatus();}
async function req(url,opts={}){if(!accountVerified||!token)throw Error('Verified Google account required');let r=await fetch(url,{...opts,headers:{...opts.headers,Authorization:'Bearer '+token}});if(r.status===401){token='';throw Error('Google authorization expired; reconnect');}if(!r.ok){let detail;try{detail=(await r.json()).error?.message;}catch{}let u=new URL(url);let e=Error((opts.method||'GET')+' '+u.pathname+' ('+r.status+'): '+(detail||r.statusText));e.httpStatus=r.status;throw e;}return r;}
async function list(q){let out=[],p;do{let u=new URL(API+'/files');u.searchParams.set('q',q+' and trashed = false');u.searchParams.set('fields','nextPageToken,files(id,name,version,modifiedTime)');u.searchParams.set('pageSize','100');if(p)u.searchParams.set('pageToken',p);let j=await (await req(u)).json();out.push(...j.files);p=j.nextPageToken;}while(p);return out;}
const quote=s=>"'"+s.replace(/\\/g,'\\\\').replace(/'/g,"\\'")+"'";
async function find(name,parent){let a=await list('name = '+quote(name)+(parent?' and '+quote(parent)+' in parents':''));if(a.length>1)throw Error('Duplicate Drive item: '+name);return a[0];}
async function folder(name,parent){let f=await find(name,parent);if(f)return f.id;return (await (await req(API+'/files?fields=id',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name,mimeType:'application/vnd.google-apps.folder',...(parent?{parents:[parent]}:{})})})).json()).id;}
async function upload(name,parent,blob,id){let boundary='ld'+uid(),meta=id?{name}:{name,parents:[parent]};let body=new Blob(['--'+boundary+'\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n'+JSON.stringify(meta)+'\r\n--'+boundary+'\r\nContent-Type: '+(blob.type||'application/octet-stream')+'\r\n\r\n',blob,'\r\n--'+boundary+'--']);return (await (await req(UP+'/files'+(id?'/'+id:'')+'?uploadType=multipart&fields=id,version',{method:id?'PATCH':'POST',headers:{'Content-Type':'multipart/related; boundary='+boundary},body})).json());}
const jsonBlob=x=>new Blob([JSON.stringify(x)],{type:'application/json'});
let connecting=false, accountVerified=false, boundAccount=null;
// Atomically bind this browser collection to one Drive account. Never rebind silently.
function bindAccount(user){return new Promise((resolve,reject)=>{let t=db.transaction('state','readwrite'),o=t.objectStore('state'),r=o.get('publicDriveAccount');let result;r.onsuccess=()=>{let old=r.result;if(old&&old.id!==user.permissionId){result=null;return;}result=old||{id:user.permissionId,email:user.emailAddress||'',name:user.displayName||''};o.put(result,'publicDriveAccount');};t.oncomplete=()=>resolve(result);t.onerror=()=>reject(t.error);t.onabort=()=>reject(t.error);});}
function disconnectDrive(){if(syncing||checking||committing||connecting)return;token='';expiry=0;accountVerified=false;checked=false;clearTimeout(timer);status('Disconnected — collection remains bound to its original account');render();}
async function connectDrive(){if(!ready||connecting||syncing||checking||committing)return;if(!CLIENT){status('Cloud authorization not configured');return;}if(!globalThis.google?.accounts?.oauth2){status('Google sign-in unavailable; check internet and retry');return;}connecting=true;token='';accountVerified=false;checked=false;headerStatus();try{google.accounts.oauth2.initTokenClient({client_id:CLIENT,scope:'https://www.googleapis.com/auth/drive.file',callback:async r=>{try{if(r.error||!r.access_token)throw Error(r.error||'No access token');let response=await fetch(API+'/about?fields=user(permissionId,emailAddress,displayName)',{headers:{Authorization:'Bearer '+r.access_token},cache:'no-store'});if(!response.ok)throw Error('Cannot verify Drive account ('+response.status+')');let user=(await response.json()).user;if(!user?.permissionId)throw Error('Google did not return a stable account identifier');let existing=await get('publicDriveAccount');if(!existing&&!confirm('Link this local collection to '+(user.emailAddress||user.displayName||'this Google account')+'? Existing local records may be uploaded when you sync. This browser profile will remain linked to this account.'))throw Error('Account linking cancelled');let binding=await bindAccount(user);if(!binding)throw Error('Different Google account blocked. Use the original account or a separate browser profile.');boundAccount=binding;token=r.access_token;expiry=Date.now()+Number(r.expires_in||3600)*1000;accountVerified=true;enabled=true;await put('driveEnabled',true);status('Connected to '+(binding.email||binding.name||'verified account'));}catch(e){token='';accountVerified=false;status('Authorization blocked: '+e.message);msg(e.message);}finally{connecting=false;render();headerStatus();}if(accountVerified)await checkCloud();},error_callback:e=>{connecting=false;status('Sign-in interrupted: '+e.type);headerStatus();}}).requestAccessToken({prompt:'select_account'});}catch(e){connecting=false;status('Sign-in failed: '+e.message);headerStatus();}}
let prefs={auto:false,mediaMode:'full'}, dirty=true, verifiedVersion=null, verifiedId=null, committing=false, ready=false, checking=false, cloudChanged=false, checked=false, poll;
function stateLabel(){if(!CLIENT)return ['Local only','neutral'];if(connecting)return ['Connecting…','neutral'];if(syncing)return ['Synchronizing…','neutral'];if(cloudStatus.startsWith('Conflict'))return ['Review required','red'];if(!navigator.onLine)return [dirty?'Offline · changes pending':'Offline','neutral'];if(!enabled||!token||Date.now()>expiry-60000)return [dirty?'Connect · changes pending':'Connect / reconnect','neutral'];if(cloudStatus.startsWith('Sync paused'))return ['Retry sync','red'];if(dirty&&cloudChanged)return ['Sync required','amber'];if(dirty)return ['Upload changes','amber'];if(cloudChanged)return ['Updates available','blue'];if(missingCount())return ['Media needs review','amber'];if(!checked)return ['Check cloud','neutral'];return ['Up to date','green'];}
function headerStatus(){let e=$('state');if(!e)return;let [label,color]=stateLabel();e.textContent=label;e.dataset.status=color;e.title=cloudStatus;e.disabled=syncing||checking||connecting;let b=$('revert');if(b){b.hidden=!dirty;b.disabled=syncing||checking||committing;}}
async function headerAction(){if(!navigator.onLine){msg('Offline. Saved changes remain on this device.');return;}if(!enabled||!token||Date.now()>expiry-60000){connectDrive();return;}if(cloudStatus.startsWith('Conflict')){showConflicts();return;}if(!dirty&&!cloudChanged&&missingCount()){go('sync');return;}await syncDrive();}
async function checkCloud(){if(!ready||!accountVerified||!enabled||checking||syncing||committing||!navigator.onLine)return;if(!token||Date.now()>expiry-60000){checked=false;headerStatus();return;}checking=true;headerStatus();try{let root=(await find('LocoDex Public Alpha','root'))?.id;let master=root?await find('LocoDex_Database.json',root):null;driveInfo.root=root;driveInfo.modified=master?.modifiedTime;driveInfo.check=new Date().toLocaleString();cloudChanged=!master||master.id!==verifiedId||master.version!==verifiedVersion;checked=true;driveInfo.summary=cloudChanged?'Cloud version needs reconciliation.':dirty?'Local changes awaiting upload.':'Cloud version unchanged.';if(!cloudStatus.startsWith('Conflict'))status(missingCount()?'Cloud checked — '+missingCount()+' original(s) unavailable':'Cloud checked');paintInfo();}catch(e){checked=false;status('Sync paused: '+e.message);}finally{checking=false;headerStatus();}}
async function automaticCheck(){if(document.hidden)return;await checkCloud();if(prefs.auto&&(dirty||cloudChanged)&&!cloudStatus.startsWith('Conflict'))await syncDrive();}
function scheduleDrive(){clearTimeout(timer);if(prefs.auto&&!document.hidden)timer=setTimeout(automaticCheck,60000);}
async function savePrefs(){prefs.auto=$('autoDrive').checked;await put('drivePrefs33',prefs);if(prefs.auto)scheduleDrive();else clearTimeout(timer);}
function resetPoll(){clearInterval(poll);poll=setInterval(automaticCheck,600000);}

// Canonical content includes media bytes, not storage representation.
function stable(x){if(Array.isArray(x))return x.map(stable);if(x&&typeof x==='object')return Object.fromEntries(Object.keys(x).sort().filter(k=>x[k]!==undefined).map(k=>[k,stable(x[k])]));return x;}
// The top-level roster and sighting arrays are collections keyed by stable IDs,
// not ordered lists. Respect nested consist/media order and all cloud reference,
// revision, metadata, checksum, thumbnail, and deletion fields. Ignore only
// top-level collection ordering and JSON object-key ordering.
function cloudCollectionSignature(collection){
  const ordered=(items,key)=>items.slice().sort((a,b)=>a[key]<b[key]?-1:a[key]>b[key]?1:0);
  return JSON.stringify(stable({roster:ordered(collection.roster,'unitId'),sightings:ordered(collection.sightings,'id')}));
}
const digest=async b=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b))).map(x=>x.toString(16).padStart(2,'0')).join('');
// Media identity is independent of location, cache state and recovery annotations.
function localBytes(m){return m?.blob instanceof Blob||typeof m?.data==='string'&&m.data.startsWith('data:')||typeof m?.encoded==='string'&&m.encoded.startsWith('data:');}
async function mediaBlob(m){if(m?.blob instanceof Blob)return m.blob;if(localBytes(m))return (await fetch(m.data||m.encoded)).blob();return null;}
const hashBlob=async b=>digest(await b.arrayBuffer());
let mediaHashes=new Map();
function missingError(e){return e?.httpStatus===404||e?.missingMedia===true;}
async function cloudFile(id){let f=await (await req(API+'/files/'+encodeURIComponent(id)+'?fields=id,trashed')).json();if(f.trashed){let e=Error('Cloud file is in Trash');e.missingMedia=true;throw e;}return f;}
async function cloudBlob(id){return (await req(API+'/files/'+encodeURIComponent(id)+'?alt=media')).blob();}
async function contentSig(r,originalIndex){
  let x=clone(r);for(let k of ['revision','parentRevision','updatedAt'])delete x[k];
  for(let m of x.media||[]){
    let b=await mediaBlob(m),hash=b?await hashBlob(b):m.contentHash;
    if(!hash&&m.driveId&&!r.deleted){
      if(!mediaHashes.has(m.driveId))mediaHashes.set(m.driveId,(async()=>{try{return await hashBlob(await cloudBlob(m.driveId));}catch(e){if(!missingError(e))throw e;return null;}})());
      hash=await mediaHashes.get(m.driveId);
      if(!hash&&originalIndex){let original=await matchingOriginal(r,m,originalIndex);if(original)hash=await hashBlob(original);}
    }
    // Unknown originals cannot masquerade as known content or unrelated missing files.
    if(!hash&&(m.driveId||m.recoveryDriveId))hash='unavailable:'+ (m.driveId||m.recoveryDriveId);
    for(let k of ['blob','data','encoded','driveId','thumbnail','missingOriginal','recoveryDriveId'])delete m[k];
    m.contentHash=hash||null;
  }
  return digest(new TextEncoder().encode(JSON.stringify(stable(x))));
}
function mediaRows(collection){return (collection?.sightings||[]).flatMap(s=>(s.media||[]).map(m=>({s,m})));}
function activeMediaRows(collection=data){return mediaRows(collection).filter(({s})=>!s.deleted);}
function deletedMediaRows(collection=data){return mediaRows(collection).filter(({s})=>s.deleted);}
function missingCount(collection=data){return activeMediaRows(collection).filter(({m})=>m.missingOriginal&&!localBytes(m)).length;}
function compactDeletedSightings(collection,stampRecords=false){
  collection.sightings=collection.sightings.map(s=>{
    if(!s.deleted||(!(s.media||[]).length&&!(s.photos||[]).length))return s;
    let clean={...s,media:[],photos:[]};
    return stampRecords?stamp(clean):clean;
  });
  return collection;
}
function indexOriginals(collections){
  let map=new Map();
  for(let c of collections)for(let {s,m} of mediaRows(c))if(localBytes(m)){
    let key=JSON.stringify([s.id,m.id]);if(!map.has(key))map.set(key,[]);map.get(key).push(m);
  }return map;
}
async function matchingOriginal(s,m,index){
  let own=await mediaBlob(m);
  if(own){let hash=await hashBlob(own);if(m.contentHash&&m.contentHash!==hash)throw Error('Local original differs from stored checksum: '+(m.name||m.id)+'. Export local backup and review.');return own;}
  for(let candidate of index.get(JSON.stringify([s.id,m.id]))||[]){
    let b=await mediaBlob(candidate),hash=await hashBlob(b);
    if(m.contentHash?hash===m.contentHash:([m.driveId,m.recoveryDriveId].filter(Boolean).some(id=>id===candidate.driveId||id===candidate.recoveryDriveId)))return b;
  }
  return null;
}
async function uploadOriginal(m,b,parent){
  let hash=await hashBlob(b),name=m.id+'-'+(m.name||'media');
  // A file with the same name is not proof of identical bytes, especially after a manual move.
  let candidates=await list('name = '+quote(name)+' and '+quote(parent)+' in parents');
  for(let f of candidates){try{if(await hashBlob(await cloudBlob(f.id))===hash)return {id:f.id,hash};}catch(e){if(!missingError(e))throw e;}}
  let f=await upload(name,parent,b);if(!f.id)throw Error('No Drive ID returned for '+name);
  return {id:f.id,hash};
}
async function ensureThumbnail(m,b){
  if(m.thumbnail||!/^(image|video)\//.test(m.type||''))return;
  let url=URL.createObjectURL(b);
  try{m.thumbnail=await encodeBlob(await (m.type.startsWith('video/')?videoThumbnail(url):displayDerivative(url,400)));}
  catch(e){console.warn('Thumbnail unavailable',m.name,e);}finally{URL.revokeObjectURL(url);}
}
function writeSyncState(values){return new Promise((resolve,reject)=>{let t=db.transaction('state','readwrite'),o=t.objectStore('state');for(let [k,v] of Object.entries(values))o.put(v,k);t.oncomplete=resolve;t.onerror=()=>reject(t.error);t.onabort=()=>reject(t.error);});}
function decide(l,r,a,b,old){if(a===b)return 'equal';if(old?.hash===a)return 'remote';if(old?.hash===b)return 'local';if(r.parentRevision&&r.parentRevision===l.revision)return 'remote';if(l.parentRevision&&l.parentRevision===r.revision)return 'local';if(typeof old==='string'){if(old===l.revision||old===JSON.stringify(l))return 'remote';if(old===r.revision||old===JSON.stringify(r))return 'local';}return 'conflict';}
let driveInfo={};function paintInfo(){let el=$('driveInfo');if(!el)return;el.textContent=driveInfo.summary||'';let link=$('driveFolder');if(link&&driveInfo.root){link.href='https://drive.google.com/drive/folders/'+driveInfo.root;link.hidden=false;}let t=$('driveTimes');if(t)t.textContent='Last successful check: '+(driveInfo.check||'—')+' | Cloud modified: '+(driveInfo.modified?new Date(driveInfo.modified).toLocaleString():'—');}
async function syncDrive(){
  if(!ready||!accountVerified||connecting||!enabled||checking||syncing||committing||busy||$('editor').open||$('viewer').open||$('lightbox').open)return;
  if(!navigator.onLine){status('Offline — saved locally');return;}
  if(!token||Date.now()>expiry-60000){status('Reconnect Google Drive to sync');return;}
  syncing=true;status('Synchronizing…');
  try{
    let root=await folder('LocoDex Public Alpha','root'),master=await find('LocoDex_Database.json',root);
    // Always check references on an explicit sync, even when the master revision is unchanged.
    let photos=await folder('Photographs',root),videos=await folder('Videos',root),backups=await folder('Backups',root);
    status('Synchronizing: reading cloud database…');
    let remote=normalize(master?await (await req(API+'/files/'+master.id+'?alt=media')).json():{roster:[],sightings:[]});
    let originalRemote=JSON.stringify(remote),originalSignature=cloudCollectionSignature(remote);driveInfo.root=root;driveInfo.modified=master?.modifiedTime;paintInfo();mediaHashes=new Map();
    let snap=await get('syncedSnapshot34'),originals=indexOriginals([data,snap?.collection,await get('recovery')]);
    let base=await get('driveBase')||{}, conflicts=[],stats={download:0,upload:0,equal:0},next={};
    // Reconcile records first; never demand obsolete media from a record whose newer revision wins.
    for(let [k,key] of [['roster','unitId'],['sightings','id']]){
      // Start from cloud order; append only genuinely new local records.
      // This avoids each device imposing its own storage order on the master.
      let map=new Map(remote[k].map(r=>[r[key],r]));
      let localRecords=new Map(data[k].map(r=>[r[key],r]));
      for(let r of remote[k]){
        let l=localRecords.get(r[key]);if(!l){stats.download++;continue;}
        let a=await contentSig(l,originals),b=await contentSig(r,originals),choice=decide(l,r,a,b,base[k]?.[r[key]]);
        // Deleted records can have old media with unknown checksums. Identical deletion revisions
        // need not conflict merely because cached original bytes differ from cloud-only references.
        if(choice==='conflict'&&k==='sightings'&&l.deleted&&r.deleted&&l.revision&&l.revision===r.revision){
          let lm={...l,media:[],photos:[]},rm={...r,media:[],photos:[]};
          if(await contentSig(lm)===await contentSig(rm))choice=(l.media||[]).length<(r.media||[]).length?'local':'remote';
        }
        if(choice==='equal'){map.set(r[key],r);stats.equal++;}
        else if(choice==='remote'){map.set(r[key],r);stats.download++;}
        else if(choice==='local'){map.set(l[key],l);stats.upload++;}
        else conflicts.push({key:r[key],local:l,incoming:r,cloud:true,remoteHash:b});
      }
      for(let l of localRecords.values())if(!map.has(l[key])){map.set(l[key],l);stats.upload++;}next[k]=[...map.values()];
    }
    if(conflicts.length){
      // Preserve incoming references and metadata even if an original cannot be downloaded.
      await put('conflicts',(await get('conflicts')||[]).filter(c=>c.cloud===false).concat(conflicts));
      status('Conflict — cloud unchanged; review records');return;
    }
    let cloud=clone(next),local=clone(next),repaired=0,unavailable=0;
    status('Synchronizing: validating selected media…');
    for(let i=0;i<cloud.sightings.length;i++){
      let s=cloud.sightings[i];
      if(s.deleted){
        for(let j=0;j<(s.media||[]).length;j++){
          let m=s.media[j],b=null;
          try{b=await matchingOriginal(s,m,originals);}catch(e){console.warn('Deleted media checksum not verified; recovery snapshot retained',m.name);}
          if(b&&!m.contentHash)m.contentHash=await hashBlob(b);
          delete m.blob;delete m.data;delete m.encoded;
          let lm=clone(m);if(b)lm.blob=b;
          else {let own=local.sightings[i].media[j];if(localBytes(own))lm.blob=await mediaBlob(own);}
          local.sightings[i].media[j]=lm;
        }
        continue;
      }
      for(let j=0;j<(s.media||[]).length;j++){
        let m=s.media[j],b=await matchingOriginal(s,m,originals),hadLocal=!!b,oldId=m.driveId,valid=false;
        if(m.driveId){
          try{await cloudFile(m.driveId);valid=true;}catch(e){if(!missingError(e))throw e;}
        }
        if(!valid&&b){
          let parent=m.type?.startsWith('video/')?videos:photos;
          status('Synchronizing: '+(oldId?'repairing ':'uploading ')+(m.name||m.id));
          let f=await uploadOriginal(m,b,parent);m.driveId=f.id;m.contentHash=f.hash;valid=true;
          if(oldId||m.recoveryDriveId||m.missingOriginal)repaired++;
        }
        if(valid){
          // Existing local bytes are kept even in Storage Saver mode. Verify downloaded bytes
          // against a known checksum; a changed cloud file is not silently accepted.
          let needs=!m.contentHash||(!m.thumbnail&&/^(image|video)\//.test(m.type||''))||prefs.mediaMode==='full';
          if(!b&&needs){
            try{b=await cloudBlob(m.driveId);}catch(e){if(!missingError(e))throw e;valid=false;}
          }
          if(b&&valid){
            let hash=await hashBlob(b);
            if(m.contentHash&&m.contentHash!==hash)throw Error('Cloud original checksum mismatch: '+(m.name||m.id)+'. No database changes made.');
            m.contentHash=hash;await ensureThumbnail(m,b);
          }
        }
        if(!valid){
          // Retain the original reference and thumbnail as recovery evidence. Never substitute
          // a thumbnail for an original or discard the sighting just because Drive returns 404.
          m.missingOriginal=true;unavailable++;
        }else{delete m.missingOriginal;delete m.recoveryDriveId;}
        delete m.blob;delete m.data;delete m.encoded;
        let lm=clone(m);if(b&&(hadLocal||prefs.mediaMode==='full'))lm.blob=b;
        local.sightings[i].media[j]=lm;
      }
    }
    // Compute baseline before any database write, so hashing errors cannot leave a partial local commit.
    let newBase={};
    for(let [k,key] of [['roster','unitId'],['sightings','id']]){
      newBase[k]={};for(let r of local[k])newBase[k][r[key]]={hash:await contentSig(r),revision:r.revision||null};
    }
    if($('editor').open||$('viewer').open||$('lightbox').open||busy)throw Error('Local editing in progress; retry');
    let latest=await find('LocoDex_Database.json',root);
    if(latest?.id!==master?.id||latest?.version!==master?.version)throw Error('Cloud changed during sync; retry');
    let written=master;
    // A pull, cache refresh or no-change sync must not create a new Drive
    // revision merely because JSON serialization or record order differs.
    const masterChanged=!master||originalSignature!==cloudCollectionSignature(cloud);
    if(masterChanged){
      if(master)await upload('Backup-'+Date.now()+'.json',backups,jsonBlob(JSON.parse(originalRemote)));
      written=await upload('LocoDex_Database.json',root,jsonBlob({app:'LocoDex',version:3,...cloud}),master?.id);
    }
    let current=await find('LocoDex_Database.json',root);
    if(!current||current.id!==written.id||current.version!==written.version)throw Error('Cloud changed after write; local changes retained, retry');
    let remaining=(await get('conflicts')||[]).filter(c=>c.cloud===false);
    await writeSyncState({recovery:data,collection:local,driveBase:newBase,syncedSnapshot34:{collection:local,base:newBase},conflicts:remaining,driveVerified33:{id:current.id,version:current.version},drivePending:false});
    data=local;integrityResults=null;verifiedId=current.id;verifiedVersion=current.version;dirty=false;mediaRefresh=false;checked=true;cloudChanged=false;
    driveInfo.modified=current.modifiedTime;driveInfo.check=new Date().toLocaleString();
    driveInfo.summary=(masterChanged?'Cloud database updated. ':'Cloud database unchanged (no upload). ')+'Downloaded/updated: '+stats.download+' · Local additions/updates: '+stats.upload+' · Matched: '+stats.equal+' · Media repaired: '+repaired+' · Originals unavailable: '+unavailable;
    render();status(unavailable?'Synced records — '+unavailable+' original(s) unavailable; see Sync > Media integrity':(masterChanged?'Synced ':'Up to date — no cloud write · ')+new Date().toLocaleTimeString());paintInfo();
    // Recovery release: retain all existing cloud backup JSON files. No automatic pruning.
  }catch(e){status('Sync paused: '+e.message);}
  finally{syncing=false;headerStatus();renderIntegrity();}
}
const prevCommit=commit;commit=async function(n){if(syncing)throw Error('Synchronization in progress; retry in a moment');committing=true;try{if(!dirty&&!await get('syncedSnapshot34'))await put('syncedSnapshot34',{collection:clone(data),base:await get('driveBase')||{}});await put('drivePending',true);dirty=true;integrityResults=null;await prevCommit(n);if(cloudStatus.startsWith('Conflict'))status('Local changes saved; sync again after review');headerStatus();scheduleDrive();}finally{committing=false;}};
const prevRender=render;render=function(){prevRender();if(page==='sync'){let p=document.createElement('div');p.className='panel';p.innerHTML='<h3>Google Drive</h3><p id="cloudStatus"></p><button class="primary" onclick="connectDrive()">Connect / reconnect Google Drive</button> <button onclick="syncDrive()">Sync now</button> <button onclick="disconnectDrive()">Disconnect</button><p id="boundAccount"></p><p>LocoDex Public Alpha/LocoDex_Database.json</p><a id="driveFolder" hidden target="_blank" rel="noopener">Open Drive folder</a><p id="driveTimes"></p><p id="driveInfo"></p><h3>Synchronization preferences</h3><label><input id="autoDrive" type="checkbox" onchange="savePrefs()"> Optional automatic transfers</label><p class="muted">Cloud version checked on return and every 10 minutes while active. By default, press the header button to transfer changes. Keep the app visible until finished.</p>'; $('main').firstElementChild.after(p);$('cloudStatus').textContent=CLIENT?cloudStatus:'Local mode — cloud authorization not configured';if(!CLIENT){p.querySelectorAll('button,input').forEach(el=>el.disabled=true);}$('boundAccount').textContent=boundAccount?'Linked account: '+(boundAccount.email||boundAccount.name||'Verified Google account')+' — use a separate browser profile for another account.':'No account linked yet.';$('autoDrive').checked=prefs.auto;let section=document.createElement('div');section.innerHTML='<h3>Media storage (this device)</h3><select id="mediaMode"><option value="full">Full Offline</option><option value="saver">Storage Saver — thumbnails and on-demand originals</option></select><p class="muted">Existing downloaded originals are retained. Storage Saver avoids downloading new originals. Opening cloud media requires a connected account.</p>';p.append(section);$('mediaMode').value=prefs.mediaMode;$('mediaMode').onchange=async()=>{if(syncing||checking||committing){$('mediaMode').value=prefs.mediaMode;return;}prefs.mediaMode=$('mediaMode').value;await put('drivePrefs33',prefs);mediaRefresh=true;msg('Storage preference saved. Sync to apply.');};paintInfo();}};
window.addEventListener('online',automaticCheck);window.addEventListener('offline',()=>{checked=false;headerStatus();});document.addEventListener('visibilitychange',()=>{if(document.hidden)clearTimeout(timer);else automaticCheck();});window.addEventListener('focus',automaticCheck);
async function initDrive(){if(!db){setTimeout(initDrive,200);return;}boundAccount=await get('publicDriveAccount');prefs={...prefs,...await get('drivePrefs33')};prefs.auto=false;enabled=enabled||!!await get('driveEnabled');dirty=(await get('drivePending'))!==false;let v=await get('driveVerified33');verifiedId=v?.id;verifiedVersion=v?.version;mediaRefresh=data.sightings.some(s=>!s.deleted&&(s.media||[]).some(m=>m.driveId&&(!m.contentHash||(m.type?.startsWith('image/')&&!m.thumbnail)||(prefs.mediaMode==='full'&&!m.blob))));ready=true;resetPoll();if(enabled&&!token)status('Reconnect Google Drive to check');render();headerStatus();}initDrive().catch(e=>status('Sync paused: '+e.message));

async function revertChanges(){if(syncing||checking||committing||busy||$('editor').open||$('viewer').open)return;committing=true;try{let snap=await get('syncedSnapshot34');if(!snap){msg('No verified recovery baseline yet. Export a backup and complete a sync first.');return;}if(!confirm('Discard unsynchronized local changes and restore the last synchronized collection? Google Drive will not be modified. A local recovery copy will be retained.'))return;let conflicts=(await get('conflicts')||[]).filter(c=>!c.cloud);let t=db.transaction('state','readwrite'),o=t.objectStore('state');o.put(data,'recovery');o.put(snap.collection,'collection');o.put(snap.base,'driveBase');o.put(false,'drivePending');o.put(conflicts,'conflicts');await new Promise((res,rej)=>{t.oncomplete=res;t.onerror=()=>rej(t.error);t.onabort=()=>rej(t.error)});data=clone(snap.collection);integrityResults=null;dirty=false;checked=false;clearTimeout(timer);status('Local changes reverted; cloud not modified');render();}catch(e){fail(e)}finally{committing=false;headerStatus();if(token)checkCloud();}}

let mediaRefresh=false;
async function fetchOriginal(id){if(!accountVerified||!token||Date.now()>expiry-60000)throw Error('Reconnect Google Drive to view original media');return (await req(API+'/files/'+encodeURIComponent(id)+'?alt=media')).blob();}

function videoThumbnail(url){return new Promise((resolve,reject)=>{let v=document.createElement('video'),done=false;let timer=setTimeout(()=>finish(Error('Video thumbnail timed out')),8000);function finish(err,b){if(done)return;done=true;clearTimeout(timer);v.removeAttribute('src');v.load();err?reject(err):resolve(b)}v.muted=true;v.playsInline=true;v.preload='auto';v.onerror=()=>finish(Error('Video decoding unavailable'));v.onloadeddata=()=>{try{let c=document.createElement('canvas'),scale=Math.min(1,400/Math.max(v.videoWidth,v.videoHeight));c.width=Math.max(1,Math.round(v.videoWidth*scale));c.height=Math.max(1,Math.round(v.videoHeight*scale));c.getContext('2d').drawImage(v,0,0,c.width,c.height);c.toBlob(b=>b?finish(null,b):finish(Error('Thumbnail encoding failed')),'image/jpeg',0.8)}catch(e){finish(e)}};v.src=url;});}

// Read-only diagnostics. No upload, deletion, account change or collection write.
let integrityResults=null;
function renderIntegrity(){
  let host=$('integrityResults');if(!host)return;host.replaceChildren();
  let retired=deletedMediaRows().length,retiredEl=$('retiredMediaCount'),cleanButton=$('clearDeletedMedia');
  if(retiredEl)retiredEl.textContent=retired?retired+' media reference(s) belong to deleted sightings and are excluded from integrity checks.':'No media remains attached to deleted sightings.';
  if(cleanButton)cleanButton.disabled=!retired||busy||syncing||committing;
  let rows=integrityResults;
  if(!rows){let p=document.createElement('p');p.className='muted';p.textContent='Marked unavailable: '+missingCount()+'. Run the check to inspect local originals and Drive references.';host.append(p);return;}
  let summary=document.createElement('p'),issues=rows.filter(r=>(!r.local&&r.cloud!=='Accessible')||r.cloud==='Not found / inaccessible'||r.cloud==='In Trash'||r.cloud.startsWith('Check failed:'));
  summary.textContent=rows.length+' active media records · '+rows.filter(r=>r.local).length+' stored locally · '+rows.filter(r=>r.cloud==='Accessible').length+' accessible in Drive · '+issues.length+' to review / verify.';
  host.append(summary);
  for(let r of issues){
    let panel=document.createElement('div');panel.className='panel';
    let title=document.createElement('b');title.textContent=r.name;panel.append(title);
    let detail=document.createElement('p');detail.textContent=[r.sighting,r.local?'Local original available':'No local original','Drive: '+r.cloud,r.thumbnail?'Thumbnail retained':'No thumbnail'].filter(Boolean).join(' · ');panel.append(detail);
    if(!r.local){let label=document.createElement('label');label.textContent='Relink original from computer / phone';let input=document.createElement('input');input.type='file';input.accept='image/*,video/*';input.onchange=()=>relinkOriginal(r.sightingId,r.mediaId,input.files[0]);label.append(input);panel.append(label);}
    if(r.cloud==='Not found / inaccessible'||r.cloud==='In Trash'||(!r.local&&r.cloud==='No active reference')){
      let remove=document.createElement('button');remove.className='danger';remove.type='button';remove.textContent='Remove media reference';remove.onclick=()=>removeUnavailableReference(r);panel.append(remove);
    }
    host.append(panel);
  }
  if(!issues.length){let p=document.createElement('p');p.textContent='No active media needs review in this check.';host.append(p);}
}
async function inspectMedia(){
  if(busy||syncing||checking||committing||!ready)return;
  busy=true;integrityResults=null;
  let host=$('integrityResults');if(host)host.textContent='Checking media references…';
  try{
    let rows=[],online=accountVerified&&token&&navigator.onLine&&Date.now()<expiry-60000;
    for(let {s,m} of activeMediaRows(data)){
      if($('integrityResults'))$('integrityResults').textContent='Checking '+(rows.length+1)+'…';
      let cloud=m.driveId?'Not checked (connect Drive)':'No active reference';
      if(m.driveId&&online){
        try{await cloudFile(m.driveId);cloud='Accessible';}
        catch(e){cloud=e.missingMedia?'In Trash':e.httpStatus===404?'Not found / inaccessible':'Check failed: '+e.message;}
      }
      rows.push({sightingId:s.id,mediaId:m.id,revision:s.revision,driveId:m.driveId||null,contentHash:m.contentHash||null,name:m.name||m.id,sighting:[units(s).join(', '),s.dateTime].filter(Boolean).join(' · '),local:!!localBytes(m),thumbnail:!!m.thumbnail,cloud});
    }
    integrityResults=rows;renderIntegrity();msg('Media integrity check complete. No records changed.');
  }catch(e){fail(e)}finally{busy=false;renderIntegrity();}
}
async function relinkOriginal(sid,mid,file){
  if(!file||busy||syncing||checking||committing)return;
  busy=true;
  try{
    let n=clone(data),s=n.sightings.find(s=>s.id===sid),m=s?.media?.find(m=>m.id===mid);
    if(!m||s.deleted)throw Error('Active media record no longer exists. Check again.');
    if(localBytes(m))throw Error('This media already has a local original.');
    if(!file.size||!/^(image|video)\//.test(file.type)||m.type&&file.type.split('/')[0]!==m.type.split('/')[0])throw Error('Select an original of the same media type.');
    let hash=await hashBlob(file);
    if(m.contentHash&&hash!==m.contentHash)throw Error('The selected file does not match the original checksum. Choose the unchanged original, not an edited copy or thumbnail.');
    if(!confirm((m.contentHash?'The checksum matches the original.':'No original checksum is available. Confirm that this is the exact original file.')+' Relink '+(m.name||m.id)+'? This retains the existing sighting, assignments and media ID.'))return;
    await put('recovery',data);m.blob=file;m.contentHash=hash;if(m.driveId)m.recoveryDriveId=m.driveId;delete m.driveId;delete m.missingOriginal;delete m.data;delete m.encoded;
    // Relinking restores storage rather than editing sighting content; keep its revision ancestry.
    integrityResults=null;await commit(n);msg('Original relinked locally. Sync to upload it.');
  }catch(e){fail(e)}finally{busy=false;renderIntegrity();}
}
async function clearDeletedMedia(){
  if(!ready||busy||syncing||checking||committing||$('editor').open||$('viewer').open||$('lightbox').open)return;
  const count=deletedMediaRows().length;
  if(!count){msg('No deleted sighting media to clear.');return;}
  if(!confirm('Remove '+count+' media reference(s) from already-deleted sightings? Active sightings, their media, roster entries, and files in Google Drive will not be deleted. Deleted sighting records stay as deletion markers so old devices cannot resurrect them. Export your backup first.'))return;
  busy=true;
  try{
    let n=compactDeletedSightings(clone(data),true);
    // Keep a pre-cleanup snapshot separate from the normal pre-sync recovery slot.
    await put('mediaCleanupRecovery322',{sightings:clone(data.sightings.filter(s=>s.deleted&&(s.media||[]).length)),roster:[]});
    await put('recovery',data);
    await commit(n);msg('Removed '+count+' deleted media reference(s). Sync to apply cleanup to other devices.');
  }catch(e){fail(e)}finally{busy=false;renderIntegrity();}
}
async function removeUnavailableReference(r){
  if(!ready||busy||syncing||checking||committing||$('editor').open||$('viewer').open||$('lightbox').open)return;
  if(!integrityResults?.includes(r)||!['Not found / inaccessible','In Trash','No active reference'].includes(r.cloud)){msg('Run the integrity check again.');return;}
  let n=clone(data),s=n.sightings.find(x=>x.id===r.sightingId),m=s?.media?.find(x=>x.id===r.mediaId);
  if(!m||s.deleted||s.revision!==r.revision||(m.driveId||null)!==r.driveId||(m.contentHash||null)!==r.contentHash||!!localBytes(m)!==r.local){msg('This record changed. Check media integrity again.');return;}
  if(r.cloud==='No active reference'&&localBytes(m)){msg('This original is stored locally and can be uploaded.');return;}
  if(!confirm('Remove '+(m.name||m.id)+' from its active sighting? This is appropriate only if you intentionally discarded this media. The sighting and other media will remain; no Drive file is deleted. '+(localBytes(m)?'Its local copy in the active collection will also be removed. ':'')))return;
  busy=true;
  try{
    await put('mediaCleanupRecovery322',{sightings:[clone(s)],roster:clone(data.roster.filter(x=>x.primarySightingId===s.id&&x.primaryMediaId===m.id))});await put('recovery',data);
    n.sightings=n.sightings.map(x=>x.id===s.id?stamp({...x,media:x.media.filter(y=>y.id!==m.id),photos:[]}):x);
    n.roster=n.roster.map(x=>!x.deleted&&x.primarySightingId===s.id&&x.primaryMediaId===m.id?stamp({...x,primarySightingId:null,primaryMediaId:null}):x);
    await commit(n);msg('Media reference removed. Sync to apply the change.');
  }catch(e){fail(e)}finally{busy=false;renderIntegrity();}
}
const renderBeforeIntegrity=render;render=function(){
  renderBeforeIntegrity();
  if(page==='sync'){
    let panel=document.createElement('div');panel.className='panel';
    panel.innerHTML='<h3>Media integrity</h3><p class="muted">Checks only media belonging to active sightings. Connect Drive to verify cloud references.</p><button onclick="inspectMedia()">Check media integrity</button><div id="integrityResults"></div><hr><h3>Deleted sighting media</h3><p id="retiredMediaCount"></p><button class="danger" id="clearDeletedMedia" onclick="clearDeletedMedia()">Clear media from deleted sightings</button><p class="muted">Removes only references attached to previously deleted sightings. No Google Drive files or active sightings are deleted. Sync afterward to apply the cleanup.</p>';
    $('main').append(panel);renderIntegrity();
  }
};

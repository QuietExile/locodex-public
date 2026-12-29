/* LocoDex RC1: optional local setup and installation guide.
   Never calls commit, writes collection data, or initiates a Drive transfer automatically.
   Account authorization and synchronization use the existing, unmodified drive.js functions. */
(() => {
  'use strict';
  const dialog = $('setupGuide');
  const MARKER = 'locodex-public-beta1-setup-dismissed';
  const stepIds = ['setupInstall','setupConnect','setupSync'];
  let step = 0, deferredInstall = null, installBusy = false, installedThisSession = false;
  let installNote = '', refreshTimer = null, savingMedia = false, inMemoryDismissed = false;
  let storageError = '';
  const actualPlatform = (() => {
    const ua = navigator.userAgent || '';
    if (/iPhone|iPad|iPod/i.test(ua) || (/Mac/i.test(navigator.platform || ua) && navigator.maxTouchPoints > 1)) return 'ios';
    return /Android/i.test(ua) ? 'android' : 'desktop';
  })();
  const instructions = {
    android: ['Open LocoDex in Chrome. If you are inside another app’s browser, open it in Chrome first.', 'Open the ⋮ menu. Choose Install and create shortcut, Install app, or Add to Home screen (wording varies). Choose Install if offered.', 'Open LocoDex from its new app icon.'],
    ios: ['Open LocoDex in Safari.', 'Tap Share (on some versions, open the page menu first). Choose Add to Home Screen. If available, enable Open as Web App.', 'Tap Add, then open the LocoDex icon.'],
    desktop: ['Open LocoDex in Chrome or Microsoft Edge.', 'Use the install icon in the address bar, or open the browser menu and look for Install page as app / Apps → Install this site as an app.', 'You can also keep using LocoDex in your normal browser tab.']
  };
  const text = (id, value) => { const el=$(id); if (el.textContent !== value) el.textContent=value; };
  function online(){ return navigator.onLine !== false; }
  function runningStandalone(){return navigator.standalone === true || (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches);}
  function dismissed(){try{return inMemoryDismissed || localStorage.getItem(MARKER) === '1';}catch{return inMemoryDismissed;}}
  function rememberDismissal(){inMemoryDismissed=true;try{localStorage.setItem(MARKER,'1');}catch{/* private mode may deny storage */}}
  function otherDialogOpen(){return ['editor','viewer','lightbox','captureMenu'].some(id=>$(id)?.open);}
  function blocked(){return !ready || connecting || syncing || checking || committing || busy || savingMedia;}
  function connected(){return ready && accountVerified && !!token && Date.now() < expiry-60000;}
  function reconciled(){return connected() && checked && !dirty && !cloudChanged && !mediaRefresh && !!verifiedId && !syncing && !checking && !cloudStatus.startsWith('Conflict') && !cloudStatus.startsWith('Sync paused') && !missingCount();}
  function setTone(id, message, tone){text(id,message);$(id).dataset.tone=tone;}
  function drawInstallSteps(){
    const host=$('setupInstallSteps');
    host.replaceChildren();
    for(const line of instructions[$('setupPlatform').value] || instructions.desktop){
      const li=document.createElement('li');li.textContent=line;host.append(li);
    }
  }
  function refreshInstall(){
    const same=$('setupPlatform').value===actualPlatform;
    const isInstalled=runningStandalone() || installedThisSession;
    $('setupInstallButton').hidden=!same || isInstalled || !deferredInstall;
    $('setupInstallButton').disabled=installBusy;
    $('setupManual').hidden=isInstalled && same;
    setTone('setupInstallState',
      isInstalled && same ? 'Installation completed. Open the new LocoDex app icon to finish setup there. You may close this browser tab.' :
      installBusy ? 'Waiting for your browser’s install confirmation…' :
      installNote && same ? installNote :
      deferredInstall && same ? 'Tap Install LocoDex below, confirm installation, then open the app icon to continue setup.' :
      'To install LocoDex, follow the instructions below. If you prefer not to install, continue in your browser.',
      isInstalled && same ? 'good' : 'neutral');
  }
  let backupReminder=null;
  function refreshBackupReminder(){
    if(page!=='sync' || !backupReminder)return;
    const textValue=!ready?'Loading local collection…':
      !boundAccount?'Local storage only. If your device is lost, damaged, reset or its browser data is cleared, your collection can be lost. Export a portable backup and save it off-device, or connect your own Google Drive and complete a sync.':
      !verifiedId?'Drive is linked, but this device has not completed a verified sync. Complete a sync or export a portable backup to protect your collection.':
      !connected()?'Google Drive is not currently connected. Previously synchronized data may still be in Drive; new local changes are not backed up until you reconnect and sync. Keep a portable backup off this device.':
      '';
    backupReminder.hidden=!textValue;
    if(backupReminder.textContent!==textValue)backupReminder.textContent=textValue;
  }
  const originalHeaderStatus=headerStatus;
  headerStatus=function(){originalHeaderStatus();refreshBackupReminder();};
  function refresh(){
    refreshBackupReminder();
    if(!dialog.open)return;
    refreshInstall();
    const link=connected(), locked=blocked();
    const account=boundAccount ? (boundAccount.email || boundAccount.name || 'your linked Google account') : null;
    text('setupAccountText',account? 'Linked account: '+account : 'No account linked yet.');
    let connectMessage = !ready ? 'Loading local collection…' : !online() ? 'You are offline. You can continue without Drive and connect later.' :
      connecting ? 'Complete the Google sign-in and confirm the account in the popup.' :
      link && checking ? 'Connected. Checking for your cloud collection…' :
      link ? 'Google account connected.' : cloudStatus;
    setTone('setupConnectStatus',connectMessage,link?'good':(!online()||connecting?'warn':(/blocked|failed|paused|interrupted|unavailable/i.test(connectMessage)?'error':'neutral')));
    $('setupConnectButton').disabled=locked || !online() || link || !CLIENT;
    $('setupConnectButton').hidden=link;
    text('setupConnectButton',connecting?'Connecting…':link?'Connected to Google Drive':boundAccount?'Reconnect Google Drive':'Connect Google Drive');
    $('setupNextSync').disabled=!link || locked || !online();
    $('setupNextSync').hidden=!link;
    $('setupLocal').disabled=connecting || syncing;
    text('setupLocal',boundAccount?'Open collection without syncing':'Use local storage only');
    text('setupLocalTitle',boundAccount?'Continue without syncing':'Local storage only — no Google account needed');
    text('setupLocalWarning',boundAccount?'Any changes not yet synchronized can be lost if the device is lost, damaged, reset or its site data is cleared. Previously synced data may remain in Drive.':"Your records, photos and videos are stored in this device's app/browser data. If the device is lost, damaged, reset or its site data is cleared, your collection can be permanently lost.");
    $('setupMediaMode').disabled=locked || !online();
    if(!savingMedia && $('setupMediaMode').value!==prefs.mediaMode)$('setupMediaMode').value=prefs.mediaMode;
    const done=reconciled();
    const attention=cloudStatus.startsWith('Conflict') || cloudStatus.startsWith('Sync paused') || (link && missingCount()>0);
    const syncMessage=storageError || (!online()?'Offline — reconnect to synchronize.':
      !link?'Connect Google Drive before synchronization.' :
      syncing?cloudStatus :
      checking?'Checking the cloud collection…':
      done?'Up to date — your collection is ready on this device.':
      attention?cloudStatus :
      'Ready to synchronize. Press Sync collection to begin.');
    setTone('setupSyncStatus',syncMessage,done&&!storageError?'good':storageError||attention?'error':syncing||checking||!online()?'warn':'neutral');
    $('setupSyncButton').disabled=locked || !link || !online() || done;
    text('setupSyncButton',syncing?'Synchronizing…':done?'Collection up to date':'Sync collection');
    $('setupReconnect').hidden=link;
    $('setupReconnect').disabled=locked||!online()||!CLIENT;
    $('setupReview').hidden=!attention;
    $('setupReview').disabled=locked;
    $('setupFinish').disabled=syncing||savingMedia;
    $('setupCapture').disabled=locked || !done;
    $('setupBackTwo').disabled=syncing||savingMedia;
  }
  function showStep(i){
    step=i;
    stepIds.forEach((id,j)=>{$(id).hidden=j!==i;});
    const skipInstall=runningStandalone();
    text('setupTitle',i===0||(skipInstall&&i===1)?'Welcome to LocoDex':'LocoDex setup');
    text('setupStepLabel','Step '+(i+1-(skipInstall?1:0))+' of '+(skipInstall?2:3));
    $('setupBackOne').hidden=skipInstall;
    dialog.querySelectorAll('.setup-progress span').forEach((el,j)=>{el.hidden=skipInstall&&j===0;el.classList.toggle('current',j<=i);});
    refresh();
    const heading=$(stepIds[i]).querySelector('h3');
    if(heading){heading.tabIndex=-1;heading.focus({preventScroll:true});}
    dialog.scrollTop=0;
  }
  function openGuide(){
    if(dialog.open||otherDialogOpen()||syncing||committing||busy)return;
    $('setupPlatform').value=actualPlatform;
    drawInstallSteps();
    dialog.showModal();
    $('setupTextSize').value=window.locoDexText.get();
    showStep(runningStandalone()?1:0);
    clearInterval(refreshTimer);
    refreshTimer=setInterval(refresh,300);
  }
  function closeGuide(){rememberDismissal();if(dialog.open)dialog.close();}
  function launchCollection(capture=false){
    if(syncing||committing||busy||savingMedia)return;
    closeGuide();go('sightings');
    if(capture)edit();
  }
  async function nativeInstall(){
    if(!deferredInstall || installBusy || runningStandalone() || installedThisSession)return;
    const prompt=deferredInstall;deferredInstall=null;installBusy=true;refresh();
    try{
      // Called directly by the user's button press, with no asynchronous work before prompt().
      const result=await prompt.prompt();
      const choice=prompt.userChoice?await prompt.userChoice:result;
      installNote=choice?.outcome==='accepted'?'Install accepted. Open the LocoDex icon when it is available.':'Installation was not completed. Use the browser instructions or continue.';
    }catch{
      installNote='The automatic install prompt is unavailable. Use the browser instructions below.';
    }finally{installBusy=false;refresh();}
  }
  window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();deferredInstall=e;installNote='';refresh();});
  window.addEventListener('appinstalled',()=>{installedThisSession=true;deferredInstall=null;refresh();});
  $('setupPlatform').addEventListener('change',()=>{drawInstallSteps();refresh();});
  $('setupInstallButton').addEventListener('click',nativeInstall);
  $('setupNext').addEventListener('click',()=>showStep(1));
  $('setupBackOne').addEventListener('click',()=>{if(!runningStandalone())showStep(0);});
  $('setupBackTwo').addEventListener('click',()=>showStep(1));
  $('setupClose').addEventListener('click',closeGuide);
  dialog.addEventListener('close',()=>{rememberDismissal();clearInterval(refreshTimer);refreshTimer=null;});
  dialog.addEventListener('cancel',e=>{e.preventDefault();closeGuide();});
  $('setupLocal').addEventListener('click',()=>launchCollection());
  $('setupNextSync').addEventListener('click',()=>{if(connected()&&!blocked())showStep(2);});
  // Connect and sync are always explicit user gestures and use the existing functions.
  $('setupConnectButton').addEventListener('click',()=>{if(!blocked()&&online()&&!connected()&&CLIENT){connectDrive();refresh();}});
  $('setupReconnect').addEventListener('click',()=>{if(!blocked()&&online()&&!connected()&&CLIENT){connectDrive();refresh();}});
  $('setupSyncButton').addEventListener('click',async()=>{if(!blocked()&&connected()&&online()&&!reconciled()){storageError='';const work=syncDrive();refresh();await work;refresh();}});
  $('setupMediaMode').addEventListener('change',async()=>{
    if(blocked()||!online()){$('setupMediaMode').value=prefs.mediaMode;return;}
    const mode=$('setupMediaMode').value;
    if(!['full','saver'].includes(mode)||mode===prefs.mediaMode)return;
    savingMedia=true;storageError='';refresh();
    try{
      const next={...prefs,mediaMode:mode};await put('drivePrefs33',next);prefs=next;mediaRefresh=true;
      text('setupSyncStatus','Storage preference saved. Sync to apply.');
    }catch(e){storageError='Could not save storage preference. Please retry.';}
    finally{savingMedia=false;refresh();}
  });
  $('setupReview').addEventListener('click',()=>{if(!blocked()){closeGuide();go('sync');}});
  $('setupFinish').addEventListener('click',()=>launchCollection());
  $('setupCapture').addEventListener('click',()=>{if(reconciled()&&!blocked())launchCollection(true);});

  function updateTextSize(value){
    window.locoDexText.set(value);
    $('setupTextSize').value=window.locoDexText.get();
    const select=$('displayTextSize');
    if(select)select.value=window.locoDexText.get();
  }
  $('setupTextSize').value=window.locoDexText.get();
  $('setupTextSize').addEventListener('change',()=>updateTextSize($('setupTextSize').value));

  // Keep help available permanently without adding an additional mobile navigation tab.
  const previousRender=render;
  render=function(){
    previousRender();
    if(page==='sync'){
      const host=$('main'), panel=document.createElement('section');panel.id='setupHelp';panel.className='panel';
      const heading=document.createElement('h3');heading.textContent='Display & setup';
      const description=document.createElement('p');description.className='muted';description.textContent='Text size applies on this device only. Reopen setup for installation and backup guidance.';
      const row=document.createElement('div');row.className='setup-settings-row';
      const field=document.createElement('div'),label=document.createElement('label'),select=document.createElement('select');
      select.id='displayTextSize';label.htmlFor=select.id;label.textContent='Text size';
      for(const [value,name] of [['standard','Standard'],['large','Large'],['extra','Extra large']]){
        const option=document.createElement('option');option.value=value;option.textContent=name;select.append(option);
      }
      select.value=window.locoDexText.get();select.addEventListener('change',()=>updateTextSize(select.value));field.append(label,select);
      const button=document.createElement('button');button.type='button';button.textContent='Open setup guide';button.addEventListener('click',openGuide);
      row.append(field,button);
      panel.append(heading,description,row);
      backupReminder=document.createElement('p');backupReminder.className='backup-reminder';backupReminder.hidden=true;panel.append(backupReminder);
      const links=document.createElement('p');links.className='muted setup-links';
      for(const [label,url] of [['About LocoDex','about.html'],['Privacy policy','privacy.html'],['Terms','terms.html']]){
        if(links.childNodes.length)links.append(' · ');const a=document.createElement('a');a.href=url;a.textContent=label;a.target='_blank';a.rel='noopener';links.append(a);
      }
      panel.append(links);
      if(host.firstElementChild)host.firstElementChild.after(panel);else host.append(panel);
    }
    refresh();
  };

  async function maybeShowFirstRun(){
    // Wait for real IndexedDB hydration before deciding that this is an empty device.
    if(!await localCollectionReady)return;
    for(let attempt=0;!ready&&attempt<50;attempt++)await new Promise(r=>setTimeout(r,100));
    if(!ready || dismissed())return;
    // Recognize old profiles even when all records were deleted or cloud is disconnected.
    if(hadLocalCollection || data.roster.length || data.sightings.length || boundAccount || enabled || verifiedId)return;
    const [pending,oldPrefs]=await Promise.all([get('drivePending'),get('drivePrefs33')]);
    if(pending!==undefined || oldPrefs!=null || dismissed() || data.roster.length || data.sightings.length || boundAccount || enabled || verifiedId)return;
    if(!otherDialogOpen() && !syncing && !committing && !busy)openGuide();
  }
  maybeShowFirstRun().catch(e=>console.warn('Setup guide not opened:',e));
})();

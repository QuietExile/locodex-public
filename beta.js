'use strict';
// Beta support is deliberately local, optional and read-only. No telemetry or collection exports.
const BETA_RELEASE='4.0 Beta 1.1';
function betaBrowser(){
  const ua=navigator.userAgent;
  const match=ua.match(/(?:EdgA?|EdgiOS)\/(\d+)/)||ua.match(/(?:OPR|Opera)\/(\d+)/)||ua.match(/(?:Firefox|FxiOS)\/(\d+)/)||ua.match(/(?:Chrome|CriOS)\/(\d+)/)||ua.match(/Version\/(\d+).*Safari/);
  const family=/Edg/i.test(ua)?'Edge':/OPR|Opera/.test(ua)?'Opera':/Firefox|FxiOS/.test(ua)?'Firefox':/Chrome|CriOS/.test(ua)?'Chrome':/Safari/.test(ua)?'Safari':'Other';
  const os=/Android/.test(ua)?'Android':/iPhone|iPad|iPod/.test(ua)||(/Macintosh/.test(ua)&&navigator.maxTouchPoints>1)?'iOS/iPadOS':/Windows/.test(ua)?'Windows':/Macintosh/.test(ua)?'macOS':/Linux/.test(ua)?'Linux':'Other';
  return {family,majorVersion:match?Number(match[1]):null,os};
}
function betaSyncCategory(){
  // Never serialize raw Google errors: they may contain file IDs or names.
  if(!navigator.onLine)return 'offline';
  if(cloudStatus.startsWith('Conflict'))return 'record conflict';
  if(cloudStatus.startsWith('Sync paused')){
    if(/\b(?:401|403)\b/.test(cloudStatus))return 'authorization or permission';
    if(/\b404\b/.test(cloudStatus))return 'missing or inaccessible file';
    if(/\b429\b/.test(cloudStatus))return 'rate limit';
    if(/checksum/i.test(cloudStatus))return 'checksum mismatch';
    if(/cloud changed/i.test(cloudStatus))return 'cloud version changed';
    if(/fetch|network|offline/i.test(cloudStatus))return 'network error';
    if(/quota|storage/i.test(cloudStatus))return 'storage or quota';
    return 'sync paused (unspecified)';
  }
  if(/^(Authorization blocked|Sign-in interrupted|Sign-in failed)/.test(cloudStatus))return 'sign-in or account linking';
  if(!accountVerified||!token||Date.now()>expiry-60000)return 'not connected / reconnect needed';
  return 'connected';
}
async function buildBetaReport(){
  let storedConflicts=await get('conflicts')||[];
  let rows=activeMediaRows(data);
  return {
    reportFormat:1,app:'LocoDex',release:BETA_RELEASE,
    environment:{...betaBrowser(),layout:field?'field':'desktop',installed:matchMedia('(display-mode: standalone)').matches,online:navigator.onLine},
    sync:{configurationAvailable:!!CLIENT,accountLinked:!!boundAccount,authorized:!!accountVerified&&!!token&&Date.now()<expiry-60000,indicator:stateLabel()[0],category:betaSyncCategory(),manualTransfers:!prefs.auto,mediaStorage:prefs.mediaMode,pendingChanges:!!dirty,cloudUpdateDetected:!!cloudChanged,cloudChecked:!!checked,storedConflicts:storedConflicts.length},
    collection:{activeSightings:active(data.sightings).length,activeRosterEntries:active(data.roster).length,photos:rows.filter(({m})=>m.type?.startsWith('image/')).length,videos:rows.filter(({m})=>m.type?.startsWith('video/')).length,localOriginals:rows.filter(({m})=>localBytes(m)).length,markedUnavailable:missingCount()},
    capabilities:{indexedDB:!!globalThis.indexedDB,secureContext:globalThis.isSecureContext,geolocation:!!navigator.geolocation,serviceWorker:'serviceWorker'in navigator}
  };
}
async function showBetaReport(){
  if(!ready||syncing||checking||committing||busy)return msg('Wait for the current operation, then retry.');
  try{
    const report=await buildBetaReport(),dialog=$('viewer');
    if(dialog.open)return;
    dialog.innerHTML='<h2>Beta diagnostics</h2><p>Review this report before sharing. It contains app and browser information, counts and sync status—not your account, sighting details, locations, filenames, media, collection IDs or credentials.</p><pre id="betaReportPreview" tabindex="0"></pre><div class="row"><button type="button" class="primary" id="downloadBetaReport">Download report</button><button type="button" onclick="$(\'viewer\').close()">Close</button></div><p class="muted">Nothing is sent automatically. Attach the downloaded report only if you choose to report a problem.</p>';
    $('betaReportPreview').textContent=JSON.stringify(report,null,2);
    $('downloadBetaReport').onclick=()=>saveJson(report,'LocoDex-Beta1_1-Diagnostics.json');
    dialog.showModal();
  }catch(e){msg('Could not create diagnostics. Reload and try again; your collection has not changed.');}
}
const renderBeforeBetaSupport=render;
render=function(){
  renderBeforeBetaSupport();
  if(page!=='sync')return;
  const panel=document.createElement('div');
  panel.className='panel betaHelp';
  panel.innerHTML='<h3>Beta testing & help</h3><p class="muted">4.0 Beta 1.1 · Test real workflows and report reproducible problems. Your collection is private to your browser and connected Drive account.</p><div class="row"><a href="guide.html" target="_blank" rel="noopener">Quick start & testing</a><a href="guide.html#privacy" target="_blank" rel="noopener">Data & privacy</a><button type="button" onclick="showBetaReport()">Review diagnostics</button></div><p class="muted">Diagnostic reports are generated locally and never sent automatically. Do not share full backups or private media when reporting a bug.</p>';
  $('main').append(panel);
};

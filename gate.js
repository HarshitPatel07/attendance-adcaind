'use strict';
/* which phone and browser this is, so the help text names the right settings */
const UA = navigator.userAgent, IOS = /iPhone|iPad|iPod/.test(UA) || (/Mac/.test(UA) && navigator.maxTouchPoints > 1), ANDROID = /Android/.test(UA);
// Links opened inside WhatsApp, Instagram and similar apps often cannot use the camera or GPS.
const IN_APP = /FBAN|FBAV|Instagram|WhatsApp|; wv\)/.test(UA) || (/iPhone|iPad|iPod/.test(UA) && !/Safari\//.test(UA));
const IOS_APP = /CriOS/.test(UA) ? 'Chrome' : /FxiOS/.test(UA) ? 'Firefox' : /EdgiOS/.test(UA) ? 'Edge' : '';
function allowHelp(what, btn = 'Try again') {
  if (IN_APP) return `This page is open inside another app. Open it in ${IOS ? 'Safari' : 'Chrome'} instead: ${location.origin + location.pathname}`;
  if (IOS && IOS_APP) return `On iPhone: open Settings, then Apps, then ${IOS_APP}, and allow ${what}. Then come back and tap ${btn}.`;
  if (IOS) return `On iPhone: tap the page menu button in the address bar, open Website Settings and set ${what} to Allow. ${what === 'Location' ? 'Also open Settings, Privacy & Security, Location Services: turn it on, and set Safari Websites to While Using the App. ' : ''}Then come back and tap ${btn}.`;
  if (ANDROID) return `On Android: tap the icon beside the web address, open Permissions and allow ${what}.${what === 'Location' ? ' Also turn on Location in your phone.' : ''} Then tap ${btn}.`;
  return `Click the icon beside the web address, allow ${what}, then click ${btn}.`;
}

/* GPS gate: after login nothing can be tapped until location is on */
let gateTimer = null, gateId = 0, gateAsk = 0, gateWait = null, gateBad = 0, gateOk = false, gateDenied = false;
const GATE_OFF = 'Location is switched off';
function gate(title, text, waiting) {
  $('gateTitle').textContent = title; $('gateText').textContent = text;
  $('gateSpin').hidden = !waiting; $('gateIcon').hidden = !!waiting; $('gateBtn').hidden = !!waiting;
  $('gateBtn').textContent = 'Try again';
  $('gate').hidden = false; $('side').inert = true; document.querySelector('main').inert = true;
  if (!waiting && !$('gate').contains(document.activeElement)) $('gateBtn').focus();
}
function gateOpen() { clearTimeout(gateWait); $('gate').hidden = true; $('side').inert = false; document.querySelector('main').inert = false; }
function gateStop() { clearInterval(gateTimer); gateTimer = null; gateId++; gateAsk = 0; gateOk = false; gateOpen(); }
// A reading arrived, here or in the Time In form: location is on.
function gateGood() { gateAsk = 0; gateBad = 0; gateOk = true; gateDenied = false; if (gateTimer) gateOpen(); }
function gateStart() {
  if (gateTimer) return;
  gateTimer = setInterval(() => { if (!document.hidden) gateCheck(); }, 15000);
  gateCheck(true);
}
// asked: show the waiting screen. The regular checks run silently in the background.
function gateCheck(asked) {
  if (!navigator.geolocation) return gate(GATE_OFF, 'This browser has no location service. Please use Chrome or Safari on your phone.');
  if (!asked && (gpsStop || (gateAsk && Date.now() - gateAsk < 20000))) return;
  const id = ++gateId; gateAsk = Date.now();
  if (asked) {
    gate('Checking your location', 'Please wait. If your phone asks, tap Allow.', true);
    // iPhone sometimes never answers, for example when its question was missed. Never leave the page frozen.
    clearTimeout(gateWait);
    gateWait = setTimeout(() => { if (id === gateId && gateTimer && gateAsk) gate('Location has not answered', 'If your phone is asking, tap Allow. If not, tap Try again. ' + allowHelp('Location')); }, 10000);
  }
  // Only proves that location is on, so a quick reading is enough. The selfie takes its own exact one.
  navigator.geolocation.getCurrentPosition(gateGood, e => {
    if (id !== gateId || !gateTimer) return;         // an old question, answered late
    gateAsk = 0;
    if (e.code === 1) { gateDenied = true; return gate('Location is not allowed', 'Location is compulsory for attendance. ' + allowHelp('Location')); }
    // One failed reading indoors is normal: block only when it keeps failing.
    gateBad = gateBad || Date.now();
    if (!gateOk || Date.now() - gateBad > 45000) gate(GATE_OFF, 'Location is compulsory for attendance. Turn on Location in your phone, then tap Try again. ' + (IOS ? 'On iPhone: Settings, Privacy & Security, Location Services.' : ''));
  }, { enableHighAccuracy: false, maximumAge: 60000, timeout: 15000 });
}
$('gateBtn').onclick = () => {
  // After "Don't Allow", iPhone asks again only when the page is opened again. A form in progress is not thrown away.
  if (IOS && gateDenied && ['entry', 'camera', 'preview'].every(s => $(s).hidden)) return location.reload();
  gateCheck(true);
};
$('gateOut').onclick = () => busy($('gateOut'), logOut);
document.addEventListener('visibilitychange', () => { if (!document.hidden && gateTimer) { gateAsk = 0; gateBad = 0; gateCheck(!$('gate').hidden); } });
if (navigator.permissions) try { navigator.permissions.query({ name: 'geolocation' }).then(p => { p.onchange = () => { if (gateTimer && p.state !== 'prompt') gateCheck(!$('gate').hidden); }; }).catch(() => {}); } catch (e) { /* older browser */ }

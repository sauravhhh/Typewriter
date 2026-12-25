'use strict';
const $ = id => document.getElementById(id);
const editor = $('editor'), titleInput = $('titleInput'), paper = $('paper');
const LS = { text:'typewriter-text', title:'typewriter-title', goal:'typewriter-goal', theme:'typewriter-theme', sound:'typewriter-sound' };
const themes = [['sepia','Sepia'],['white','White'],['dark','Dark']];
let soundOn = localStorage.getItem(LS.sound) !== 'off';
let themeIdx = Math.max(0, themes.findIndex(t => t[0] === localStorage.getItem(LS.theme)));
let sessionStart = null, sessionWords = 0, toastTimer = null;

/* ---------- restore ---------- */
editor.value = localStorage.getItem(LS.text) || '';
titleInput.value = localStorage.getItem(LS.title) || '';
if (localStorage.getItem(LS.goal)) $('goalSelect').value = localStorage.getItem(LS.goal);
applyTheme(); applySoundBtn(); updateStats();

/* ---------- stats + autosave ---------- */
function words(t){ const m = t.trim().match(/\S+/g); return m ? m.length : 0; }
function updateStats(){
  const t = editor.value, w = words(t);
  $('wordCount').textContent = w.toLocaleString('en-IN');
  $('charCount').textContent = t.length.toLocaleString('en-IN');
  $('lineCount').textContent = t ? t.split('\n').length : 1;
  $('readTime').textContent = w ? Math.max(1, Math.round(w/200)) + ' min' : '0 min';
  const goal = +$('goalSelect').value;
  const pct = Math.min(100, goal ? Math.round(w/goal*100) : 0);
  $('goalFill').style.width = pct + '%';
  $('goalPct').textContent = pct + '%';
  if (sessionStart){
    const mins = (Date.now()-sessionStart)/60000;
    $('wpm').textContent = mins > 0.08 ? Math.round(sessionWords/mins) : 0;
  }
}
let saveTimer = null;
function queueSave(){
  $('savedNote').textContent = 'Saving…';
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    localStorage.setItem(LS.text, editor.value);
    localStorage.setItem(LS.title, titleInput.value);
    const d = new Date();
    $('savedNote').textContent = 'Saved ' + d.toLocaleTimeString([], {hour:'numeric', minute:'2-digit'});
  }, 450);
}
editor.addEventListener('input', () => {
  if (!sessionStart) sessionStart = Date.now();
  sessionWords = words(editor.value);
  updateStats(); queueSave();
});
titleInput.addEventListener('input', queueSave);
$('goalSelect').addEventListener('change', e => { localStorage.setItem(LS.goal, e.target.value); updateStats(); });
setInterval(updateStats, 5000);

/* ---------- typewriter sound (synthesised, no audio files) ---------- */
let actx = null;
function audio(){
  if (!actx) actx = new (window.AudioContext || window.webkitAudioContext)();
  if (actx.state === 'suspended') actx.resume();
  return actx;
}
function noiseBurst(dur, freq, gain, type='bandpass'){
  const ctx = audio(), t = ctx.currentTime;
  const len = Math.max(1, ctx.sampleRate * dur);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i=0;i<len;i++) d[i] = (Math.random()*2-1) * (1 - i/len);
  const src = ctx.createBufferSource(); src.buffer = buf;
  const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = 1.1;
  const g = ctx.createGain();
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f).connect(g).connect(ctx.destination); src.start();
}
function clack(){ if(!soundOn) return; noiseBurst(0.055, 1800 + Math.random()*900, 0.20); noiseBurst(0.03, 420, 0.10, 'lowpass'); }
function thock(){ if(!soundOn) return; noiseBurst(0.07, 300, 0.16, 'lowpass'); }
function ding(){
  if(!soundOn) return;
  const ctx = audio(), t = ctx.currentTime;
  noiseBurst(0.28, 900, 0.05);
  [2093, 2637].forEach((fr,i)=>{
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type='sine'; o.frequency.value = fr;
    g.gain.setValueAtTime(i?0.015:0.05, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.7);
    o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + 0.72);
  });
}

/* ---------- keyboard visual ---------- */
const rows = ['1234567890','qwertyuiop','asdfghjkl','zxcvbnm'];
const kb = $('keyboard'), keyEls = {};
rows.forEach(r => {
  const row = document.createElement('div'); row.className = 'key-row';
  [...r].forEach(ch => {
    const k = document.createElement('span');
    k.className = 'key'; k.textContent = ch; row.appendChild(k); keyEls[ch] = k;
  });
  kb.appendChild(row);
});
const spaceRow = document.createElement('div'); spaceRow.className = 'key-row';
const spaceKey = document.createElement('span');
spaceKey.className = 'key wide'; spaceKey.textContent = 'space';
spaceRow.appendChild(spaceKey); kb.appendChild(spaceRow); keyEls[' '] = spaceKey;

editor.addEventListener('keydown', e => {
  const k = e.key.toLowerCase();
  if (keyEls[k]){ keyEls[k].classList.add('hit'); setTimeout(()=>keyEls[k].classList.remove('hit'), 90); }
  if (e.key === 'Enter'){
    ding();
    paper.classList.remove('returning'); void paper.offsetWidth; paper.classList.add('returning');
  } else if (e.key === ' ' || e.key === 'Backspace') thock();
  else if (e.key.length === 1) clack();
});

/* ---------- toolbar ---------- */
function applySoundBtn(){
  $('soundBtn').textContent = soundOn ? 'Sound on' : 'Sound off';
  $('soundBtn').setAttribute('aria-pressed', String(soundOn));
}
$('soundBtn').addEventListener('click', () => {
  soundOn = !soundOn; localStorage.setItem(LS.sound, soundOn ? 'on' : 'off'); applySoundBtn();
  if (soundOn) clack();
  editor.focus();
});
function applyTheme(){
  document.body.dataset.theme = themes[themeIdx][0];
  $('themeBtn').textContent = themes[themeIdx][1];
}
$('themeBtn').addEventListener('click', () => {
  themeIdx = (themeIdx + 1) % themes.length;
  localStorage.setItem(LS.theme, themes[themeIdx][0]); applyTheme(); editor.focus();
});
$('focusBtn').addEventListener('click', () => {
  document.body.classList.add('focus'); $('exitFocus').hidden = false;
  if (document.documentElement.requestFullscreen) document.documentElement.requestFullscreen().catch(()=>{});
  editor.focus();
});
function exitFocus(){
  document.body.classList.remove('focus'); $('exitFocus').hidden = true;
  if (document.fullscreenElement) document.exitFullscreen().catch(()=>{});
  editor.focus();
}
$('exitFocus').addEventListener('click', exitFocus);
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && document.body.classList.contains('focus')) exitFocus();
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's'){ e.preventDefault(); downloadTxt(); }
});

/* ---------- export menu ---------- */
const menu = $('exportMenu'), exportBtn = $('exportBtn');
exportBtn.addEventListener('click', e => {
  e.stopPropagation();
  const open = menu.hidden;
  menu.hidden = !open; exportBtn.setAttribute('aria-expanded', String(open));
});
document.addEventListener('click', () => { menu.hidden = true; exportBtn.setAttribute('aria-expanded','false'); });
menu.addEventListener('click', e => {
  const a = e.target.dataset && e.target.dataset.action;
  if (!a) return;
  menu.hidden = true;
  if (a === 'txt') downloadTxt();
  else if (a === 'copy') copyText();
  else if (a === 'print') window.print();
  else if (a === 'open') $('fileInput').click();
  else if (a === 'clear'){
    if (!editor.value || confirm('Clear the whole page? This cannot be undone.')){
      editor.value = ''; titleInput.value = ''; sessionStart = null; sessionWords = 0;
      $('wpm').textContent = '0'; updateStats(); queueSave(); toast('Page cleared');
    }
  }
});
function docName(){
  const t = (titleInput.value || 'untitled').trim().toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
  return (t || 'untitled') + '.txt';
}
function fullText(){
  const t = titleInput.value.trim();
  return (t ? t + '\n\n' : '') + editor.value;
}
function downloadTxt(){
  const blob = new Blob([fullText()], {type:'text/plain;charset=utf-8'});
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = docName(); a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href), 2000);
  toast('Downloaded ' + docName());
}
async function copyText(){
  try { await navigator.clipboard.writeText(fullText()); toast('Copied'); }
  catch { editor.select(); document.execCommand('copy'); toast('Copied'); }
}
$('fileInput').addEventListener('change', e => {
  const f = e.target.files[0]; if (!f) return;
  f.text().then(t => {
    editor.value = t;
    if (!titleInput.value) titleInput.value = f.name.replace(/\.txt$/i,'');
    sessionStart = null; updateStats(); queueSave(); toast('Opened ' + f.name);
  });
  e.target.value = '';
});
function toast(msg){
  const el = $('toast'); el.textContent = msg; el.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(()=>el.classList.remove('show'), 2200);
}
editor.focus();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(()=>{});

let _oc = 1;
export function newOrderId() {
  const d = new Date();
  const hh = String(d.getHours()).padStart(2, "0");
  const mm = String(d.getMinutes()).padStart(2, "0");
  return `ARM-${hh}${mm}-${String(_oc++).padStart(3, "0")}`;
}

// PERSISTENT AUDIO CONTEXT
let _ac = null;
function getAC() {
  if (!_ac) {
    _ac = new (window.AudioContext || window.webkitAudioContext)();
  }
  // Always try to resume in case the browser suspended it
  if (_ac.state === 'suspended') _ac.resume();
  return _ac;
}

export function unlockAudio() {
  try {
    const ac = getAC();
    const o = ac.createOscillator(), g = ac.createGain();
    o.connect(g); g.connect(ac.destination);
    g.gain.value = 0.0001; o.start(); o.stop(ac.currentTime + 0.01);
  } catch (_) {}
}

export function beep(freq = 880, dur = 0.2) {
  try {
    const ac = getAC();
    // Re-check state before playing
    if (ac.state === 'suspended') {
       ac.resume().then(() => _doBeep(ac, freq, dur));
    } else {
       _doBeep(ac, freq, dur);
    }
  } catch (_) { }
}

function _doBeep(ac, freq, dur) {
  const o = ac.createOscillator(), g = ac.createGain();
  o.connect(g); g.connect(ac.destination);
  o.frequency.value = freq;
  g.gain.setValueAtTime(0.8, ac.currentTime);
  g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + dur);
  o.start(); o.stop(ac.currentTime + dur);
}

export function playChime() {
  beep(950, 0.25);
  setTimeout(() => beep(950, 0.25), 300);
}

export function formatDateKey(ts) {
  const d = new Date(ts);
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
}

export function formatDateDisplay(key) {
  const [y, m, d] = key.split("-");
  const mos = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
  return `${d} ${mos[parseInt(m)-1]} ${y}`;
}

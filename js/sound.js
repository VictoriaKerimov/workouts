// The dings near the end of a timer. Phones only allow sound that a tap got ready, so ready() runs on every tap during a workout.
// iPhones can stop the sound when the app was in the background or the screen was locked, and may still call it "running".
// So a player that was away or whose clock stands still is thrown out, and the next tap makes a new one.
let audio = null, away = false, seen = null;

/* Has the player's own clock moved since the last look? */
function stuck() {
  const now = performance.now(), last = seen;
  if (last && last.audio === audio && now - last.at < 400) return false;
  seen = { audio, at: now, time: audio.currentTime, running: audio.state === 'running' };
  return !!last && last.audio === audio && last.running && seen.running && seen.time - last.time < 0.05;
}
/* Best called from a tap: that is when a phone lets sound start. */
export function ready() {
  const Audio = window.AudioContext || window.webkitAudioContext;
  if (!Audio) return;
  try {
    if (audio && (away || audio.state === 'closed' || stuck())) { audio.close().catch(() => {}); audio = null; }
    away = false;
    audio ||= new Audio();
    if (audio.state !== 'running') audio.resume().catch(() => {});
  } catch { audio = null; }
}
/* The app went to the background, or came back. Coming back tries to start the sound again without a tap. */
export function shown(visible) {
  if (!audio) return;
  if (!visible) { away = true; return; }
  audio.suspend().then(() => audio.resume()).catch(() => {});
}
/* One short ding, or a higher, longer one when the time is up. */
function play(last) {
  const note = audio.createOscillator(), volume = audio.createGain(), at = audio.currentTime, long = last ? 0.9 : 0.3;
  note.frequency.value = last ? 1319 : 880;
  volume.gain.setValueAtTime(0.0001, at);
  volume.gain.exponentialRampToValueAtTime(0.6, at + 0.01);
  volume.gain.exponentialRampToValueAtTime(0.0001, at + long);
  note.connect(volume).connect(audio.destination);
  note.start(at);
  note.stop(at + long + 0.05);
}
export function ding(last) {
  if (!audio) ready();
  if (!audio) return;
  if (audio.state === 'running') { play(last); return; }
  /* A ding that comes much too late is worse than none. */
  const asked = performance.now();
  audio.resume().then(() => { if (performance.now() - asked < 700) play(last); }).catch(() => {});
}

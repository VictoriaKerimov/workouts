// The dings near the end of a timer. Phones only allow sound that a tap got ready, so ready() runs when a timer starts.
let audio = null;

export function ready() {
  const Audio = window.AudioContext || window.webkitAudioContext;
  if (!Audio) return null;
  try {
    audio ||= new Audio();
    if (audio.state !== 'running') audio.resume();
  } catch { audio = null; }
  return audio;
}
/* One short ding, or a higher, longer one when the time is up. */
export function ding(last) {
  const a = ready();
  if (!a) return;
  const note = a.createOscillator(), volume = a.createGain(), at = a.currentTime, long = last ? 0.9 : 0.3;
  note.frequency.value = last ? 1319 : 880;
  volume.gain.setValueAtTime(0.0001, at);
  volume.gain.exponentialRampToValueAtTime(0.3, at + 0.01);
  volume.gain.exponentialRampToValueAtTime(0.0001, at + long);
  note.connect(volume).connect(a.destination);
  note.start(at);
  note.stop(at + long + 0.05);
}

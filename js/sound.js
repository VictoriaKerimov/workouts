// The two-note chime near the end of a rest. Phones only allow sound that a tap got ready, so ready() runs when a rest starts.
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
export function chime() {
  const a = ready();
  if (!a) return;
  [[784, 0], [1047, 0.22]].forEach(([pitch, delay]) => {
    const note = a.createOscillator(), volume = a.createGain(), at = a.currentTime + delay;
    note.frequency.value = pitch;
    volume.gain.setValueAtTime(0.0001, at);
    volume.gain.exponentialRampToValueAtTime(0.25, at + 0.02);
    volume.gain.exponentialRampToValueAtTime(0.0001, at + 0.9);
    note.connect(volume).connect(a.destination);
    note.start(at);
    note.stop(at + 1);
  });
}

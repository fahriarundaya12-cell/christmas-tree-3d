// Gentle Web Audio API Music-Box Christmas Carol ("We Wish You a Merry Christmas" + "Silent Night" motif)
const NOTE_FREQ = {
  C4: 261.63, D4: 293.66, E4: 329.63, F4: 349.23, G4: 392.0, A4: 440.0, B4: 493.88,
  C5: 523.25, D5: 587.33, E5: 659.25, F5: 698.46, G5: 783.99, A5: 880.0,
};

// [note, beats]
const MELODY = [
  ['G4', 1], ['C5', 1], ['C5', 0.5], ['D5', 0.5], ['C5', 0.5], ['B4', 0.5],
  ['A4', 1], ['A4', 1], ['A4', 1],
  ['D5', 1], ['D5', 0.5], ['E5', 0.5], ['D5', 0.5], ['C5', 0.5],
  ['B4', 1], ['G4', 1], ['G4', 1],
  ['E5', 1], ['E5', 0.5], ['F5', 0.5], ['E5', 0.5], ['D5', 0.5],
  ['C5', 1], ['A4', 1], ['G4', 0.5], ['G4', 0.5],
  ['A4', 1], ['D5', 1], ['B4', 1],
  ['C5', 2.5], [null, 0.5],
  // Soft "Silent Night" phrase
  ['G4', 1.5], ['A4', 0.5], ['G4', 1], ['E4', 2.5], [null, 0.5],
  ['G4', 1.5], ['A4', 0.5], ['G4', 1], ['E4', 2.5], [null, 0.5],
  ['D5', 2], ['D5', 1], ['B4', 2.5], [null, 0.5],
  ['C5', 2], ['C5', 1], ['G4', 2.5], [null, 0.5],
];

export class ChristmasAudio {
  constructor() {
    this.ctx = null;
    this.playing = false;
    this.timerId = null;
    this.stepIndex = 0;
  }

  toggle() {
    if (this.playing) {
      this.stop();
      return false;
    }
    this.start();
    return true;
  }

  start() {
    if (this.playing) return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }

    this.playing = true;
    this._scheduleNext();
  }

  stop() {
    this.playing = false;
    if (this.timerId) {
      clearTimeout(this.timerId);
      this.timerId = null;
    }
  }

  _playChime(freq, durationSec) {
    if (!this.ctx || !freq) return;
    const now = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    const overtone = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const overtoneGain = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);

    overtone.type = 'triangle';
    overtone.frequency.setValueAtTime(freq * 2, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.11, now + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + Math.max(0.45, durationSec * 1.4));

    overtoneGain.gain.setValueAtTime(0.0001, now);
    overtoneGain.gain.exponentialRampToValueAtTime(0.028, now + 0.02);
    overtoneGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.35);

    osc.connect(gain);
    overtone.connect(overtoneGain);
    overtoneGain.connect(gain);
    gain.connect(this.ctx.destination);

    osc.start(now);
    overtone.start(now);
    osc.stop(now + Math.max(0.5, durationSec * 1.5));
    overtone.stop(now + 0.4);
  }

  _scheduleNext() {
    if (!this.playing) return;
    const [note, beats] = MELODY[this.stepIndex % MELODY.length];
    const beatMs = 430;
    const durMs = beats * beatMs;

    if (note && NOTE_FREQ[note]) {
      this._playChime(NOTE_FREQ[note], durMs / 1000);
    }

    this.stepIndex = (this.stepIndex + 1) % MELODY.length;
    this.timerId = setTimeout(() => this._scheduleNext(), durMs);
  }
}

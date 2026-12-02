// Bramblewick Garden — audio.js
// Every sound is synthesized with WebAudio: no audio files, nothing loaded.
// The context is created on the first user gesture (browsers block audio
// before one). A soft pentatonic music loop keeps the garden company; it is
// built from the same tiny tone helper as the effects, and M mutes everything.

const PENTATONIC = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5];

export function createAudio() {
  let context = null;
  let master = null;
  let musicGain = null;
  let muted = false;
  let musicTimer = null;
  let musicStep = 0;

  /** Call from any user gesture; creating the context earlier is refused by the browser. */
  function ensure() {
    if (context !== null) {
      if (context.state === 'suspended') context.resume();
      return;
    }
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return;
    context = new AudioContext();
    master = context.createGain();
    master.gain.value = 0.4;
    master.connect(context.destination);
    musicGain = context.createGain();
    musicGain.gain.value = 0.12;
    musicGain.connect(master);
  }

  function tone({ type, from, to, duration, volume, delay = 0, dest = null }) {
    if (context === null || muted) return;
    const start = context.currentTime + delay;
    const osc = context.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(from, start);
    if (to !== from) osc.frequency.exponentialRampToValueAtTime(Math.max(1, to), start + duration);
    const gain = context.createGain();
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(volume, start + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    osc.connect(gain);
    gain.connect(dest ?? master);
    osc.start(start);
    osc.stop(start + duration + 0.05);
  }

  function noise({ duration, volume, frequency, delay = 0 }) {
    if (context === null || muted) return;
    const start = context.currentTime + delay;
    const length = Math.max(1, Math.floor(context.sampleRate * duration));
    const buffer = context.createBuffer(1, length, context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let index = 0; index < length; index += 1) {
      data[index] = (Math.random() * 2 - 1) * (1 - index / length);
    }
    const source = context.createBufferSource();
    source.buffer = buffer;
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = frequency;
    const gain = context.createGain();
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    source.start(start);
  }

  /** One gentle pluck of the music loop, a pentatonic step up or down. */
  function musicNote() {
    if (context === null || muted) return;
    musicStep += Math.random() < 0.5 ? 1 : -1;
    if (musicStep < 0) musicStep = 0;
    if (musicStep >= PENTATONIC.length) musicStep = PENTATONIC.length - 1;
    tone({ type: 'sine', from: PENTATONIC[musicStep], to: PENTATONIC[musicStep], duration: 0.9, volume: 0.5, dest: musicGain });
    if (Math.random() < 0.25) {
      tone({ type: 'sine', from: PENTATONIC[0] / 2, to: PENTATONIC[0] / 2, duration: 1.4, volume: 0.35, dest: musicGain });
    }
  }

  return {
    ensure,
    /** Start the garden's music loop; safe to call twice. */
    startMusic() {
      if (context === null || musicTimer !== null) return;
      musicTimer = window.setInterval(musicNote, 520);
    },
    stopMusic() {
      if (musicTimer !== null) {
        window.clearInterval(musicTimer);
        musicTimer = null;
      }
    },
    /** Hoe hitting soil: a short low thud. */
    dig() {
      noise({ duration: 0.12, volume: 0.5, frequency: 500 });
      tone({ type: 'sine', from: 140, to: 70, duration: 0.12, volume: 0.4 });
    },
    /** A seed going in: a soft pop. */
    plant() {
      tone({ type: 'sine', from: 420, to: 640, duration: 0.12, volume: 0.45 });
    },
    /** Watering: filtered noise like a sprinkle, twice. */
    water() {
      noise({ duration: 0.28, volume: 0.4, frequency: 2400 });
      noise({ duration: 0.2, volume: 0.3, frequency: 3000, delay: 0.12 });
    },
    /** Harvest: a bright two-note chime, higher the bigger the haul. */
    harvest(count) {
      const base = 660 * Math.pow(1.059463, Math.min(count, 12) - 1);
      tone({ type: 'triangle', from: base, to: base, duration: 0.14, volume: 0.45 });
      tone({ type: 'triangle', from: base * 1.5, to: base * 1.5, duration: 0.24, volume: 0.4, delay: 0.08 });
    },
    /** Coins: a little clink. */
    coin() {
      tone({ type: 'sine', from: 1320, to: 1760, duration: 0.1, volume: 0.3 });
    },
    /** Weed pulled: a quick rustle. */
    weed() {
      noise({ duration: 0.16, volume: 0.35, frequency: 1200 });
    },
    /** Refilling the can at the pond: a glug. */
    refill() {
      tone({ type: 'sine', from: 300, to: 520, duration: 0.18, volume: 0.4 });
      tone({ type: 'sine', from: 380, to: 640, duration: 0.18, volume: 0.35, delay: 0.12 });
    },
    /** A dry plot, an empty can, a failed action: a dull buzz. */
    denied() {
      tone({ type: 'square', from: 180, to: 140, duration: 0.14, volume: 0.18 });
    },
    /** Morning: the day's jingle, three rising notes. */
    morning() {
      tone({ type: 'triangle', from: 523, to: 523, duration: 0.16, volume: 0.4 });
      tone({ type: 'triangle', from: 659, to: 659, duration: 0.16, volume: 0.4, delay: 0.12 });
      tone({ type: 'triangle', from: 784, to: 784, duration: 0.3, volume: 0.45, delay: 0.24 });
    },
    /** Season complete: a warm little fanfare. */
    season() {
      [523, 659, 784, 1046].forEach((freq, i) => {
        tone({ type: 'triangle', from: freq, to: freq, duration: 0.22, volume: 0.4, delay: i * 0.13 });
      });
    },
    toggleMute() {
      muted = !muted;
      if (master !== null) master.gain.value = muted ? 0 : 0.4;
      return muted;
    },
  };
}

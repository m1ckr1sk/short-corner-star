export class AudioManager {
  constructor() {
    this.context = null;
    this.masterGain = null;
    this.crowdGain = null;
    this.ambienceStarted = false;
    this.available = true;
    this.noiseBuffer = null;
  }

  async init() {
    if (this.context || !this.available) {
      return this.context;
    }

    try {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass) {
        throw new Error('Web Audio API unavailable');
      }

      this.context = new AudioContextClass();
      this.masterGain = this.context.createGain();
      this.masterGain.gain.value = 0.72;
      this.masterGain.connect(this.context.destination);

      this.crowdGain = this.context.createGain();
      this.crowdGain.gain.value = 0.18;
      this.crowdGain.connect(this.masterGain);

      this.noiseBuffer = this.createNoiseBuffer(2);
      this.crowdAmbience();
      return this.context;
    } catch (error) {
      this.available = false;
      console.warn('Audio init failed', error);
      throw error;
    }
  }

  async resume() {
    try {
      if (!this.context) {
        await this.init();
      }
      if (this.context?.state === 'suspended') {
        await this.context.resume();
      }
    } catch (error) {
      console.warn('Audio resume failed', error);
      throw error;
    }
  }

  createNoiseBuffer(seconds = 1) {
    const sampleRate = this.context.sampleRate;
    const buffer = this.context.createBuffer(1, sampleRate * seconds, sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i += 1) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / data.length * 0.18);
    }
    return buffer;
  }

  createNoiseSource() {
    const source = this.context.createBufferSource();
    source.buffer = this.noiseBuffer || this.createNoiseBuffer(2);
    source.loop = true;
    return source;
  }

  safePlay(callback) {
    try {
      if (!this.context || !this.available) {
        return;
      }
      callback();
    } catch (error) {
      console.warn('Audio playback issue', error);
    }
  }

  playWhistle() {
    this.safePlay(() => {
      const now = this.context.currentTime;
      const osc = this.context.createOscillator();
      const gain = this.context.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(2800, now);
      osc.frequency.exponentialRampToValueAtTime(2600, now + 0.4);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(0.16, now + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.4);
      osc.connect(gain).connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.42);
    });
  }

  playBallHit() {
    this.safePlay(() => {
      const now = this.context.currentTime;
      const source = this.context.createBufferSource();
      source.buffer = this.createNoiseBuffer(0.08);
      const filter = this.context.createBiquadFilter();
      filter.type = 'highpass';
      filter.frequency.value = 1000;
      const gain = this.context.createGain();
      gain.gain.setValueAtTime(0.23, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.05);
      source.connect(filter).connect(gain).connect(this.masterGain);
      source.start(now);
      source.stop(now + 0.06);
    });
  }

  playGoal() {
    this.safePlay(() => {
      const notes = [440, 554, 659, 880];
      const now = this.context.currentTime;
      notes.forEach((note, index) => {
        const osc = this.context.createOscillator();
        const gain = this.context.createGain();
        const start = now + index * 0.12;
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(note, start);
        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.linearRampToValueAtTime(0.11, start + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.36);
        osc.connect(gain).connect(this.masterGain);
        osc.start(start);
        osc.stop(start + 0.4);
      });
      this.crowdCheer(1.1);
    });
  }

  playSave() {
    this.safePlay(() => {
      const now = this.context.currentTime;
      const osc = this.context.createOscillator();
      const gain = this.context.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(120, now);
      osc.frequency.exponentialRampToValueAtTime(40, now + 0.3);
      gain.gain.setValueAtTime(0.22, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.3);
      osc.connect(gain).connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.33);
      this.crowdCheer(0.8);
    });
  }

  playMiss() {
    this.safePlay(() => {
      const now = this.context.currentTime;
      const source = this.context.createBufferSource();
      source.buffer = this.createNoiseBuffer(0.3);
      const filter = this.context.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 650;
      filter.Q.value = 0.8;
      const gain = this.context.createGain();
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.18, now + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);
      source.connect(filter).connect(gain).connect(this.masterGain);
      source.start(now);
      source.stop(now + 0.24);
    });
  }

  crowdAmbience() {
    this.safePlay(() => {
      if (this.ambienceStarted) {
        return;
      }

      const bands = [220, 520, 1200];
      bands.forEach((frequency, index) => {
        const source = this.createNoiseSource();
        const filter = this.context.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.value = frequency;
        filter.Q.value = 0.5 + index * 0.4;
        const gain = this.context.createGain();
        gain.gain.value = 0.03 + index * 0.015;
        source.connect(filter).connect(gain).connect(this.crowdGain);
        source.start();
      });

      this.ambienceStarted = true;
    });
  }

  setCrowdVolume(value) {
    this.safePlay(() => {
      const now = this.context.currentTime;
      const target = Math.max(0, Math.min(1, value)) * 0.36;
      this.crowdGain.gain.cancelScheduledValues(now);
      this.crowdGain.gain.linearRampToValueAtTime(target, now + 0.12);
    });
  }

  crowdCheer(intensity = 1) {
    this.safePlay(() => {
      const now = this.context.currentTime;
      const boost = Math.max(0.05, Math.min(1.2, intensity)) * 0.32;
      const base = this.crowdGain.gain.value;
      this.crowdGain.gain.cancelScheduledValues(now);
      this.crowdGain.gain.setValueAtTime(base, now);
      this.crowdGain.gain.linearRampToValueAtTime(base + boost, now + 0.1);
      this.crowdGain.gain.linearRampToValueAtTime(base, now + 1.2);
    });
  }
}

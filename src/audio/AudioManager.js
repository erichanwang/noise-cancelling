/**
 * AudioManager — handles microphone access, device enumeration,
 * and audio data capture via Web Audio API.
 */

let instance = null;

export class AudioManager {
  constructor() {
    if (instance) return instance;
    this.audioContext = null;
    this.stream = null;
    this.source = null;
    this.analyser = null;
    this.isRunning = false;
    this.devices = { inputs: [], outputs: [] };
    instance = this;
  }

  static getInstance() {
    if (!instance) instance = new AudioManager();
    return instance;
  }

  async requestPermission() {
    try {
      const s = await navigator.mediaDevices.getUserMedia({ audio: true });
      s.getTracks().forEach(t => t.stop());
      return true;
    } catch {
      return false;
    }
  }

  async enumerateDevices() {
    try {
      await this.requestPermission();
      const all = await navigator.mediaDevices.enumerateDevices();
      this.devices.inputs = all.filter(d => d.kind === 'audioinput');
      this.devices.outputs = all.filter(d => d.kind === 'audiooutput');
      return this.devices;
    } catch {
      return this.devices;
    }
  }

  async start(inputDeviceId) {
    if (this.isRunning) await this.stop();

    this.audioContext = new (window.AudioContext || window.webkitAudioContext)({
      sampleRate: 44100,
    });

    const constraints = { audio: true };
    if (inputDeviceId) {
      constraints.audio = { deviceId: { exact: inputDeviceId } };
    }

    this.stream = await navigator.mediaDevices.getUserMedia(constraints);
    this.source = this.audioContext.createMediaStreamSource(this.stream);
    this.analyser = this.audioContext.createAnalyser();
    this.analyser.fftSize = 1024;
    this.analyser.smoothingTimeConstant = 0.8;
    this.source.connect(this.analyser);
    this.isRunning = true;
    return true;
  }

  getTimeDomainData() {
    if (!this.analyser) return new Float32Array(0);
    const buf = new Float32Array(this.analyser.frequencyBinCount);
    this.analyser.getFloatTimeDomainData(buf);
    return buf;
  }

  getFrequencyData() {
    if (!this.analyser) return new Uint8Array(0);
    const buf = new Uint8Array(this.analyser.frequencyBinCount);
    this.analyser.getByteFrequencyData(buf);
    return buf;
  }

  getSampleRate() {
    return this.audioContext?.sampleRate || 44100;
  }

  getFftSize() {
    return this.analyser?.fftSize || 1024;
  }

  async stop() {
    if (this.stream) {
      this.stream.getTracks().forEach(t => t.stop());
      this.stream = null;
    }
    if (this.audioContext) {
      await this.audioContext.close();
      this.audioContext = null;
    }
    this.source = null;
    this.analyser = null;
    this.isRunning = false;
  }

  static async checkMicPermission() {
    try {
      const s = await navigator.mediaDevices.getUserMedia({ audio: true });
      s.getTracks().forEach(t => t.stop());
      return 'granted';
    } catch {
      return 'denied';
    }
  }
}

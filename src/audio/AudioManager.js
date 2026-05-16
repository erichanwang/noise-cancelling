/**
 * AudioManager — handles microphone access, device enumeration,
 * audio data capture via Web Audio API, and audio output for
 * the corrected (cancelled) signal.
 */

let instance = null;

export class AudioManager {
  constructor() {
    if (instance) return instance;
    this.audioContext = null;
    this.stream = null;
    this.source = null;
    this.analyser = null;
    this.processor = null;
    this.outputGain = null;
    this.isRunning = false;
    this.devices = { inputs: [], outputs: [] };
    this.processingCallback = null;
    this.outputEnabled = false;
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

    // Create output gain node (muted by default until user enables output)
    this.outputGain = this.audioContext.createGain();
    this.outputGain.gain.value = 0;
    this.outputGain.connect(this.audioContext.destination);

    this.source.connect(this.analyser);
    this.isRunning = true;
    return true;
  }

  /**
   * Enable real-time audio output through a ScriptProcessorNode.
   * @param {Function} callback - receives (inputSample, inputArray, channelIndex) => outputSample
   *   Called for each sample. Return the sample to output (the residual/cancelled signal).
   */
  enableOutput(callback) {
    if (!this.audioContext || !this.isRunning) return false;
    if (this.processor) this.disableOutput();

    this.processingCallback = callback;

    // Use ScriptProcessorNode for real-time processing
    // bufferSize 256 = ~5.8ms latency at 44.1kHz
    this.processor = this.audioContext.createScriptProcessor(256, 1, 1);

    const self = this;
    this.processor.onaudioprocess = function (event) {
      if (!self.processingCallback || !self.outputEnabled) {
        // Passthrough silence when disabled
        const outBuf = event.outputBuffer.getChannelData(0);
        outBuf.fill(0);
        return;
      }
      const inBuf = event.inputBuffer.getChannelData(0);
      const outBuf = event.outputBuffer.getChannelData(0);
      for (let i = 0; i < inBuf.length; i++) {
        outBuf[i] = self.processingCallback(inBuf[i], inBuf, i);
      }
    };

    // Connect: source → processor → outputGain → destination
    this.source.connect(this.processor);
    this.processor.connect(this.outputGain);
    return true;
  }

  disableOutput() {
    if (this.processor) {
      try { this.processor.disconnect(); } catch (e) { /* ignore */ }
      this.processor.onaudioprocess = null;
      this.processor = null;
    }
    this.outputEnabled = false;
    this.processingCallback = null;
  }

  /** Set output volume (0-1) to enable/disable hearing the corrected signal */
  setOutputVolume(vol) {
    if (this.outputGain && this.audioContext) {
      this.outputGain.gain.setTargetAtTime(
        Math.max(0, Math.min(1, vol)),
        this.audioContext.currentTime,
        0.02
      );
    }
    this.outputEnabled = vol > 0;
  }

  isOutputEnabled() {
    return this.outputEnabled;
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

  getAudioContext() {
    return this.audioContext;
  }

  async stop() {
    this.disableOutput();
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
    this.outputGain = null;
    this.processor = null;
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

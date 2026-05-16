import { useRef, useState, useCallback, useEffect } from 'react';
import { CancellationEngine } from '../ode/solver';
import { AudioManager } from '../audio/AudioManager';

const BUFFER_SIZE = 250;

export function useCancellationLoop(mode, strength, waveType, freq, micActive, inputDeviceId, outputEnabled) {
  const engineRef = useRef(null);
  const buffersRef = useRef({ input: [], cancel: [], residual: [], time: [], ode: [] });
  const rafRef = useRef(null);
  const runningRef = useRef(false);
  const [, forceUpdate] = useState(0);

  // Initialize engine once
  if (!engineRef.current) {
    engineRef.current = new CancellationEngine(mode, strength);
  }

  // Reset engine when params change
  useEffect(() => {
    engineRef.current.reset(mode, strength);
    const buf = buffersRef.current;
    buf.input = [];
    buf.cancel = [];
    buf.residual = [];
    buf.time = [];
    buf.ode = [];
    const engine = engineRef.current;
    engine.reset(mode, strength);
    for (let i = 0; i < BUFFER_SIZE; i++) {
      const result = engine.step(waveType, freq);
      buf.input.push(result.input);
      buf.cancel.push(result.cancel);
      buf.residual.push(result.residual);
      buf.ode.push(result.y);
      buf.time.push(result.x);
    }
    forceUpdate(n => n + 1);
  }, [mode, strength, waveType, freq, micActive, inputDeviceId]);

  // Wire up audio output when mic is active and output is enabled
  // Uses a SEPARATE engine instance to avoid sharing state with the visualization engine
  const outputEngineRef = useRef(null);
  useEffect(() => {
    const audio = AudioManager.getInstance();
    if (micActive && outputEnabled && audio.isRunning) {
      // Create independent engine for audio output path
      if (!outputEngineRef.current) {
        outputEngineRef.current = new CancellationEngine(mode, strength);
      }
      outputEngineRef.current.reset(mode, strength);
      const outEngine = outputEngineRef.current;
      audio.enableOutput((sample) => {
        const result = outEngine.processSample(sample);
        return result.residual;
      });
    } else {
      audio.disableOutput();
    }
    return () => {
      audio.disableOutput();
    };
  }, [micActive, outputEnabled, mode, strength]);

  // Animation loop
  const animate = useCallback(() => {
    if (!runningRef.current) return;
    const engine = engineRef.current;
    if (!engine) return;

    const buf = buffersRef.current;

    if (micActive) {
      const audio = AudioManager.getInstance();
      if (audio.isRunning) {
        const timeData = audio.getTimeDomainData();
        // Process multiple samples from the mic buffer
        const sampleCount = Math.min(timeData.length, 64);
        for (let i = 0; i < sampleCount; i++) {
          const result = engine.processSample(timeData[i]);
          buf.input.push(result.input);
          buf.cancel.push(result.cancel);
          buf.residual.push(result.residual);
          buf.ode.push(result.y);
          buf.time.push(result.x);
        }
      }
    } else {
      const stepsPerFrame = 5;
      for (let i = 0; i < stepsPerFrame; i++) {
        const result = engine.step(waveType, freq);
        buf.input.push(result.input);
        buf.cancel.push(result.cancel);
        buf.residual.push(result.residual);
        buf.ode.push(result.y);
        buf.time.push(result.x);
      }
    }

    // Trim buffer
    while (buf.input.length > BUFFER_SIZE + 20) {
      const excess = buf.input.length - BUFFER_SIZE;
      buf.input.splice(0, excess);
      buf.cancel.splice(0, excess);
      buf.residual.splice(0, excess);
      buf.ode.splice(0, excess);
      buf.time.splice(0, excess);
    }

    forceUpdate(n => n + 1);
    rafRef.current = requestAnimationFrame(animate);
  }, [waveType, freq, micActive]);

  useEffect(() => {
    runningRef.current = true;
    rafRef.current = requestAnimationFrame(animate);
    return () => {
      runningRef.current = false;
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [animate]);

  return {
    inputBuffer: [...buffersRef.current.input],
    cancelBuffer: [...buffersRef.current.cancel],
    residualBuffer: [...buffersRef.current.residual],
    odeBuffer: [...buffersRef.current.ode],
    timeBuffer: [...buffersRef.current.time],
  };
}

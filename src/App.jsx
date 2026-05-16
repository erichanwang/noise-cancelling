import { useState, useCallback, useEffect, useRef } from 'react';
import WaveformPanel from './components/WaveformPanel';
import ControlsPanel from './components/ControlsPanel';
import FFTSpectrum from './components/FFTSpectrum';
import AudioControls from './components/AudioControls';
import ExportButton from './components/ExportButton';
import CodePanel from './components/CodePanel';
import TestMode from './components/TestMode';
import { useCancellationLoop } from './hooks/useCancellationLoop';
import { AudioManager } from './audio/AudioManager';
import { computeEnergySpectrum } from './utils/fft';

export default function App() {
  const [sourceType, setSourceType] = useState('mic');
  const [mode, setMode] = useState('precision');
  const [strength, setStrength] = useState(1.0);
  const [waveType, setWaveType] = useState('sine');
  const [freq, setFreq] = useState(440);
  const [micActive, setMicActive] = useState(false);
  const [inputDeviceId, setInputDeviceId] = useState('');
  const [outputDeviceId, setOutputDeviceId] = useState('');
  const [audioDevices, setAudioDevices] = useState({ inputs: [], outputs: [] });
  const [permissionDenied, setPermissionDenied] = useState(false);
  const [toggling, setToggling] = useState(false);
  const [showCode, setShowCode] = useState(true);
  const [outputEnabled, setOutputEnabled] = useState(false);
  const [fftData, setFftData] = useState({ input: null, cancel: null, residual: null });
  const [sampleRate, setSampleRate] = useState(44100);
  const [scale, setScale] = useState(1.0);
  const [muted, setMuted] = useState({ input: false, cancel: false, residual: false });
  const fftRafRef = useRef(null);
  const togglingRef = useRef(false);

  const { inputBuffer, cancelBuffer, residualBuffer, odeBuffer, timeBuffer } = useCancellationLoop(
    mode, strength, waveType, freq, micActive || sourceType === 'mic', inputDeviceId, outputEnabled
  );

  // Enumerate devices on mount and auto-start mic
  useEffect(() => {
    AudioManager.getInstance().enumerateDevices().then(devices => {
      setAudioDevices(devices);
    });
    // Auto-start microphone on load
    const autoStartMic = async () => {
      const audio = AudioManager.getInstance();
      try {
        await audio.start(undefined);
        setMicActive(true);
        setPermissionDenied(false);
        setSampleRate(audio.getSampleRate());
      } catch {
        setPermissionDenied(true);
        setMicActive(false);
      }
    };
    autoStartMic();
  }, []);

  // Handle mic toggle with guard
  const handleToggleMic = useCallback(async () => {
    if (togglingRef.current) return;
    togglingRef.current = true;
    setToggling(true);

    try {
      if (micActive) {
        await AudioManager.getInstance().stop();
        setMicActive(false);
        setFftData({ input: null, cancel: null, residual: null });
        if (fftRafRef.current) cancelAnimationFrame(fftRafRef.current);
      } else {
        const audio = AudioManager.getInstance();
        try {
          const ok = await audio.start(inputDeviceId || undefined);
          setMicActive(true);
          setPermissionDenied(false);
          setSampleRate(audio.getSampleRate());
        } catch {
          setPermissionDenied(true);
          setMicActive(false);
        }
      }
    } finally {
      togglingRef.current = false;
      setToggling(false);
    }
  }, [micActive, inputDeviceId]);

  // FFT data loop
  useEffect(() => {
    if (!micActive) {
      const loop = () => {
        setFftData({
          input: computeEnergySpectrum(inputBuffer, 128),
          cancel: computeEnergySpectrum(cancelBuffer, 128),
          residual: computeEnergySpectrum(residualBuffer, 128),
        });
        fftRafRef.current = requestAnimationFrame(loop);
      };
      fftRafRef.current = requestAnimationFrame(loop);
      return () => {
        if (fftRafRef.current) cancelAnimationFrame(fftRafRef.current);
      };
    } else {
      const audio = AudioManager.getInstance();
      const loop = () => {
        if (audio.isRunning) {
          const freqData = audio.getFrequencyData();
          setFftData({
            input: freqData,
            cancel: computeEnergySpectrum(cancelBuffer, 128),
            residual: computeEnergySpectrum(residualBuffer, 128),
          });
        }
        fftRafRef.current = requestAnimationFrame(loop);
      };
      fftRafRef.current = requestAnimationFrame(loop);
      return () => {
        if (fftRafRef.current) cancelAnimationFrame(fftRafRef.current);
      };
    }
  }, [micActive, inputBuffer, cancelBuffer, residualBuffer]);

  const handleInputDeviceChange = useCallback(async (deviceId) => {
    setInputDeviceId(deviceId);
    if (micActive) {
      const audio = AudioManager.getInstance();
      await audio.stop();
      try {
        await audio.start(deviceId || undefined);
        setPermissionDenied(false);
      } catch {
        setPermissionDenied(true);
        setMicActive(false);
      }
    }
  }, [micActive]);

  const handleOutputDeviceChange = useCallback((deviceId) => {
    setOutputDeviceId(deviceId);
  }, []);

  const handleSourceTypeChange = useCallback(async (type) => {
    setSourceType(type);
    if (type === 'mic' && !micActive) {
      if (togglingRef.current) return;
      const audio = AudioManager.getInstance();
      try {
        const ok = await audio.start(inputDeviceId || undefined);
        setMicActive(true);
        setPermissionDenied(false);
      } catch {
        setPermissionDenied(true);
      }
    } else if (type !== 'mic' && micActive) {
      await AudioManager.getInstance().stop();
      setMicActive(false);
      setFftData({ input: null, cancel: null, residual: null });
    }
  }, [micActive, inputDeviceId]);

  const toggleOutput = useCallback(() => {
    setOutputEnabled(prev => {
      const next = !prev;
      const audio = AudioManager.getInstance();
      if (next) {
        audio.setOutputVolume(1.0);
      } else {
        audio.setOutputVolume(0);
      }
      return next;
    });
  }, []);

  const toggleMute = useCallback((signal) => {
    setMuted(prev => ({ ...prev, [signal]: !prev[signal] }));
  }, []);

  return (
    <div className="min-h-screen flex flex-col" style={{ backgroundColor: '#020402' }}>
      {/* Header */}
      <header className="flex-shrink-0 flex items-center justify-between px-3 py-1.5">
        <div className="flex items-center gap-2">
          <div className="w-5 h-5 rounded-lg neumo flex items-center justify-center">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#22c55e" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z" />
              <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
              <line x1="12" y1="19" x2="12" y2="23" />
              <line x1="8" y1="23" x2="16" y2="23" />
            </svg>
          </div>
          <h1 className="font-mono text-sm font-bold tracking-tight text-text">Noise Canceller</h1>
          <span className="font-mono text-[9px] text-text-muted hidden sm:inline">ANC via ODE</span>
        </div>
        <div className="flex items-center gap-2">
          {micActive && (
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-accent opacity-75" />
              <span className="relative inline-flex rounded-full h-2 w-2 bg-accent" />
            </span>
          )}
          <ExportButton inputBuffer={inputBuffer} cancelBuffer={cancelBuffer} residualBuffer={residualBuffer} timeBuffer={timeBuffer} />
        </div>
      </header>

      {/* ODE Equation — displayed prominently */}
      <div className="flex-shrink-0 px-3 py-0.5 flex items-center justify-center">
        <div className="neumo-inset rounded-lg px-4 py-1 flex items-center gap-3">
          <span className="font-mono text-[16px] font-bold text-accent">y' = (1 − y²) / x</span>
          <span className="font-mono text-[9px] text-text-muted hidden sm:inline">
            ODE-driven active noise cancellation
          </span>
        </div>
      </div>

      {/* Main content */}
      <main className="flex-1 flex flex-col px-3 pb-2 gap-1 min-h-0">
        {/* Waveform panels */}
        <section className="flex-shrink-0 grid grid-cols-3 gap-2" style={{ maxHeight: '220px' }}>
          <div className="neumo rounded-xl px-2.5 py-1.5 flex flex-col min-h-0">
            <WaveformPanel
              type="input" buffer={inputBuffer} amplitude={scale}
              muted={muted.input} onToggleMute={() => toggleMute('input')}
              freq={sourceType === 'synthetic' ? freq : null} timeBuffer={timeBuffer}
            />
          </div>
          <div className="neumo rounded-xl px-2.5 py-1.5 flex flex-col min-h-0">
            <WaveformPanel
              type="cancel" buffer={cancelBuffer} amplitude={scale}
              muted={muted.cancel} onToggleMute={() => toggleMute('cancel')}
              freq={null} timeBuffer={timeBuffer}
            />
          </div>
          <div className="neumo rounded-xl px-2.5 py-1.5 flex flex-col min-h-0">
            <WaveformPanel
              type="residual" buffer={residualBuffer} amplitude={scale}
              muted={muted.residual} onToggleMute={() => toggleMute('residual')}
              freq={null} timeBuffer={timeBuffer}
            />
          </div>
        </section>

        {/* Phase annotation */}
        <div className="flex-shrink-0 neumo-inset rounded-lg px-3 py-0.5 flex items-center justify-center gap-2">
          <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="#4a5a4a" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M5 12h14" /><path d="M12 5l-7 7 7 7" />
          </svg>
          <span className="font-mono text-[8px] text-text-muted">
            <span style={{ color: '#4ade80' }}>Input</span>
            <span className="mx-1 text-text-dim">→</span>
            <span style={{ color: '#f87171' }}>ODE y(t)</span>
            <span className="mx-1 text-text-dim">→</span>
            <span style={{ color: '#fbbf24' }}>−y (cancel)</span>
            <span className="mx-1 text-text-dim">→</span>
            <span style={{ color: '#60a5fa' }}>Residual = Input + Cancel</span>
          </span>
        </div>

        {/* FFT Spectrum */}
        <section className="flex-shrink-0 grid grid-cols-3 gap-2" style={{ height: '80px' }}>
          <div className="flex flex-col min-h-0">
            <div className="flex items-center px-0.5 mb-px flex-shrink-0">
              <span className="font-mono text-[7px] text-wave-input">IN FFT</span>
            </div>
            <div className="flex-1 min-h-0">
              <FFTSpectrum type="input" data={fftData.input} sampleRate={sampleRate} />
            </div>
          </div>
          <div className="flex flex-col min-h-0">
            <div className="flex items-center px-0.5 mb-px flex-shrink-0">
              <span className="font-mono text-[7px] text-wave-cancel">CXL FFT</span>
            </div>
            <div className="flex-1 min-h-0">
              <FFTSpectrum type="cancel" data={fftData.cancel} sampleRate={sampleRate} />
            </div>
          </div>
          <div className="flex flex-col min-h-0">
            <div className="flex items-center px-0.5 mb-px flex-shrink-0">
              <span className="font-mono text-[7px] text-wave-residual">RES FFT</span>
            </div>
            <div className="flex-1 min-h-0">
              <FFTSpectrum type="residual" data={fftData.residual} sampleRate={sampleRate} />
            </div>
          </div>
        </section>

        {/* Controls */}
        <section className="flex-shrink-0">
          <ControlsPanel
            sourceType={sourceType} onSourceTypeChange={handleSourceTypeChange}
            mode={mode} onModeChange={setMode}
            strength={strength} onStrengthChange={setStrength}
            waveType={waveType} onWaveTypeChange={setWaveType}
            freq={freq} onFreqChange={setFreq}
            micActive={micActive}
            scale={scale} onScaleChange={setScale}
          />
        </section>

        {/* Audio controls + Code toggle + Footer */}
        <section className="flex-shrink-0 flex items-center justify-between">
          <AudioControls
            micActive={micActive}
            onToggleMic={handleToggleMic}
            audioDevices={audioDevices}
            inputDeviceId={inputDeviceId}
            onInputDeviceChange={handleInputDeviceChange}
            outputDeviceId={outputDeviceId}
            onOutputDeviceChange={handleOutputDeviceChange}
            permissionDenied={permissionDenied}
            toggling={toggling}
          />
          <div className="flex items-center gap-2">
            {/* Output toggle */}
            {micActive && (
              <button
                onClick={toggleOutput}
                className={`flex items-center gap-1 px-2 py-1 rounded-lg text-[9px] font-mono font-medium
                           transition-all duration-200 cursor-pointer
                           ${outputEnabled
                             ? 'neumo-extrude-active text-accent'
                             : 'text-text-muted hover:text-text'}`}
                title={outputEnabled ? 'Disable corrected output' : 'Enable corrected output'}
              >
                <svg width="10" height="10" viewBox="0 0 24 24" fill="none"
                  stroke={outputEnabled ? '#22c55e' : '#4a5a4a'} strokeWidth="2"
                  strokeLinecap="round" strokeLinejoin="round">
                  {outputEnabled ? (
                    <>
                      <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
                      <path d="M19.07 4.93a10 10 0 0 1 0 14.14M15.54 8.46a5 5 0 0 1 0 7.07" />
                    </>
                  ) : (
                    <>
                      <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
                      <line x1="23" y1="9" x2="17" y2="15" />
                      <line x1="17" y1="9" x2="23" y2="15" />
                    </>
                  )}
                </svg>
                {outputEnabled ? 'Hear Out' : 'Out Mute'}
              </button>
            )}
            <button
              onClick={() => setShowCode(c => !c)}
              className="flex items-center gap-1 px-2 py-1 rounded-lg text-[9px] font-mono text-text-muted hover:text-accent transition-all duration-200 cursor-pointer"
            >
              <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
                className={`transition-transform duration-200 ${showCode ? 'rotate-90' : ''}`}>
                <polyline points="9 18 15 12 9 6" />
              </svg>
              Code
            </button>
          </div>
        </section>

        {/* Test Mode */}
        <section className="flex-shrink-0">
          <TestMode mode={mode} strength={strength} />
        </section>

        {/* Code accordion — open by default */}
        <div className={`transition-all duration-300 overflow-hidden flex-shrink-0 ${
          showCode ? 'max-h-[40vh] opacity-100' : 'max-h-0 opacity-0'
        }`}>
          <CodePanel />
        </div>
      </main>
    </div>
  );
}

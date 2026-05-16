import { useState, useRef, useCallback } from 'react';
import { CancellationEngine } from '../ode/solver';
import { AudioManager } from '../audio/AudioManager';

export default function TestMode({ mode, strength }) {
  const [recording, setRecording] = useState(false);
  const [recordedOriginal, setRecordedOriginal] = useState(null); // Float32Array
  const [recordedCorrected, setRecordedCorrected] = useState(null); // Float32Array
  const [playing, setPlaying] = useState(false);
  const [playType, setPlayType] = useState(null); // 'original' | 'corrected'
  const [duration, setDuration] = useState(0);
  const [sampleRate, setSampleRate] = useState(44100);

  const mediaRecorderRef = useRef(null);
  const chunksRef = useRef([]);
  const streamRef = useRef(null);
  const sourceNodeRef = useRef(null);

  const startRecording = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      // Use MediaRecorder for capturing the audio
      const recorder = new MediaRecorder(stream, { mimeType: 'audio/webm' });
      mediaRecorderRef.current = recorder;
      chunksRef.current = [];

      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };

      recorder.onstop = async () => {
        const blob = new Blob(chunksRef.current, { type: 'audio/webm' });
        const arrayBuffer = await blob.arrayBuffer();

        // Decode the recorded audio using AudioContext
        const audio = AudioManager.getInstance();
        let ctx = audio.getAudioContext();
        if (!ctx) {
          ctx = new (window.AudioContext || window.webkitAudioContext)();
        }

        const audioBuffer = await ctx.decodeAudioData(arrayBuffer);
        const channelData = audioBuffer.getChannelData(0);
        const sr = audioBuffer.sampleRate;
        setSampleRate(sr);

        setRecordedOriginal(channelData);

        // Process through cancellation engine
        const engine = new CancellationEngine(mode, strength);
        engine.reset(mode, strength);
        const corrected = new Float32Array(channelData.length);
        for (let i = 0; i < channelData.length; i++) {
          const result = engine.processSample(channelData[i]);
          corrected[i] = result.residual;
        }
        setRecordedCorrected(corrected);
        setDuration(channelData.length / sr);
      };

      recorder.start();
      setRecording(true);
    } catch (err) {
      console.error('Failed to start recording:', err);
    }
  }, [mode, strength]);

  const stopRecording = useCallback(() => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(t => t.stop());
      streamRef.current = null;
    }
    setRecording(false);
  }, []);

  const playBuffer = useCallback((buffer, type) => {
    if (!buffer || playing) return;

    const audio = AudioManager.getInstance();
    let ctx = audio.getAudioContext();
    if (!ctx) {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
    }

    // Create an AudioBuffer for playback
    const audioBuffer = ctx.createBuffer(1, buffer.length, sampleRate);
    audioBuffer.copyToChannel(buffer, 0);

    const source = ctx.createBufferSource();
    source.buffer = audioBuffer;
    source.connect(ctx.destination);
    sourceNodeRef.current = source;

    setPlaying(true);
    setPlayType(type);

    source.onended = () => {
      setPlaying(false);
      setPlayType(null);
      sourceNodeRef.current = null;
    };

    source.start(0);
  }, [playing, sampleRate]);

  const stopPlayback = useCallback(() => {
    if (sourceNodeRef.current) {
      try { sourceNodeRef.current.stop(); } catch (e) { /* ignore */ }
      sourceNodeRef.current = null;
    }
    setPlaying(false);
    setPlayType(null);
  }, []);

  const clearRecording = useCallback(() => {
    stopPlayback();
    setRecordedOriginal(null);
    setRecordedCorrected(null);
    setDuration(0);
  }, [stopPlayback]);

  return (
    <div className="neumo rounded-xl px-3 py-2.5 space-y-2">
      <div className="flex items-center justify-between">
        <span className="font-mono text-[11px] font-medium text-text-muted tracking-wider uppercase">
          Test Mode
        </span>
        {recordedOriginal && (
          <button
            onClick={clearRecording}
            className="font-mono text-[9px] text-text-muted hover:text-wave-cancel transition-colors cursor-pointer"
          >
            Clear
          </button>
        )}
      </div>

      {/* Recording controls */}
      <div className="flex items-center gap-2">
        {!recording ? (
          <button
            onClick={startRecording}
            disabled={playing}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-mono font-medium
                       transition-all duration-200 cursor-pointer
                       ${playing ? 'opacity-50 pointer-events-none text-text-dim' : 'text-wave-cancel hover:neumo-extrude-active'}`}
          >
            <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor">
              <circle cx="12" cy="12" r="8" />
            </svg>
            Record
          </button>
        ) : (
          <button
            onClick={stopRecording}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-mono font-medium
                       neumo-extrude-active text-accent transition-all duration-200 cursor-pointer animate-pulse"
          >
            <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor">
              <rect x="6" y="6" width="12" height="12" rx="1" />
            </svg>
            Stop
          </button>
        )}

        {/* Recording duration indicator */}
        {recording && (
          <span className="font-mono text-[10px] text-wave-input animate-pulse">
            ● Recording...
          </span>
        )}
      </div>

      {/* Playback section */}
      {recordedOriginal && recordedCorrected && (
        <div className="space-y-1.5">
          {/* Recording info */}
          <div className="flex items-center gap-2 text-[9px] font-mono text-text-dim">
            <span>Duration: {duration.toFixed(2)}s</span>
            <span>|</span>
            <span>SR: {sampleRate}Hz</span>
            <span>|</span>
            <span>Samples: {recordedOriginal.length}</span>
          </div>

          {/* Playback buttons */}
          <div className="flex items-center gap-2">
            {/* Play Original */}
            <button
              onClick={() => playType === 'original' ? stopPlayback() : playBuffer(recordedOriginal, 'original')}
              disabled={playing && playType !== 'original'}
              className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[10px] font-mono font-medium
                         transition-all duration-200 cursor-pointer
                         ${playing && playType !== 'original' ? 'opacity-40 pointer-events-none' : ''}
                         ${playType === 'original'
                           ? 'neumo-extrude-active text-wave-input'
                           : 'text-wave-input hover:bg-surface-lighter'}`}
            >
              <svg width="10" height="10" viewBox="0 0 24 24" fill="currentColor">
                {(playType === 'original' && playing)
                  ? <><rect x="6" y="4" width="4" height="16" /><rect x="14" y="4" width="4" height="16" /></>
                  : <polygon points="5,3 19,12 5,21" />
                }
              </svg>
              {playType === 'original' && playing ? 'Stop' : 'Play Original'}
            </button>

            {/* Play Corrected */}
            <button
              onClick={() => playType === 'corrected' ? stopPlayback() : playBuffer(recordedCorrected, 'corrected')}
              disabled={playing && playType !== 'corrected'}
              className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[10px] font-mono font-medium
                         transition-all duration-200 cursor-pointer
                         ${playing && playType !== 'corrected' ? 'opacity-40 pointer-events-none' : ''}
                         ${playType === 'corrected'
                           ? 'neumo-extrude-active text-wave-residual'
                           : 'text-wave-residual hover:bg-surface-lighter'}`}
            >
              <svg width="10" height="10" viewBox="0 0 24 24" fill="currentColor">
                {(playType === 'corrected' && playing)
                  ? <><rect x="6" y="4" width="4" height="16" /><rect x="14" y="4" width="4" height="16" /></>
                  : <polygon points="5,3 19,12 5,21" />
                }
              </svg>
              {playType === 'corrected' && playing ? 'Stop' : 'Play Corrected'}
            </button>
          </div>

          {/* Playback indicator */}
          {playing && (
            <div className="flex items-center gap-1.5">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full opacity-75"
                  style={{ backgroundColor: playType === 'original' ? '#4ade80' : '#60a5fa' }} />
                <span className="relative inline-flex rounded-full h-2 w-2"
                  style={{ backgroundColor: playType === 'original' ? '#4ade80' : '#60a5fa' }} />
              </span>
              <span className="font-mono text-[9px] text-text-dim">
                Playing {playType === 'original' ? 'Original' : 'Corrected'}...
              </span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

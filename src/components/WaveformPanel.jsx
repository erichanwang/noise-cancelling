import { useRef, useEffect, useMemo } from 'react';

const WAVE_COLORS = { input: '#4ade80', cancel: '#f87171', residual: '#60a5fa' };
const WAVE_ICONS = { input: '∼', cancel: '∝', residual: '∑' };

/** Estimate dominant frequency from zero-crossings in the buffer.
 *  This is a rough approximation since the buffer push rate varies.
 *  We assume ~300 pushes/sec in synthetic mode (5 steps × 60fps). */
function estimateFrequency(buffer) {
  if (!buffer || buffer.length < 16) return null;
  const recent = buffer.slice(-128);
  let crossings = 0;
  let prevSign = recent[0] >= 0 ? 1 : -1;
  let firstCrossIdx = -1;
  let lastCrossIdx = -1;
  for (let i = 1; i < recent.length; i++) {
    const sign = recent[i] >= 0 ? 1 : -1;
    if (sign !== prevSign) {
      crossings++;
      if (firstCrossIdx === -1) firstCrossIdx = i;
      lastCrossIdx = i;
    }
    prevSign = sign;
  }
  if (crossings < 2 || firstCrossIdx === lastCrossIdx) return null;
  const spanSamples = lastCrossIdx - firstCrossIdx;
  const pairs = (crossings - 1) / 2;
  if (pairs <= 0 || spanSamples <= 0) return null;
  // Rough Hz estimate — assumes ~300 buffer pushes per second in synthetic mode
  const pushRate = 300;
  const estimatedHz = Math.round((pairs / spanSamples) * pushRate);
  return estimatedHz > 0 ? estimatedHz : null;
}

export default function WaveformPanel({ type, buffer, amplitude, muted, onToggleMute, freq, timeBuffer }) {
  const canvasRef = useRef(null);
  const color = WAVE_COLORS[type];
  const dimColor = muted ? '#2a3a2a' : color;

  // Compute RMS and peak from the latest buffer values
  const { rms, peak } = useMemo(() => {
    if (!buffer || buffer.length < 4) return { rms: 0, peak: 0 };
    const recent = buffer.slice(-64);
    let sumSq = 0;
    let maxAbs = 0;
    for (const v of recent) {
      const abs = Math.abs(v || 0);
      sumSq += abs * abs;
      if (abs > maxAbs) maxAbs = abs;
    }
    return { rms: Math.sqrt(sumSq / recent.length), peak: maxAbs };
  }, [buffer]);

  // Estimate frequency from zero-crossings
  const estimatedFreq = useMemo(() => estimateFrequency(buffer), [buffer]);
  const displayFreq = freq != null ? freq : estimatedFreq;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    canvas.width = rect.width * dpr;
    canvas.height = rect.height * dpr;
    ctx.scale(dpr, dpr);
    const w = rect.width, h = rect.height;
    const amp = amplitude ?? 1.2;

    ctx.fillStyle = '#010301';
    ctx.fillRect(0, 0, w, h);

    if (!buffer || buffer.length < 2) return;

    const slice = Math.min(buffer.length, Math.floor(w * 1.5));
    const startIdx = buffer.length - slice;

    // Grid
    ctx.strokeStyle = muted ? '#050a05' : '#050a05';
    ctx.lineWidth = 0.5;
    for (let i = 0; i <= 4; i++) {
      const yPos = (h / 4) * i;
      ctx.beginPath(); ctx.moveTo(0, yPos); ctx.lineTo(w, yPos); ctx.stroke();
    }
    ctx.strokeStyle = muted ? '#060d06' : '#080d08';
    ctx.beginPath(); ctx.moveTo(0, h/2); ctx.lineTo(w, h/2); ctx.stroke();

    // Draw time labels on x-axis
    ctx.fillStyle = '#1a3a1a';
    ctx.font = '7px "JetBrains Mono", monospace';
    ctx.textAlign = 'left';
    if (timeBuffer && timeBuffer.length > 0) {
      const t0 = timeBuffer[startIdx] || 0;
      const t1 = timeBuffer[timeBuffer.length - 1] || 0;
      const dur = (t1 - t0).toFixed(3);
      ctx.fillText(`${dur}s`, 2, h - 3);
      ctx.textAlign = 'right';
      ctx.fillText('0', w - 2, h - 3);

      // Mid time label
      const midT = ((t0 + t1) / 2).toFixed(3);
      ctx.textAlign = 'center';
      ctx.fillText(`${midT}s`, w / 2, h - 3);
    }

    // Draw waveform with optional dim
    const drawColor = muted ? '#1a2a1a' : color;
    ctx.shadowColor = muted ? 'transparent' : drawColor;
    ctx.shadowBlur = muted ? 0 : 4;
    ctx.strokeStyle = drawColor;
    ctx.lineWidth = muted ? 0.8 : 1.5;
    ctx.beginPath();
    for (let i = 0; i < slice; i++) {
      const x = (i / slice) * w;
      const val = buffer[startIdx + i] || 0;
      const y = h/2 - val * amp * (h/2 - 3);
      i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.shadowBlur = 0;

    // Peak dot
    if (buffer.length > 0 && !muted) {
      const last = buffer[buffer.length - 1] || 0;
      const ly = h/2 - last * amp * (h/2 - 3);
      ctx.fillStyle = color;
      ctx.beginPath(); ctx.arc(w - 1, ly, 2, 0, Math.PI * 2); ctx.fill();
    }
  }, [buffer, amplitude, color, muted, timeBuffer]);

  return (
    <div className="flex flex-col h-full gap-0.5">
      {/* Label row with mute toggle and Hz */}
      <div className="flex items-center justify-between px-0.5 flex-shrink-0">
        <div className="flex items-center gap-1">
          <span className="font-mono text-[9px]" style={{ color: dimColor }}>{WAVE_ICONS[type]}</span>
          <span className="font-mono text-[9px] font-medium tracking-wider uppercase" style={{ color: dimColor }}>
            {type === 'input' ? 'IN' : type === 'cancel' ? 'CXL' : 'RES'}
          </span>
          {/* Frequency indicator */}
          {displayFreq != null && (
            <span className="font-mono text-[7px] text-text-dim ml-1">{displayFreq} Hz</span>
          )}
        </div>
        <div className="flex items-center gap-1">
          {/* Mute toggle */}
          <button
            onClick={onToggleMute}
            className="flex items-center justify-center w-3.5 h-3.5 rounded cursor-pointer hover:bg-surface-lighter transition-all duration-150"
            title={muted ? 'Unmute' : 'Mute'}
          >
            <svg width="8" height="8" viewBox="0 0 24 24" fill="none"
              stroke={muted ? '#4a5a4a' : dimColor} strokeWidth="2"
              strokeLinecap="round" strokeLinejoin="round">
              {muted ? (
                <>
                  <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
                  <line x1="23" y1="9" x2="17" y2="15" />
                  <line x1="17" y1="9" x2="23" y2="15" />
                </>
              ) : (
                <>
                  <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
                  <path d="M19.07 4.93a10 10 0 0 1 0 14.14M15.54 8.46a5 5 0 0 1 0 7.07" />
                </>
              )}
            </svg>
          </button>
        </div>
      </div>
      {/* Canvas + level meter row, fills remaining space */}
      <div className="flex-1 flex gap-1 min-h-0">
        <div className={`waveform-well rounded-lg overflow-hidden flex-1 min-h-0 ${muted ? 'opacity-40' : ''}`}>
          <canvas ref={canvasRef} style={{ width: '100%', height: '100%' }} className="block" />
        </div>
        {/* Vertical level meter */}
        <div className="flex flex-col items-center justify-end gap-0.5 flex-shrink-0">
          <div className="level-meter" style={{ height: '100%', width: '6px' }}>
            <div
              className="level-meter-fill"
              style={{
                height: muted ? '0%' : `${Math.min(100, rms * (amplitude ?? 1.0) * 100)}%`,
                backgroundColor: color,
              }}
            />
          </div>
        </div>
      </div>
      {/* Numerical readout */}
      <div className="flex items-center justify-between px-0.5 flex-shrink-0">
        <span className="font-mono text-[7px]" style={{ color: muted ? '#1a3a1a' : '#4a5a4a' }}>
          RMS <span style={{ color: muted ? '#1a3a1a' : dimColor }}>{muted ? '—' : (rms * 1000).toFixed(0)}</span>
        </span>
        <span className="font-mono text-[7px] text-text-dim">
          PK <span style={{ color: muted ? '#1a3a1a' : dimColor }}>{muted ? '—' : (peak * 1000).toFixed(0)}</span>
        </span>
      </div>
    </div>
  );
}

import { useRef, useEffect } from 'react';

const COLORS = {
  input: '#4ade80',
  cancel: '#f87171',
  residual: '#60a5fa',
};

function formatFreqLabel(hz) {
  if (hz >= 1000) return `${(hz / 1000).toFixed(hz % 1000 === 0 ? 0 : 1)}k`;
  return `${hz}`;
}

export default function FFTSpectrum({ type, data, sampleRate, fftSize }) {
  const canvasRef = useRef(null);
  const color = COLORS[type];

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

    ctx.fillStyle = '#010301';
    ctx.fillRect(0, 0, w, h);

    if (!data || data.length === 0) return;

    const sr = sampleRate || 44100;
    const nyquist = sr / 2;
    const usableDataLen = Math.min(data.length, fftSize ? fftSize / 2 : data.length);

    // Frequency grid lines
    const freqLabels = [50, 100, 200, 500, 1000, 2000, 5000, 10000, 20000];
    ctx.strokeStyle = '#0a1a0a';
    ctx.lineWidth = 0.5;
    freqLabels.forEach(freq => {
      if (freq <= nyquist) {
        const x = (freq / nyquist) * w;
        if (x < w) {
          ctx.beginPath();
          ctx.moveTo(x, 0);
          ctx.lineTo(x, h);
          ctx.stroke();
        }
      }
    });

    // Background fill under curve
    ctx.beginPath();
    ctx.moveTo(0, h);
    for (let i = 0; i < w; i++) {
      const idx = Math.min(Math.floor((i / w) * usableDataLen), usableDataLen - 1);
      const val = data[idx] || 0;
      const y = h - (val / 255) * h * 1.5;
      ctx.lineTo(i, Math.min(h, y));
    }
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fillStyle = color + '15';
    ctx.fill();

    // Bar/line with glow
    ctx.shadowColor = color;
    ctx.shadowBlur = 3;
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let i = 0; i < w; i++) {
      const idx = Math.min(Math.floor((i / w) * usableDataLen), usableDataLen - 1);
      const val = data[idx] || 0;
      const y = h - (val / 255) * h * 1.5;
      i === 0 ? ctx.moveTo(i, y) : ctx.lineTo(i, Math.min(h, y));
    }
    ctx.stroke();
    ctx.shadowBlur = 0;

    // Peak markers
    ctx.fillStyle = color;
    for (let i = 0; i < w; i += 6) {
      const idx = Math.min(Math.floor((i / w) * usableDataLen), usableDataLen - 1);
      const val = data[idx] || 0;
      const y = h - (val / 255) * h * 1.5;
      if (val > 20) {
        ctx.fillRect(i, Math.min(h, y + 1), 1.5, 1);
      }
    }

    // Frequency labels on x-axis
    ctx.fillStyle = '#3a5a3a';
    ctx.font = '7px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    freqLabels.forEach(freq => {
      if (freq <= nyquist) {
        const x = (freq / nyquist) * w;
        if (x < w - 8 && x > 8) {
          ctx.fillText(formatFreqLabel(freq), x, h - 2);
        }
      }
    });

    // Nyquist marker
    ctx.fillStyle = '#2a3a2a';
    ctx.fillText(`Nyq ${formatFreqLabel(nyquist)}`, w - 18, h - 2);
  }, [data, color, sampleRate, fftSize]);

  return (
    <canvas
      ref={canvasRef}
      className="block waveform-well rounded-lg"
      style={{ width: '100%', height: '100%' }}
    />
  );
}

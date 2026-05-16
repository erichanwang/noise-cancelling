import { useRef, useEffect } from 'react';

const COLORS = {
  input: '#4ade80',
  cancel: '#f87171',
  residual: '#60a5fa',
};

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

    // Background fill under curve
    ctx.beginPath();
    ctx.moveTo(0, h);
    for (let i = 0; i < w; i++) {
      const idx = Math.min(Math.floor((i / w) * data.length * 0.5), data.length - 1);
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
      const idx = Math.min(Math.floor((i / w) * data.length * 0.5), data.length - 1);
      const val = data[idx] || 0;
      const y = h - (val / 255) * h * 1.5;
      i === 0 ? ctx.moveTo(i, y) : ctx.lineTo(i, Math.min(h, y));
    }
    ctx.stroke();
    ctx.shadowBlur = 0;

    // Peak markers
    ctx.fillStyle = color;
    for (let i = 0; i < w; i += 6) {
      const idx = Math.min(Math.floor((i / w) * data.length * 0.5), data.length - 1);
      const val = data[idx] || 0;
      const y = h - (val / 255) * h * 1.5;
      if (val > 20) {
        ctx.fillRect(i, Math.min(h, y + 1), 1.5, 1);
      }
    }

    // Frequency labels
    ctx.fillStyle = '#2a3a2a';
    ctx.font = '7px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    const sr = sampleRate || 44100;
    const nyquist = sr / 2;
    const labels = [
      { freq: 100, label: '100' },
      { freq: 1000, label: '1k' },
      { freq: 5000, label: '5k' },
    ];
    labels.forEach(({ freq, label }) => {
      const x = (freq / nyquist) * w;
      if (x < w) {
        ctx.fillText(label, x, h - 2);
      }
    });
  }, [data, color, sampleRate]);

  return (
    <canvas
      ref={canvasRef}
      className="block waveform-well rounded-lg"
      style={{ width: '100%', height: '100%' }}
    />
  );
}

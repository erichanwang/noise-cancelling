/**
 * ODE Solver for active noise cancellation.
 * Equation: y' = (1 - y²) / x
 */

export function f(y, x) {
  if (Math.abs(x) < 1e-9) return 0.0;
  return (1.0 - y * y) / x;
}

export function eulerStep(y, x, dx) {
  const dydt = f(y, x);
  return clamp(y + dydt * dx, -1.5, 1.5);
}

export function rk4Step(y, x, dx) {
  const k1 = f(y, x);
  const k2 = f(y + 0.5 * dx * k1, x + 0.5 * dx);
  const k3 = f(y + 0.5 * dx * k2, x + 0.5 * dx);
  const k4 = f(y + dx * k3, x + dx);
  return clamp(y + (dx / 6.0) * (k1 + 2.0 * k2 + 2.0 * k3 + k4), -1.5, 1.5);
}

function clamp(val, min, max) {
  return Math.min(Math.max(val, min), max);
}

export function waveformInput(t, type, freq) {
  const phase = 2.0 * Math.PI * freq * t;
  switch (type) {
    case 'sine': return Math.sin(phase);
    case 'square': return Math.sin(phase) >= 0 ? 1.0 : -1.0;
    case 'sawtooth': return 2.0 * ((freq * t) % 1.0) - 1.0;
    case 'noise': {
      const n1 = Math.sin(t * 9973.0) * 0.5 + Math.sin(t * 137.0) * 0.3 + Math.sin(t * 7919.0) * 0.2;
      return clamp(n1, -1, 1);
    }
    default: return Math.sin(phase);
  }
}

export const MODES = {
  precision: { dx: 0.0003, y0: 0.0, label: 'Precision', description: 'Tight cancellation, slower adaptation', method: 'rk4' },
  aggressive: { dx: 0.003, y0: 0.5, label: 'Aggressive', description: 'Fast response, may overshoot', method: 'euler' },
  adaptive: { dx: null, y0: 0.0, label: 'Adaptive', description: 'Dynamically adjusts based on residual energy', method: 'rk4' },
  passive: { dx: 0.0008, y0: 0.0, label: 'Passive', description: 'Minimal intervention, low-power mode', method: 'euler', strengthAttenuation: 0.3 },
};

export const MODE_KEYS = Object.keys(MODES);

function adaptiveDx(residual) {
  const energy = Math.abs(residual);
  return Math.max(0.0002, Math.min(0.005, 0.002 / (energy * 5.0 + 0.5)));
}

export class CancellationEngine {
  constructor(mode = 'precision', strength = 1.0) {
    this.reset(mode, strength);
  }

  reset(mode, strength) {
    const config = MODES[mode] || MODES.precision;
    this.mode = mode;
    this.strength = strength;
    this.x = 0.001;
    this.y = config.y0;
    this.baseDx = config.dx;
    this.method = config.method;
    this.strengthAttenuation = config.strengthAttenuation ?? 1.0;
    this.stepCount = 0;
    this.prevResidual = 0.0;
  }

  _getDx() {
    if (this.mode === 'adaptive') return adaptiveDx(this.prevResidual);
    return this.baseDx;
  }

  _process(inputValue) {
    const dx = this._getDx();
    const stepFn = this.method === 'rk4' ? rk4Step : eulerStep;
    this.y = stepFn(this.y, this.x, dx);
    const cancel = -this.y * this.strength * this.strengthAttenuation;
    const residual = inputValue + cancel;
    this.prevResidual = residual;
    this.x += dx;
    this.stepCount++;
    return { input: inputValue, cancel, residual, y: this.y, x: this.x };
  }

  step(waveType, freq) {
    return this._process(waveformInput(this.x, waveType, freq));
  }

  /** Process an external audio sample (e.g., from microphone) */
  processSample(inputValue) {
    return this._process(inputValue);
  }

  generateBuffer(length, waveType, freq) {
    const savedX = this.x, savedY = this.y;
    const config = MODES[this.mode];
    this.x = 0.001;
    this.y = config.y0;
    const buffer = [];
    for (let i = 0; i < length; i++) buffer.push(this.step(waveType, freq));
    this.x = savedX;
    this.y = savedY;
    return buffer;
  }
}

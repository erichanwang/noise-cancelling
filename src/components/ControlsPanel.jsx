import { MODES, MODE_KEYS } from '../ode/solver';

const WAVEFORM_TYPES = [
  { value: 'sine', label: 'Sine', icon: '∼' },
  { value: 'square', label: 'Square', icon: '⊓' },
  { value: 'sawtooth', label: 'Saw', icon: '↗' },
  { value: 'noise', label: 'Noise', icon: '∿' },
];

const SCALE_PRESETS = [
  { value: 0.5, label: '0.5×' },
  { value: 1.0, label: '1×' },
  { value: 2.0, label: '2×' },
  { value: 4.0, label: '4×' },
];

export default function ControlsPanel({
  sourceType, onSourceTypeChange,
  mode, onModeChange,
  strength, onStrengthChange,
  waveType, onWaveTypeChange,
  freq, onFreqChange,
  micActive,
  scale, onScaleChange,
}) {
  return (
    <div className="neumo rounded-xl px-3 py-2.5 space-y-2">
      {/* Source + Mode Row */}
      <div className="flex items-center gap-2">
        {/* Source toggle */}
        <div className="flex p-0.5 rounded-lg" style={{ background: '#020402' }}>
          {[
            { value: 'synthetic', label: 'Synth' },
            { value: 'mic', label: 'Mic' },
          ].map(src => (
            <button
              key={src.value}
              onClick={() => onSourceTypeChange(src.value)}
              className={`px-2 py-1 rounded-md text-[10px] font-mono font-medium transition-all duration-200 cursor-pointer ${
                sourceType === src.value
                  ? 'neumo-extrude-active text-accent'
                  : 'text-text-muted hover:text-text'
              }`}
            >
              {src.label}
            </button>
          ))}
        </div>

        {/* Mode selector */}
        <div className="flex-1 flex p-0.5 rounded-lg gap-0.5" style={{ background: '#020402' }}>
          {MODE_KEYS.map(key => {
            const isActive = mode === key;
            return (
              <button
                key={key}
                onClick={() => onModeChange(key)}
                className={`flex-1 px-1.5 py-1 rounded-md text-[10px] font-mono font-medium transition-all duration-200 cursor-pointer ${
                  isActive
                    ? 'neumo-extrude-active text-accent'
                    : 'text-text-muted hover:text-text'
                }`}
                title={MODES[key].description}
              >
                {MODES[key].label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Strength + Scale + Waveform row */}
      <div className="flex items-center gap-3">
        {/* Strength */}
        <div className="flex items-center gap-2">
          <span className="font-mono text-[10px] text-text-muted whitespace-nowrap w-12">Str {Math.round(strength * 100)}%</span>
          <input
            type="range" min="0" max="2" step="0.01"
            value={strength}
            onChange={e => onStrengthChange(parseFloat(e.target.value))}
            className="w-20 cursor-pointer"
          />
        </div>

        {/* Scale selector */}
        <div className="flex items-center gap-1.5">
          <span className="font-mono text-[10px] text-text-muted">Scale</span>
          <div className="flex p-0.5 rounded-lg gap-0.5" style={{ background: '#020402' }}>
            {SCALE_PRESETS.map(sp => {
              const isActive = scale === sp.value;
              return (
                <button
                  key={sp.value}
                  onClick={() => onScaleChange(sp.value)}
                  className={`px-1.5 py-0.5 rounded-md text-[9px] font-mono font-medium transition-all duration-200 cursor-pointer ${
                    isActive
                      ? 'neumo-extrude-active text-accent'
                      : 'text-text-muted hover:text-text'
                  }`}
                >
                  {sp.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Waveform type (synthetic only) */}
        {sourceType === 'synthetic' && (
          <div className="flex p-0.5 rounded-lg gap-0.5" style={{ background: '#020402' }}>
            {WAVEFORM_TYPES.map(wt => {
              const isActive = waveType === wt.value;
              return (
                <button
                  key={wt.value}
                  onClick={() => onWaveTypeChange(wt.value)}
                  className={`px-1.5 py-0.5 rounded-md text-[10px] font-mono font-medium transition-all duration-200 cursor-pointer ${
                    isActive
                      ? 'neumo-extrude-active text-accent'
                      : 'text-text-muted hover:text-text'
                  }`}
                >
                  {wt.label}
                </button>
              );
            })}
          </div>
        )}

        {/* Frequency (synthetic only) */}
        {sourceType === 'synthetic' && (
          <div className="flex items-center gap-1.5">
            <span className="font-mono text-[10px] text-text-muted">Hz</span>
            <input
              type="range" min="20" max="2000" step="1"
              value={freq}
              onChange={e => onFreqChange(parseInt(e.target.value, 10))}
              className="w-16 cursor-pointer"
            />
            <input
              type="number" min="20" max="2000"
              value={freq}
              onChange={e => {
                const v = parseInt(e.target.value, 10);
                if (!isNaN(v) && v >= 20 && v <= 2000) onFreqChange(v);
              }}
              className="w-12 px-1.5 py-0.5 rounded-lg text-[11px] font-mono text-center text-accent"
            />
          </div>
        )}

        {sourceType === 'mic' && (
          <span className="font-mono text-[10px] text-wave-input">
            {micActive ? 'Mic Live' : 'Mic Off'}
          </span>
        )}
      </div>
    </div>
  );
}

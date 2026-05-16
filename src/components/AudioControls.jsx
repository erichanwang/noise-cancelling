export default function AudioControls({
  micActive,
  onToggleMic,
  audioDevices,
  inputDeviceId,
  onInputDeviceChange,
  outputDeviceId,
  onOutputDeviceChange,
  permissionDenied,
  toggling,
}) {
  return (
    <div className="flex items-center gap-2 flex-wrap">
      {/* Mic toggle */}
      <button
        onClick={onToggleMic}
        disabled={toggling}
        className={`
          flex items-center gap-1.5 px-2 py-1 rounded-lg text-[10px] font-mono font-medium
          transition-all duration-200 cursor-pointer
          ${toggling ? 'opacity-50 pointer-events-none' : ''}
          ${micActive
            ? 'neumo-extrude-active text-accent'
            : 'text-text-muted hover:text-text'
          }
        `}
        title={micActive ? 'Disconnect microphone' : 'Connect microphone'}
      >
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none"
          stroke={micActive ? '#22c55e' : '#4a5a4a'} strokeWidth="2"
          strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z" />
          <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
          <line x1="12" y1="19" x2="12" y2="23" />
          <line x1="8" y1="23" x2="16" y2="23" />
        </svg>
        <span>{toggling ? '...' : micActive ? 'Mic Live' : 'Mic Off'}</span>
      </button>

      {micActive && (
        <>
          {/* Input device selector */}
          <div className="flex items-center gap-1.5">
            <span className="font-mono text-[9px] text-text-muted">IN</span>
            <select
              value={inputDeviceId || ''}
              onChange={(e) => onInputDeviceChange(e.target.value)}
              className="px-1.5 py-1 rounded-lg text-[10px] max-w-[130px]"
            >
              <option value="">Default</option>
              {audioDevices.inputs.map(d => (
                <option key={d.deviceId} value={d.deviceId}>
                  {d.label || `Mic ${d.deviceId.slice(0, 6)}`}
                </option>
              ))}
            </select>
          </div>

          {/* Output device selector */}
          <div className="flex items-center gap-1.5">
            <span className="font-mono text-[9px] text-text-muted">OUT</span>
            <select
              value={outputDeviceId || ''}
              onChange={(e) => onOutputDeviceChange(e.target.value)}
              className="px-1.5 py-1 rounded-lg text-[10px] max-w-[130px]"
            >
              <option value="">Default</option>
              {audioDevices.outputs.map(d => (
                <option key={d.deviceId} value={d.deviceId}>
                  {d.label || `Out ${d.deviceId.slice(0, 6)}`}
                </option>
              ))}
            </select>
          </div>
        </>
      )}

      {permissionDenied && (
        <span className="font-mono text-[9px] text-wave-cancel">
          Mic permission denied
        </span>
      )}
    </div>
  );
}

import { useCallback, useState } from 'react';

export default function ExportButton({ inputBuffer, cancelBuffer, residualBuffer, timeBuffer }) {
  const [exported, setExported] = useState(false);

  const handleExport = useCallback(() => {
    // Build CSV
    const len = Math.max(inputBuffer.length, cancelBuffer.length, residualBuffer.length);
    const rows = [['time', 'input', 'cancel', 'residual'].join(',')];
    for (let i = 0; i < len; i++) {
      rows.push([
        (timeBuffer[i] || 0).toFixed(6),
        (inputBuffer[i] || 0).toFixed(6),
        (cancelBuffer[i] || 0).toFixed(6),
        (residualBuffer[i] || 0).toFixed(6),
      ].join(','));
    }
    const csv = rows.join('\n');

    // Download
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `noise-cancellation-${Date.now()}.csv`;
    a.click();
    URL.revokeObjectURL(url);

    setExported(true);
    setTimeout(() => setExported(false), 2000);
  }, [inputBuffer, cancelBuffer, residualBuffer, timeBuffer]);

  return (
    <button
      onClick={handleExport}
      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-mono font-medium
                 text-text-muted hover:text-accent hover:bg-surface-lighter transition-all duration-200 cursor-pointer"
    >
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
        <polyline points="7 10 12 15 17 10" />
        <line x1="12" y1="15" x2="12" y2="3" />
      </svg>
      {exported ? 'Exported!' : 'CSV'}
    </button>
  );
}

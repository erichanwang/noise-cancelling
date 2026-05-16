import { useState, useCallback } from 'react';

const CPP_CODE = `// sound_canceler.cpp — ODE-based active noise cancellation prototype
// Equation: y' = (1 - y²) / x
#include <iostream>
#include <cmath>
using namespace std;

// Differential equation: y' = (1 - y^2) / x
double f(double y, double x) {
    if (abs(x) < 1e-9) return 0.0;
    return (1.0 - y * y) / x;
}

int main() {
    double dx = 0.001;
    double x = 0.001;
    double y = 0.0;
    int steps = 1000;
    double freq = 440.0;

    cout << "x,y,input,cancel,residual\\n";
    for (int i = 0; i < steps; ++i) {
        double input = sin(2.0 * M_PI * freq * x);

        // Euler step
        double dydt = f(y, x);
        y += dydt * dx;

        // Clamp to prevent blowup
        if (y > 1.5) y = 1.5;
        if (y < -1.5) y = -1.5;

        double cancel = -y;
        double residual = input + cancel;

        cout << x << "," << y << "," << input << ","
                  << cancel << "," << residual << "\\n";
        x += dx;
    }
    return 0;
}`;

const RUST_CODE = `// sound_canceler.rs — ODE-based active noise cancellation in Rust
// Equation: y' = (1 - y²) / x
use std::f64::consts::PI;

fn f(y: f64, x: f64) -> f64 {
    if x.abs() < 1e-9 { return 0.0; }
    (1.0 - y * y) / x
}

fn main() {
    let dx = 0.001_f64;
    let mut x = 0.001_f64;
    let mut y = 0.0_f64;
    let steps = 1000;
    let freq = 440.0_f64;

    println!("x,y,input,cancel,residual");
    for _ in 0..steps {
        let input = (2.0 * PI * freq * x).sin();

        let dydt = f(y, x);
        y += dydt * dx;

        y = y.clamp(-1.5, 1.5);

        let cancel = -y;
        let residual = input + cancel;

        println!("{:.4},{:.6},{:.6},{:.6},{:.6}",
                 x, y, input, cancel, residual);
        x += dx;
    }
}`;

// Simple syntax highlighting function
function highlightCode(code, lang) {
  const escaped = code
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

  let highlighted = escaped;

  if (lang === 'cpp') {
    // Comments
    highlighted = highlighted.replace(/(\/\/[^\n]*)/g, '<span style="color:#6b7c6b">$1</span>');
    // Preprocessor directives
    highlighted = highlighted.replace(/(#include[^\n]*)/g, '<span style="color:#f87171">$1</span>');
    // Keywords
    const cppKeywords = ['\\bdouble\\b', '\\bint\\b', '\\bif\\b', '\\breturn\\b', '\\bfor\\b', '\\bauto\\b', '\\bconst\\b', '\\bvoid\\b', '\\busing\\b', '\\bnamespace\\b'];
    cppKeywords.forEach(kw => {
      highlighted = highlighted.replace(new RegExp(kw, 'g'), '<span style="color:#22c55e">$&</span>');
    });
    // Functions (std:: removed since we use namespace std)
    highlighted = highlighted.replace(/\b(M_PI)\b/g, '<span style="color:#fbbf24">$1</span>');
    highlighted = highlighted.replace(/\b(abs|sin|cos|sqrt|cout|endl)\b/g, '<span style="color:#60a5fa">$1</span>');
    // Numbers
    highlighted = highlighted.replace(/\b(\d+\.?\d*)\b/g, '<span style="color:#fbbf24">$1</span>');
  } else if (lang === 'rust') {
    // Comments
    highlighted = highlighted.replace(/(\/\/[^\n]*)/g, '<span style="color:#6b7c6b">$1</span>');
    // Keywords
    const rustKeywords = ['\\bfn\\b', '\\blet\\b', '\\bmut\\b', '\\bfor\\b', '\\bin\\b', '\\bif\\b', '\\buse\\b', '\\bstd\\b', '\\bmain\\b', '\\bprintln!\\b', '\\bclamp\\b', '\\babs\\b', '\\bsin\\b'];
    rustKeywords.forEach(kw => {
      highlighted = highlighted.replace(new RegExp(kw, 'g'), '<span style="color:#22c55e">$&</span>');
    });
    // Numbers
    highlighted = highlighted.replace(/\b(\d+\.?\d*_?f?64?)\b/g, '<span style="color:#fbbf24">$1</span>');
    highlighted = highlighted.replace(/\b(f64)\b/g, '<span style="color:#60a5fa">$1</span>');
    highlighted = highlighted.replace(/\b(PI)\b/g, '<span style="color:#fbbf24">$1</span>');
  }

  return highlighted;
}

export default function CodePanel() {
  const [activeTab, setActiveTab] = useState('cpp');
  const [copied, setCopied] = useState(false);

  const code = activeTab === 'cpp' ? CPP_CODE : RUST_CODE;
  const lang = activeTab === 'cpp' ? 'cpp' : 'rust';

  const handleCopy = useCallback(() => {
    navigator.clipboard.writeText(code).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  }, [code]);

  return (
    <div className="neumo rounded-2xl overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between px-5 py-3 border-b border-border-subtle">
        <span className="font-mono text-xs font-medium text-text-muted tracking-wider uppercase">
          Code Implementations
        </span>
        <button
          onClick={handleCopy}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-mono font-medium
                     text-text-muted hover:text-accent hover:bg-surface-lighter transition-all duration-200 cursor-pointer"
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            {copied ? (
              <><polyline points="20 6 9 17 4 12" /></>
            ) : (
              <>
                <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
                <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
              </>
            )}
          </svg>
          {copied ? 'Copied!' : 'Copy'}
        </button>
      </div>

      {/* Tabs */}
      <div className="flex gap-0 px-5 pt-3" style={{ background: '#0e130e' }}>
        {[
          { key: 'cpp', label: 'C++', icon: '≪' },
          { key: 'rust', label: 'Rust', icon: '⚙' },
        ].map((tab) => {
          const isActive = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key)}
              className={`
                px-4 py-2 text-xs font-mono font-medium rounded-t-lg transition-all duration-200 cursor-pointer
                ${isActive
                  ? 'text-accent neumo-extrude-active'
                  : 'text-text-muted hover:text-text'
                }
              `}
            >
              <span className="mr-1.5">{tab.icon}</span>
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Code Block with internal scrolling */}
      <div className="code-scroll-y" style={{ background: '#0e130e', maxHeight: '280px' }}>
        <pre
          className="code-block select-all"
          dangerouslySetInnerHTML={{ __html: highlightCode(code, lang) }}
        />
      </div>
    </div>
  );
}

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useFlowStore } from '../store/useFlowStore';
import { Sun, Moon } from 'lucide-react';

// ─────────────────────────────────────────────────────────────────────────────
// Animation helpers (adapted from Skiper26 — original concept by rudrodip)
// ─────────────────────────────────────────────────────────────────────────────

const STYLE_ID = 'voxora-theme-transition-styles';

function getClipPath(direction) {
  const map = {
    'bottom-up':   { from: 'polygon(0% 100%, 100% 100%, 100% 100%, 0% 100%)', to: 'polygon(0% 0%, 100% 0%, 100% 100%, 0% 100%)' },
    'top-down':    { from: 'polygon(0% 0%, 100% 0%, 100% 0%, 0% 0%)',          to: 'polygon(0% 0%, 100% 0%, 100% 100%, 0% 100%)' },
    'left-right':  { from: 'polygon(0% 0%, 0% 0%, 0% 100%, 0% 100%)',          to: 'polygon(0% 0%, 100% 0%, 100% 100%, 0% 100%)' },
    'right-left':  { from: 'polygon(100% 0%, 100% 0%, 100% 100%, 100% 100%)',  to: 'polygon(0% 0%, 100% 0%, 100% 100%, 0% 100%)' },
  };
  return map[direction] ?? map['bottom-up'];
}

function buildTransitionCSS(variant = 'circle', start = 'top-right') {
  if (variant === 'circle') {
    const posMap = {
      'top-left':     '0% 0%',
      'top-right':    '100% 0%',
      'bottom-left':  '0% 100%',
      'bottom-right': '100% 100%',
      'center':       '50% 50%',
      'top-center':   '50% 0%',
      'bottom-center':'50% 100%',
    };
    const pos = posMap[start] ?? '100% 0%';
    return `
      ::view-transition-group(root) {
        animation-duration: 0.7s;
        animation-timing-function: cubic-bezier(0.16, 1, 0.3, 1);
      }
      ::view-transition-new(root) {
        animation-name: lr-reveal-circle;
      }
      ::view-transition-old(root),
      .dark::view-transition-old(root) {
        animation: none;
        z-index: -1;
      }
      .dark::view-transition-new(root) {
        animation-name: lr-reveal-circle;
      }
      @keyframes lr-reveal-circle {
        from { clip-path: circle(0% at ${pos}); }
        to   { clip-path: circle(150% at ${pos}); }
      }
    `;
  }

  if (variant === 'rectangle') {
    const cp = getClipPath(start);
    return `
      ::view-transition-group(root) {
        animation-duration: 0.65s;
        animation-timing-function: cubic-bezier(0.16, 1, 0.3, 1);
      }
      ::view-transition-new(root),
      .dark::view-transition-new(root) {
        animation-name: lr-reveal-rect;
      }
      ::view-transition-old(root),
      .dark::view-transition-old(root) {
        animation: none;
        z-index: -1;
      }
      @keyframes lr-reveal-rect {
        from { clip-path: ${cp.from}; }
        to   { clip-path: ${cp.to};   }
      }
    `;
  }

  // Fallback — simple fade
  return `
    ::view-transition-group(root) { animation-duration: 0.4s; }
    ::view-transition-new(root)   { animation: none; }
    ::view-transition-old(root)   { animation: none; z-index: -1; }
  `;
}

function injectStyles(css) {
  if (typeof document === 'undefined') return;
  let el = document.getElementById(STYLE_ID);
  if (!el) {
    el = document.createElement('style');
    el.id = STYLE_ID;
    document.head.appendChild(el);
  }
  el.textContent = css;
}

// ─────────────────────────────────────────────────────────────────────────────
// Main animated ThemeToggleButton
// Props:
//   variant  : 'circle' | 'rectangle'   (default: 'circle')
//   start    : position string           (default: 'top-right')
//   size     : number — icon diameter px (default: 36)
//   className: extra tailwind classes
// ─────────────────────────────────────────────────────────────────────────────
export default function ThemeToggleButton({
  variant = 'circle',
  start = 'top-right',
  size = 36,
  className = '',
}) {
  const darkMode = useFlowStore((s) => s.darkMode);
  const toggleDarkMode = useFlowStore((s) => s.toggleDarkMode);
  const [localDark, setLocalDark] = useState(darkMode);

  // Keep local state in sync
  useEffect(() => { setLocalDark(darkMode); }, [darkMode]);

  const handleToggle = useCallback(() => {
    const css = buildTransitionCSS(variant, start);
    injectStyles(css);

    const doToggle = () => {
      toggleDarkMode();
      setLocalDark((d) => !d);
    };

    if (!document.startViewTransition) {
      doToggle();
      return;
    }
    document.startViewTransition(doToggle);
  }, [variant, start, toggleDarkMode]);

  // Half-circle SVG icon — left half black, right half white (rotates on toggle)
  const iconStyle = {
    transition: 'transform 0.5s cubic-bezier(0.4,0,0.2,1)',
    transform: localDark ? 'rotate(-180deg)' : 'rotate(0deg)',
    width: size,
    height: size,
    display: 'block',
  };

  return (
    <button
      type="button"
      onClick={handleToggle}
      title={localDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
      aria-label="Toggle theme"
      style={{ width: size, height: size, display: 'flex', alignItems: 'center', justifyContent: 'center', borderRadius: '50%', border: 'none', cursor: 'pointer', overflow: 'hidden', flexShrink: 0 }}
      className={`transition-all active:scale-90 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 border border-[#e2e8f0] dark:border-slate-800 ${className}`}
    >
      {localDark ? (
        <Sun size={Math.round(size * 0.55)} className="text-amber-500 fill-amber-500 animate-in zoom-in-50 spin-in-12 duration-300" />
      ) : (
        <Moon size={Math.round(size * 0.5)} className="text-[#714B67] fill-[#714B67] animate-in zoom-in-50 spin-in-12 duration-300" />
      )}
    </button>
  );
}

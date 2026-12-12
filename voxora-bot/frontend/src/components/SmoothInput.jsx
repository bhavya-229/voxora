/**
 * SmoothInput — Animated spring caret for input fields
 * Adapted from Skiper106 (original concept by rudrodip / skiper-ui)
 * Uses framer-motion's useSpring + canvas text measurement for a buttery smooth caret.
 *
 * Usage:
 *   <SmoothInput
 *     type="text"            // "text" | "password" | "email" | "search" | etc.
 *     value={val}
 *     onChange={handleChange}
 *     placeholder="Type here..."
 *     className="..."        // classes go on the <input> itself
 *     wrapperClassName="..."  // classes on the outer <div>
 *     icon={<Mail size={16}/>} // optional left icon
 *     caretColor="#714B67"   // brand red caret (default)
 *   />
 *
 * The component is a CONTROLLED or UNCONTROLLED drop-in for <input>.
 * All unknown props are forwarded to the underlying <input>.
 */

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useMotionValue, useSpring, motion } from 'framer-motion';
import { Eye, EyeOff } from 'lucide-react';

const PASSWORD_CHAR =
  typeof navigator !== 'undefined' && /firefox|fxios/i.test(navigator.userAgent)
    ? '\u25CF'
    : '\u2022';

const SPRING_CONFIG = { stiffness: 500, damping: 30, mass: 0.5 };

export default function SmoothInput({
  className = '',
  wrapperClassName = '',
  value,
  defaultValue,
  onChange,
  onBlur,
  onFocus,
  type = 'text',
  placeholder,
  icon,
  caretColor = '#714B67',
  style,
  ...rest
}) {
  const [isPasswordVisible, setIsPasswordVisible] = useState(false);
  const isControlled = value !== undefined;
  const [internalValue, setInternalValue] = useState(defaultValue ?? '');
  const inputValue = isControlled ? String(value) : internalValue;

  /* Refs */
  const containerRef = useRef(null);
  const inputRef = useRef(null);
  const canvasRef = useRef(null);
  const ctxRef = useRef(null);
  const metricsRef = useRef(null);

  /* Spring caret */
  const caretX = useMotionValue(0);
  const caretOpacity = useMotionValue(0);
  const springCaretX = useSpring(caretX, SPRING_CONFIG);

  /* ── canvas metrics ── */
  const syncMetrics = useCallback(() => {
    const input = inputRef.current;
    const container = containerRef.current;
    if (!input || !container) return null;

    if (!canvasRef.current) {
      canvasRef.current = document.createElement('canvas');
      ctxRef.current = canvasRef.current.getContext('2d');
    }
    const ctx = ctxRef.current;
    if (!ctx) return null;

    const styles = window.getComputedStyle(input);
    const isPassword = input.type === 'password';
    const fontSize = styles.fontSize;
    const fontFamily = styles.fontFamily;
    // Firefox renders password dots larger — compensate
    const font =
      PASSWORD_CHAR === '\u2022' && isPassword && !/chrome|chromium|crios/i.test(navigator.userAgent)
        ? `${parseFloat(fontSize) + 6.25}px ${fontFamily}`
        : `${fontSize} ${fontFamily}`;

    ctx.font = font;

    const paddingLeft = parseFloat(styles.paddingLeft) || 0;
    const letterSpacing = parseFloat(styles.letterSpacing) || 0;
    const caretMargin = paddingLeft;
    const hasEyeButton = type === 'password';
    const maxMargin = (container.offsetWidth || 0) - (hasEyeButton ? 50 : 10);
    const pwCharWidth = isPassword ? ctx.measureText(PASSWORD_CHAR).width : null;

    metricsRef.current = { ctx, letterSpacing, caretMargin, maxMargin, isPassword, pwCharWidth };
    return metricsRef.current;
  }, []);

  /* ── measure text up to cursor ── */
  const measurePrefixWidth = useCallback((text, selectionStart) => {
    const metrics = metricsRef.current ?? syncMetrics();
    if (!metrics) return null;
    const { ctx, letterSpacing, caretMargin, maxMargin, isPassword, pwCharWidth } = metrics;

    const input = inputRef.current;
    let iconOffset = 0;
    if (input) {
      // Find the visual start of the text inside the input
      const computed = window.getComputedStyle(input);
      iconOffset = parseFloat(computed.paddingLeft) || 0;
    }

    let textWidth;
    if (isPassword && pwCharWidth !== null) {
      const n = selectionStart;
      textWidth = n > 0
        ? pwCharWidth * n + iconOffset + letterSpacing * (n - 1)
        : iconOffset;
    } else {
      const measured = ctx.measureText(text).width;
      textWidth = measured > 0
        ? measured + iconOffset + letterSpacing * Math.max(text.length - 1, 0)
        : iconOffset;
    }

    if (textWidth > maxMargin) return null;
    return textWidth;
  }, [syncMetrics]);

  /* ── move caret to current cursor pos ── */
  const updateCaret = useCallback((target) => {
    let ss = 0;
    let se = 0;
    try {
      ss = target.selectionStart ?? 0;
      se = target.selectionEnd ?? 0;
    } catch (e) {
      ss = target.value.length;
      se = target.value.length;
    }

    if (ss !== se || document.activeElement !== target) {
      caretOpacity.set(0);
      return;
    }

    const textBefore = target.value.slice(0, ss);
    const w = measurePrefixWidth(textBefore, ss);
    if (w === null) return;
    caretOpacity.set(1);
    caretX.set(w);
  }, [measurePrefixWidth, caretOpacity, caretX]);

  const updateCaretRef = useRef(updateCaret);
  updateCaretRef.current = updateCaret;

  /* re-position when value changes */
  useEffect(() => {
    const input = inputRef.current;
    if (input) {
      // Ensure metrics are synced when value changes
      syncMetrics();
      updateCaretRef.current(input);
    }
  }, [inputValue, syncMetrics]);

  /* global setup + cleanup */
  useEffect(() => {
    const input = inputRef.current;
    const container = containerRef.current;
    if (!input || !container) return;

    syncMetrics();

    const onSelection = () => {
      if (document.activeElement === input) updateCaretRef.current(input);
    };
    document.addEventListener('selectionchange', onSelection);

    const ro = new ResizeObserver(() => {
      syncMetrics();
      if (document.activeElement === input) updateCaretRef.current(input);
    });
    ro.observe(container);

    return () => {
      document.removeEventListener('selectionchange', onSelection);
      ro.disconnect();
      canvasRef.current = null;
      ctxRef.current = null;
    };
  }, [syncMetrics, type]);

  return (
    <div className={`relative w-full ${wrapperClassName}`}>
      {/* Optional left icon */}
      {icon && (
        <span className="absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none z-10 text-slate-400">
          {icon}
        </span>
      )}

      <div
        ref={containerRef}
        className="relative grid grid-cols-1"
        style={{ caretColor: 'transparent' }}
      >
        <input
          {...rest}
          ref={inputRef}
          type={type === 'email' || (type === 'password' && isPasswordVisible) ? 'text' : type}
          inputMode={type === 'email' ? 'email' : undefined}
          placeholder={placeholder}
          value={inputValue}
          style={style}
          className={[
            'col-start-1 col-end-2 row-start-1 row-end-2 bg-transparent outline-none',
            icon ? 'pl-11' : '',
            type === 'password' ? 'pr-11' : '',
            className,
          ].join(' ')}
          onChange={(e) => {
            if (!isControlled) setInternalValue(e.target.value);
            onChange?.(e);
          }}
          onFocus={(e) => {
            syncMetrics();
            updateCaretRef.current(e.currentTarget);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            caretOpacity.set(0);
            onBlur?.(e);
          }}
          onKeyUp={(e) => updateCaretRef.current(e.currentTarget)}
          onClick={(e) => updateCaretRef.current(e.currentTarget)}
        />

        {type === 'password' && (
          <button
            type="button"
            onClick={() => setIsPasswordVisible(!isPasswordVisible)}
            className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 transition-colors z-10 cursor-pointer flex items-center justify-center"
          >
            {isPasswordVisible ? <EyeOff size={16} /> : <Eye size={16} />}
          </button>
        )}

        {/* Animated spring caret */}
        <motion.div
          className="pointer-events-none col-start-1 col-end-2 row-start-1 row-end-2 w-[2px] self-center rounded-full"
          style={{
            x: springCaretX,
            opacity: caretOpacity,
            height: '1.1em',
            backgroundColor: caretColor,
            boxShadow: `0 0 6px ${caretColor}60`,
          }}
        />
      </div>
    </div>
  );
}

import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { Clock, X, Check } from 'lucide-react';
import {
  MeridiemPeriod,
  parse24HourTimeTo12Hour,
  format12HourTo24Hour,
  getClockHandAngle,
  resolveDialPointerToValue
} from '../utils/analogClockTimeUtils.ts';

interface AnalogClockTimePickerProps {
  value: string; // "HH:MM" or "HH:MM:SS"
  onChange: (newTime24: string) => void;
  buttonTestId?: string;
  modalTitle?: string;
  ariaLabel?: string;
}

const CLOCK_HOURS = [12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11] as const;
const CLOCK_MINUTE_STEPS = [0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55] as const;

export const AnalogClockTimePicker: React.FC<AnalogClockTimePickerProps> = ({
  value,
  onChange,
  buttonTestId = 'tob-clock-picker-btn',
  modalTitle = 'जन्म समय चुनें',
  ariaLabel = 'घड़ी से जन्म समय चुनें'
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [mode, setMode] = useState<'hour' | 'minute'>('hour');
  const parsed = parse24HourTimeTo12Hour(value);
  const [hour12, setHour12] = useState<number>(parsed.hour12);
  const [minute, setMinute] = useState<number>(parsed.minute);
  const [period, setPeriod] = useState<MeridiemPeriod>(parsed.period);
  const dialRef = useRef<HTMLDivElement | null>(null);
  const isDraggingRef = useRef<boolean>(false);

  // Sync internal state whenever external value changes or modal opens
  useEffect(() => {
    const next = parse24HourTimeTo12Hour(value);
    setHour12(next.hour12);
    setMinute(next.minute);
    setPeriod(next.period);
  }, [value, isOpen]);

  const applyTimeImmediately = (
    nextHour: number,
    nextMinute: number,
    nextPeriod: MeridiemPeriod
  ) => {
    setHour12(nextHour);
    setMinute(nextMinute);
    setPeriod(nextPeriod);
    onChange(format12HourTo24Hour(nextHour, nextMinute, nextPeriod));
  };

  const handleSelectHour = (h: number, autoAdvanceToMinute: boolean = true) => {
    applyTimeImmediately(h, minute, period);
    if (autoAdvanceToMinute) {
      setMode('minute');
    }
  };

  const handleSelectMinute = (m: number) => {
    const safeMin = ((m % 60) + 60) % 60;
    applyTimeImmediately(hour12, safeMin, period);
  };

  const handleSelectPeriod = (nextPeriod: MeridiemPeriod) => {
    applyTimeImmediately(hour12, minute, nextPeriod);
  };

  const handleDialPointer = (clientX: number, clientY: number, advanceOnRelease: boolean) => {
    if (!dialRef.current) return;
    const rect = dialRef.current.getBoundingClientRect();
    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;
    const val = resolveDialPointerToValue(mode, clientX, clientY, centerX, centerY);
    if (mode === 'hour') {
      handleSelectHour(val, advanceOnRelease);
    } else {
      handleSelectMinute(val);
    }
  };

  const handAngle = getClockHandAngle(mode, mode === 'hour' ? hour12 : minute);
  const dialRadiusPx = 86;

  const modalContent = isOpen ? (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={modalTitle}
      data-testid="analog-clock-picker-modal"
      onClick={() => setIsOpen(false)}
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-3 sm:p-4 font-devanagari"
    >
      <div
        onClick={e => e.stopPropagation()}
        className="w-full max-w-xs bg-white rounded-2xl border border-[#B7D2CB] shadow-2xl overflow-hidden"
      >
        {/* Header */}
        <div className="bg-[#0F766E] text-white px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4 text-[#FDE68A]" />
            <span className="text-sm font-extrabold tracking-wide">{modalTitle}</span>
          </div>
          <button
            type="button"
            data-testid="analog-clock-close-btn"
            aria-label="घड़ी बंद करें"
            onClick={() => setIsOpen(false)}
            className="p-1 rounded-lg border-0 bg-transparent text-white/85 hover:text-white hover:bg-white/15 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Digital Readout + AM/PM Selector */}
        <div className="bg-[#F6FBF9] px-4 py-3 border-b border-[#E2ECE8] flex items-center justify-between gap-2">
          <div className="flex items-center gap-1">
            <button
              type="button"
              data-testid="clock-mode-hour"
              aria-label="घंटे चुनें"
              onClick={() => setMode('hour')}
              className={`px-3 py-1.5 rounded-xl text-2xl font-extrabold font-mono transition-colors cursor-pointer ${
                mode === 'hour'
                  ? 'bg-[#0F766E] text-white border border-[#0F766E] shadow-xs'
                  : 'bg-white text-[#163B39] border border-[#E2ECE8] hover:border-[#0F766E]'
              }`}
            >
              {String(hour12).padStart(2, '0')}
            </button>
            <span className="text-2xl font-extrabold text-[#163B39] px-0.5">:</span>
            <button
              type="button"
              data-testid="clock-mode-minute"
              aria-label="मिनट चुनें"
              onClick={() => setMode('minute')}
              className={`px-3 py-1.5 rounded-xl text-2xl font-extrabold font-mono transition-colors cursor-pointer ${
                mode === 'minute'
                  ? 'bg-[#0F766E] text-white border border-[#0F766E] shadow-xs'
                  : 'bg-white text-[#163B39] border border-[#E2ECE8] hover:border-[#0F766E]'
              }`}
            >
              {String(minute).padStart(2, '0')}
            </button>
          </div>

          {/* AM / PM Toggle */}
          <div className="flex flex-col gap-1 bg-white p-1 rounded-xl border border-[#E2ECE8]">
            <button
              type="button"
              data-testid="clock-period-am"
              onClick={() => handleSelectPeriod('AM')}
              className={`px-2.5 py-1 rounded-lg border-0 text-xs font-extrabold transition-colors cursor-pointer ${
                period === 'AM'
                  ? 'bg-[#0F766E] text-white'
                  : 'bg-transparent text-[#4A6B68] hover:text-[#163B39]'
              }`}
            >
              AM
            </button>
            <button
              type="button"
              data-testid="clock-period-pm"
              onClick={() => handleSelectPeriod('PM')}
              className={`px-2.5 py-1 rounded-lg border-0 text-xs font-extrabold transition-colors cursor-pointer ${
                period === 'PM'
                  ? 'bg-[#C69C45] text-white'
                  : 'bg-transparent text-[#4A6B68] hover:text-[#163B39]'
              }`}
            >
              PM
            </button>
          </div>
        </div>

        {/* Mode Helper Label & Fine Minute Step Controls */}
        <div className="px-4 pt-2.5 flex items-center justify-between text-xs font-bold text-[#4A6B68]">
          <span>
            {mode === 'hour' ? '1. घंटा (Hour) चुनें:' : '2. मिनट (Minute) चुनें:'}
          </span>
          {mode === 'minute' && (
            <div className="flex items-center gap-1">
              <button
                type="button"
                data-testid="clock-minute-dec"
                onClick={() => handleSelectMinute(minute - 1)}
                className="px-2 py-0.5 rounded-md bg-[#F6FBF9] border border-[#E2ECE8] text-[#0F766E] hover:bg-[#CCFBF1]/40 font-bold cursor-pointer"
              >
                -1 मि॰
              </button>
              <button
                type="button"
                data-testid="clock-minute-inc"
                onClick={() => handleSelectMinute(minute + 1)}
                className="px-2 py-0.5 rounded-md bg-[#F6FBF9] border border-[#E2ECE8] text-[#0F766E] hover:bg-[#CCFBF1]/40 font-bold cursor-pointer"
              >
                +1 मि॰
              </button>
            </div>
          )}
        </div>

        {/* Analog Circular Clock Face */}
        <div className="p-4 flex items-center justify-center">
          <div
            ref={dialRef}
            data-testid="analog-clock-dial"
            onMouseDown={e => {
              isDraggingRef.current = true;
              handleDialPointer(e.clientX, e.clientY, false);
            }}
            onMouseMove={e => {
              if (!isDraggingRef.current) return;
              handleDialPointer(e.clientX, e.clientY, false);
            }}
            onMouseUp={e => {
              if (!isDraggingRef.current) return;
              isDraggingRef.current = false;
              handleDialPointer(e.clientX, e.clientY, true);
            }}
            onTouchStart={e => {
              if (e.touches.length === 1) {
                isDraggingRef.current = true;
                handleDialPointer(e.touches[0].clientX, e.touches[0].clientY, false);
              }
            }}
            onTouchMove={e => {
              if (isDraggingRef.current && e.touches.length === 1) {
                handleDialPointer(e.touches[0].clientX, e.touches[0].clientY, false);
              }
            }}
            onTouchEnd={e => {
              if (isDraggingRef.current && e.changedTouches.length > 0) {
                isDraggingRef.current = false;
                handleDialPointer(
                  e.changedTouches[0].clientX,
                  e.changedTouches[0].clientY,
                  true
                );
              }
            }}
            className="w-56 h-56 !rounded-full bg-[#F6FBF9] border-2 border-[#B7D2CB] shadow-inner relative select-none touch-none cursor-pointer"
          >
            {/* Clock Hand */}
            <div
              style={{
                transform: `translate(-50%, -100%) rotate(${handAngle}deg)`,
                transformOrigin: 'bottom center',
                height: `${dialRadiusPx}px`
              }}
              className="absolute left-1/2 top-1/2 w-0.5 bg-[#0F766E] pointer-events-none z-10 transition-transform duration-100"
            >
              <div className="w-2.5 h-2.5 !rounded-full bg-[#0F766E] -translate-x-1 -translate-y-1" />
            </div>

            {/* Center Pivot Dot */}
            <div className="w-3 h-3 !rounded-full bg-[#0F766E] border-2 border-white shadow-xs absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-20 pointer-events-none" />

            {/* Dial Numbers: Hours (12..11) or 5-Minute Steps (00..55) */}
            {mode === 'hour'
              ? CLOCK_HOURS.map((h, idx) => {
                  const angleRad = ((idx * 30 - 90) * Math.PI) / 180;
                  const x = Math.cos(angleRad) * dialRadiusPx;
                  const y = Math.sin(angleRad) * dialRadiusPx;
                  const isSelected = hour12 === h;
                  return (
                    <button
                      key={h}
                      type="button"
                      data-testid={`clock-hour-${h}`}
                      onClick={e => {
                        e.stopPropagation();
                        handleSelectHour(h, true);
                      }}
                      style={{
                        transform: `translate(calc(-50% + ${x}px), calc(-50% + ${y}px))`
                      }}
                      className={`absolute left-1/2 top-1/2 w-9 h-9 !rounded-full !border-0 text-xs sm:text-sm font-extrabold flex items-center justify-center transition-colors z-20 cursor-pointer ${
                        isSelected
                          ? 'bg-[#0F766E] text-white shadow-sm'
                          : 'bg-transparent text-[#163B39] hover:bg-[#CCFBF1]/70'
                      }`}
                    >
                      {h}
                    </button>
                  );
                })
              : CLOCK_MINUTE_STEPS.map((m, idx) => {
                  const angleRad = ((idx * 30 - 90) * Math.PI) / 180;
                  const x = Math.cos(angleRad) * dialRadiusPx;
                  const y = Math.sin(angleRad) * dialRadiusPx;
                  const isSelected = minute === m;
                  return (
                    <button
                      key={m}
                      type="button"
                      data-testid={`clock-minute-${m}`}
                      onClick={e => {
                        e.stopPropagation();
                        handleSelectMinute(m);
                      }}
                      style={{
                        transform: `translate(calc(-50% + ${x}px), calc(-50% + ${y}px))`
                      }}
                      className={`absolute left-1/2 top-1/2 w-9 h-9 !rounded-full !border-0 text-xs font-extrabold flex items-center justify-center transition-colors z-20 cursor-pointer ${
                        isSelected
                          ? 'bg-[#0F766E] text-white shadow-sm'
                          : 'bg-transparent text-[#163B39] hover:bg-[#CCFBF1]/70'
                      }`}
                    >
                      {String(m).padStart(2, '0')}
                    </button>
                  );
                })}
          </div>
        </div>

        {/* Footer Actions */}
        <div className="px-4 py-3 bg-[#F6FBF9] border-t border-[#E2ECE8] flex items-center justify-between gap-2">
          <span className="text-xs font-bold text-[#0F766E]">
            चयनित: {String(hour12).padStart(2, '0')}:{String(minute).padStart(2, '0')} {period}
          </span>
          <button
            type="button"
            data-testid="clock-confirm-btn"
            onClick={() => setIsOpen(false)}
            className="px-4 py-2 rounded-xl border-0 bg-[#0F766E] hover:bg-[#115E59] text-white text-xs font-extrabold flex items-center gap-1.5 shadow-2xs transition-colors cursor-pointer"
          >
            <Check className="w-3.5 h-3.5" />
            समय सेट करें
          </button>
        </div>
      </div>
    </div>
  ) : null;

  return (
    <>
      <button
        type="button"
        data-testid={buttonTestId}
        aria-label={ariaLabel}
        title={ariaLabel}
        onClick={() => {
          setMode('hour');
          setIsOpen(true);
        }}
        className={`shrink-0 p-1.5 sm:p-2 rounded-xl border transition-colors flex items-center justify-center cursor-pointer ${
          isOpen
            ? 'bg-[#0F766E] text-white border-[#0F766E]'
            : 'bg-[#F6FBF9] text-[#0F766E] border-[#E2ECE8] hover:border-[#0F766E] hover:bg-[#CCFBF1]/40'
        }`}
      >
        <Clock className="w-4 h-4" />
      </button>

      {modalContent && typeof document !== 'undefined'
        ? createPortal(modalContent, document.body)
        : modalContent}
    </>
  );
};

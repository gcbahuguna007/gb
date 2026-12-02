import React, { useState, useEffect, useRef } from 'react';
import { Calendar } from 'lucide-react';
import {
  formatIsoToDdMmYyyy,
  validateDateOfBirthDdMmYyyy,
  maskDateOfBirthInput,
  DOB_VALIDATION_ERROR_MESSAGE
} from '../engine/dateOfBirthEngine.ts';

interface DdMmYyyyDateFieldProps {
  id?: string;
  testId?: string;
  isoDate: string; // Canonical YYYY-MM-DD
  onValidIsoDateChange: (isoDate: string) => void;
  className?: string;
  required?: boolean;
  ariaLabel?: string;
}

/**
 * Reusable Birth Date input field that strictly displays and validates "DD/MM/YYYY",
 * supports automatic numeric masking ("21091997" -> "21/09/1997"), preserves cursor
 * position during edits, syncs with a native calendar picker in "DD/MM/YYYY", and
 * emits canonical "YYYY-MM-DD" without timezone shifts.
 */
export const DdMmYyyyDateField: React.FC<DdMmYyyyDateFieldProps> = ({
  id,
  testId,
  isoDate,
  onValidIsoDateChange,
  className = '',
  required = false,
  ariaLabel = 'जन्म तारीख (DD/MM/YYYY)'
}) => {
  const [displayValue, setDisplayValue] = useState<string>(() =>
    formatIsoToDdMmYyyy(isoDate, '')
  );
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const pickerRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const formatted = formatIsoToDdMmYyyy(isoDate, '');
    setDisplayValue(formatted);
    setErrorMsg(null);
  }, [isoDate]);

  const handleChange = (rawVal: string, selectionStart?: number | null) => {
    const masked = maskDateOfBirthInput(rawVal, displayValue, selectionStart);
    setDisplayValue(masked.value);

    if (typeof window !== 'undefined' && typeof window.requestAnimationFrame === 'function') {
      window.requestAnimationFrame(() => {
        if (inputRef.current && document.activeElement === inputRef.current) {
          try {
            inputRef.current.setSelectionRange(masked.cursor, masked.cursor);
          } catch {
            // Ignore selection errors
          }
        }
      });
    }

    const validation = validateDateOfBirthDdMmYyyy(masked.value);
    if (validation.isValid && validation.isoDate) {
      onValidIsoDateChange(validation.isoDate);
      setErrorMsg(null);
    } else if (masked.value.length === 10) {
      setErrorMsg(validation.errorMessage || DOB_VALIDATION_ERROR_MESSAGE);
    } else if (errorMsg) {
      setErrorMsg(null);
    }
  };

  const handleBlur = () => {
    const validation = validateDateOfBirthDdMmYyyy(displayValue);
    if (!validation.isValid || !validation.isoDate) {
      setErrorMsg(validation.errorMessage || DOB_VALIDATION_ERROR_MESSAGE);
    } else {
      onValidIsoDateChange(validation.isoDate);
      setDisplayValue(validation.formattedDdMmYyyy || formatIsoToDdMmYyyy(validation.isoDate));
      setErrorMsg(null);
    }
  };

  const handlePickerChange = (pickedIso: string) => {
    if (!pickedIso) return;
    const formatted = formatIsoToDdMmYyyy(pickedIso, '');
    const validation = validateDateOfBirthDdMmYyyy(formatted);
    if (validation.isValid && validation.isoDate && validation.formattedDdMmYyyy) {
      onValidIsoDateChange(validation.isoDate);
      setDisplayValue(validation.formattedDdMmYyyy);
      setErrorMsg(null);
    }
  };

  return (
    <div>
      <div className="relative flex items-center">
        <input
          ref={inputRef}
          id={id}
          data-testid={testId}
          aria-label={ariaLabel}
          aria-invalid={Boolean(errorMsg)}
          type="text"
          inputMode="numeric"
          autoComplete="bday"
          maxLength={10}
          required={required}
          value={displayValue}
          onChange={e => handleChange(e.target.value, e.target.selectionStart)}
          onBlur={handleBlur}
          placeholder="DD/MM/YYYY"
          className={`w-full pr-8 ${className} ${
            errorMsg ? 'border-rose-500 focus:border-rose-600 bg-rose-50/30' : ''
          }`}
        />
        <button
          type="button"
          aria-label="कैलेंडर से जन्म तारीख चुनें"
          onClick={() => {
            const picker = pickerRef.current;
            if (!picker) return;
            if (typeof (picker as HTMLInputElement & { showPicker?: () => void }).showPicker === 'function') {
              try {
                (picker as HTMLInputElement & { showPicker: () => void }).showPicker();
                return;
              } catch {
                // Fall back to focus/click
              }
            }
            picker.focus();
            picker.click();
          }}
          className="absolute right-2 p-1 rounded-md text-[#0F766E] hover:bg-[#CCFBF1]/50 transition-colors cursor-pointer"
          title="कैलेंडर चुनें (DD/MM/YYYY)"
        >
          <Calendar className="w-3.5 h-3.5" />
        </button>
        <input
          ref={pickerRef}
          type="date"
          tabIndex={-1}
          aria-hidden="true"
          min="1000-01-01"
          max="2999-12-31"
          value={isoDate}
          onChange={e => handlePickerChange(e.target.value)}
          className="sr-only pointer-events-none"
        />
      </div>
      {errorMsg && (
        <p
          role="alert"
          className="text-[11px] text-rose-600 font-semibold mt-1 leading-tight"
        >
          {errorMsg}
        </p>
      )}
    </div>
  );
};

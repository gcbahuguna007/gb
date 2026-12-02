import React from 'react';

interface TransitAnalysisUnavailableNoticeProps {
  analysisName: string;
  testId: string;
  timezoneId?: string;
  date: string;
  time: string;
  onDateChange: (date: string) => void;
  onTimeChange: (time: string) => void;
  onOpenGochar: () => void;
  hasValidTransit: boolean;
}

/**
 * Explain why a transit-dependent analysis is unavailable without inventing
 * ephemeris positions or reusing a stale report. The user can repair the
 * original input in place; calculation engines remain completely untouched.
 */
export const TransitAnalysisUnavailableNotice: React.FC<TransitAnalysisUnavailableNoticeProps> = ({
  analysisName,
  testId,
  timezoneId,
  date,
  time,
  onDateChange,
  onTimeChange,
  onOpenGochar,
  hasValidTransit
}) => (
  <section
    data-testid={testId}
    role="alert"
    className="rounded-xl border border-amber-300 bg-amber-50 p-3 sm:p-4 space-y-3 text-amber-950 font-devanagari"
  >
    <h3 className="text-sm font-extrabold">{analysisName} की जानकारी अभी उपलब्ध नहीं है</h3>
    <p className="text-xs leading-relaxed">
      {hasValidTransit
        ? 'इस समय प्रमाणित विश्लेषण तैयार नहीं हो पाया। किसी पुराने या अनुमानित परिणाम को नहीं दिखाया जा रहा है।'
        : `चुनी हुई गोचर तारीख़ या समय ${timezoneId || 'स्थानीय समय-क्षेत्र'} में अमान्य अथवा अस्पष्ट है। सही समय देने तक अनुमानित फल या ग्रह-स्थिति नहीं दिखाई जाएगी।`}
    </p>
    {!hasValidTransit && (
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        <label className="flex flex-col gap-1 text-xs font-bold">
          <span>गोचर तारीख़</span>
          <input type="date" value={date} onChange={e => onDateChange(e.target.value)}
            aria-label={`${analysisName} के लिए गोचर तारीख़ सुधारें`}
            className="w-full min-h-11 rounded-lg border border-amber-300 bg-white px-2 py-2 text-[#163B39]" />
        </label>
        <label className="flex flex-col gap-1 text-xs font-bold">
          <span>स्थानीय समय</span>
          <input type="time" value={time} onChange={e => onTimeChange(e.target.value)}
            aria-label={`${analysisName} के लिए गोचर समय सुधारें`}
            className="w-full min-h-11 rounded-lg border border-amber-300 bg-white px-2 py-2 text-[#163B39]" />
        </label>
      </div>
    )}
    <button type="button" onClick={onOpenGochar}
      className="min-h-11 rounded-lg bg-[#0F766E] px-4 py-2 text-xs font-extrabold text-white">
      गोचर विवरण खोलें
    </button>
  </section>
);

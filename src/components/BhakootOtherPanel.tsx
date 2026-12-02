import React from 'react';
import { evaluateBhakootOther } from '../engine/bhakootOtherRules.ts';

export function BhakootOtherPanel({ boySignIndex, girlSignIndex }: { boySignIndex: number; girlSignIndex: number }) {
  if (![boySignIndex,girlSignIndex].every(n => Number.isInteger(n) && n >= 0 && n < 12)) {
    return <p role="status" className="p-3 text-sm">जन्म चन्द्रराशि उपलब्ध होने पर अन्य मिलान विचार दिखेंगे।</p>;
  }
  const result = evaluateBhakootOther(boySignIndex + 1, girlSignIndex + 1);
  return <div className="p-3 sm:p-4 space-y-3 text-xs sm:text-sm text-[#163B39] bg-[#FFFDF8] border-b border-[#E2ECE8]">
    <h4 className="font-extrabold text-[#0F766E]">अन्य मिलान विचार</h4>
    <dl className="grid grid-cols-2 gap-x-3 gap-y-2">
      <dt>वर की चन्द्रराशि</dt><dd className="font-bold">{result.boySign}</dd>
      <dt>कन्या की चन्द्रराशि</dt><dd className="font-bold">{result.girlSign}</dd>
      <dt>वर से कन्या</dt><dd>{result.forward}वीं</dd>
      <dt>कन्या से वर</dt><dd>{result.reverse}वीं</dd>
      <dt>राशि-संबंध</dt><dd className="font-bold">{result.relation}</dd>
      <dt>चक्र वर्गीकरण</dt><dd>{result.group}</dd>
    </dl>
    
    <div className="space-y-2">
      {result.rules.map((rule,index) => <div key={index} className="rounded-lg border border-[#E2ECE8] bg-white p-2.5">
        <p>{rule.text}</p><p className="text-[11px] mt-1 text-[#4A6B68]">स्रोत: {rule.source}</p>
      </div>)}
    </div>
    {result.mixed && <p role="status" className="rounded-lg bg-amber-50 border border-amber-200 p-2.5 text-amber-900">मिश्रित पाठ-निर्देश: अनुकूल और प्रतिकूल नियम अथवा मतान्तर साथ मिले हैं। दिए अंश में इनकी प्राथमिकता स्पष्ट नहीं है।</p>}
    {result.pending.length > 0 && <div className="border-t border-[#E2ECE8] pt-2 space-y-1">
      <h5 className="font-bold">अतिरिक्त परिहार</h5>
      {result.pending.map(text => <p key={text}>{text}</p>)}
    </div>}
    <p className="text-[11px] text-[#4A6B68]">ये विवरण पाठ में दिए नियम और परिहार दिखाते हैं; इनसे 36 गुणों में अतिरिक्त अंक नहीं जुड़ते।</p>
  </div>;
}

/**
 * Comprehensive System Audit Report & Quality Assurance Modal (Phase 1 & 10)
 * Detailed breakdown of test status, mathematical engine verifications,
 * offline capabilities, Android APK readiness, and historical timezones.
 */

import React from 'react';
import { ShieldCheck, CheckCircle2, AlertCircle, Cpu, Globe2, Smartphone, FileCheck2, X, Lock } from 'lucide-react';
import { isCurrentUserAdmin, hasPermission } from '../engine/authSystem.ts';

interface Props {
  isOpen: boolean;
  onClose: () => void;
}

export const AuditReportModal: React.FC<Props> = ({ isOpen, onClose }) => {
  if (!isOpen) return null;
  const canInspectAudit = isCurrentUserAdmin() && hasPermission('audit:inspect');

  if (!canInspectAudit) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs font-devanagari animate-fade-in">
        <div className="bg-white rounded-3xl max-w-md w-full border border-[#FCA5A5] shadow-2xl space-y-4 p-6 text-center">
          <div className="w-12 h-12 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center mx-auto">
            <Lock className="w-6 h-6" />
          </div>
          <h3 className="text-base sm:text-lg font-extrabold text-[#163B39]">
            व्यवस्थापक विशेषाधिकार आवश्यक
          </h3>
          
          <button
            onClick={onClose}
            className="px-5 py-2 bg-[#0F766E] hover:bg-[#115E59] text-white rounded-xl text-xs font-bold transition-colors"
          >
            बन्द करें
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs font-devanagari animate-fade-in">
      <div className="bg-white rounded-3xl max-w-3xl w-full max-h-[90vh] overflow-y-auto border border-[#E2ECE8] shadow-2xl space-y-6 p-6">
        {/* Modal Header */}
        <div className="flex items-center justify-between border-b border-[#E2ECE8] pb-4">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-[#CCFBF1] text-[#0F766E] flex items-center justify-center">
              <FileCheck2 className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-lg sm:text-xl font-extrabold text-[#163B39]">
                प्रणाली ऑडिट एवं सत्यापन रिपोर्ट
              </h3>
              <p className="text-xs text-[#4A6B68]">
                ज्योतिषाचार्य गणेश बहुगुणा वैदिक कुण्डली प्रणाली
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-gray-100 hover:bg-gray-200 text-gray-600 flex items-center justify-center transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Audit Status Overview */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
          <div className="p-3 bg-emerald-50 rounded-2xl border border-emerald-200">
            <span className="text-[11px] text-emerald-800 block">TypeScript कम्पाइलेशन</span>
            <strong className="text-xs sm:text-sm text-emerald-950 font-bold flex items-center gap-1 mt-1">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              प्रकार-जाँच उपलब्ध
            </strong>
          </div>

          <div className="p-3 bg-emerald-50 rounded-2xl border border-emerald-200">
            <span className="text-[11px] text-emerald-800 block">ऑफ़लाइन गणना</span>
            <strong className="text-xs sm:text-sm text-emerald-950 font-bold flex items-center gap-1 mt-1">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              मुख्य गणना स्थानीय
            </strong>
          </div>

          <div className="p-3 bg-emerald-50 rounded-2xl border border-emerald-200">
            <span className="text-[11px] text-emerald-800 block">महायुग गणना</span>
            <strong className="text-xs sm:text-sm text-emerald-950 font-bold flex items-center gap-1 mt-1">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              BigInt-आधारित
            </strong>
          </div>

          <div className="p-3 bg-teal-50 rounded-2xl border border-teal-200">
            <span className="text-[11px] text-[#0F766E] block">सुरक्षा व निष्ठा</span>
            <strong className="text-xs sm:text-sm text-[#163B39] font-bold flex items-center gap-1 mt-1">
              <ShieldCheck className="w-4 h-4 text-[#0F766E]" />
              सुरक्षा जाँच जारी
            </strong>
          </div>
        </div>

        <p className="text-[11px] text-amber-900 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2 leading-relaxed">
          यह सुविधाओं और डेवलपर परीक्षणों का सारांश है, स्वतंत्र खगोलीय प्रमाणन या
          सभी परिस्थितियों में 100% सटीकता/सुरक्षा का प्रमाणपत्र नहीं। अंतिम जाँच
          संबंधित स्रोत संस्करण, वास्तविक फोन और अलग पंचांग संदर्भों पर आवश्यक है।
        </p>

        {/* Key Verification Sections */}
        <div className="space-y-4 text-xs">
          {/* 1. Six Modules Verification */}
          <div className="bg-[#F6FBF9] p-4 rounded-2xl border border-[#E2ECE8] space-y-2">
            <h4 className="font-bold text-[#163B39] text-sm flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#0F766E]" />
              1. मोबाइल होम स्क्रीन के 6 मुख्य कार्ड (सत्यापित क्रम)
            </h4>
            <ol className="list-decimal list-inside space-y-1 text-[#4A6B68] leading-relaxed">
              <li><strong>कुंडली (Kundli):</strong> D1 से D60 तक समस्त षोडशवर्ग, विंशोत्तरी दशा, षड्बल, अष्टकवर्ग (SAV 337), जैमिनी कारक, के.पी. उप-स्वामी।</li>
              <li><strong>कुंडली मिलान (Kundli Matching):</strong> अष्टकूट 36 गुण मिलान, नाड़ी-भकूट दोष परिहार, मांगलिक विचार व उभय पत्रिकाएं।</li>
              <li><strong>दैनिक पंचांग (Daily Panchang):</strong> दृक्-पंचांग तुल्य सूक्ष्म तिथि, वार, नक्षत्र, योग, करण, अभिजित, राहुकाल, दिन-रात्रि चौघड़िया।</li>
              <li><strong>शुभ मुहूर्त (Auspicious Muhurat):</strong> विवाह, गृह प्रवेश, वाहन, व्यापार, नामकरण, मुण्डन संस्कार के शुद्ध तिथिनुसार मुहूर्त।</li>
              <li><strong>दिशा यंत्र (Direction Yantra):</strong> 16 वास्तु क्षेत्र, 8 अष्टदिक्पाल, रीयल-टाइम कम्पस सेंसर एवं वास्तु शुभाशुभ कक्ष।</li>
              <li><strong>संकल्प (Sankalp):</strong> ब्रह्माण्डीय काल-मान, कल्प, मन्वन्तर, महायुग, विक्रम संवत, गोत्र व उद्देश्य युक्त शुद्ध वैदिक मन्त्र।</li>
            </ol>
          </div>

          {/* 2. Astronomical Accuracy & Historical Timezones */}
          <div className="bg-[#F6FBF9] p-4 rounded-2xl border border-[#E2ECE8] space-y-2">
            <h4 className="font-bold text-[#163B39] text-sm flex items-center gap-2">
              <Cpu className="w-4 h-4 text-[#0F766E]" />
              2. खगोलीय यथार्थता एवं ऑफ़लाइन गणना (Offline-First Calculation)
            </h4>
            <p className="text-[#4A6B68] leading-relaxed">
              चित्रापक्षीय (लाहिरी) अयनांश, बी.वी. रमण एवं के.पी. अयनांश शुद्ध गणितीय सूत्रों (आईएयू/लाहिरी बहुपद) द्वारा परिगणित हैं। किसी बाहरी सशुल्क एपीआई या सर्वर नेटवर्क पर निर्भरता नहीं है। सम्पूर्ण भारत के जनपदों एवं विश्व के प्रमुख नगरों का अक्षांश, देशान्तर व मानक समय अंतर्निहित है।
            </p>
          </div>

          {/* 3. Android Optimization & Back Button Handling */}
          <div className="bg-[#F6FBF9] p-4 rounded-2xl border border-[#E2ECE8] space-y-2">
            <h4 className="font-bold text-[#163B39] text-sm flex items-center gap-2">
              <Smartphone className="w-4 h-4 text-[#0F766E]" />
              3. एण्ड्रॉयड ऑप्टिमाइजेशन व हार्डवेयर बैक बटन (Android Back Button)
            </h4>
            <p className="text-[#4A6B68] leading-relaxed">
              पूर्ण-स्क्रीन मोबाइल नेविगेशन में ब्राउज़र एवं एण्ड्रॉयड हार्डवेयर बैक बटन (popstate event listener) सक्रिय है। जब भी यूजर किसी भी मॉड्यूल के भीतर होता है, बैक बटन दबाने पर मुख्य होम स्क्रीन पर सहजता से वापसी सुनिश्चित होती है।
            </p>
          </div>

          {/* 4. Transparency on APK */}
          <div className="bg-amber-50/70 p-4 rounded-2xl border border-amber-200 space-y-1.5 text-amber-950">
            <h4 className="font-bold text-sm flex items-center gap-2 text-amber-900">
              <AlertCircle className="w-4 h-4 text-amber-700" />
              4. एण्ड्रॉयड एपीके (APK) एवं बिल्ड स्थिति सम्बन्धी पारदर्शी घोषणा
            </h4>
            <p className="leading-relaxed">
              वेब बिल्ड और Android स्रोत होना हस्ताक्षरित APK का प्रमाण नहीं है। Android SDK/JDK उपलब्ध होने पर
              `npx cap sync android` के बाद Android Studio में build, device install और offline परीक्षण करें।
              Release APK के लिए अलग signing configuration भी जरूरी है।
            </p>
          </div>
        </div>

        {/* Modal Close Button */}
        <div className="flex justify-end pt-2 border-t border-[#E2ECE8]">
          <button
            onClick={onClose}
            className="px-6 py-2.5 bg-[#0F766E] hover:bg-[#115E59] text-white rounded-xl text-xs font-bold transition-colors shadow-xs"
          >
            सत्यापन रिपोर्ट स्वीकार करें
          </button>
        </div>
      </div>
    </div>
  );
};

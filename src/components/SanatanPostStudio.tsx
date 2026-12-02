/**
 * Sanatan Dharma & Jyotish Knowledge Post Studio (सनातन धर्म एवं ज्योतिष ज्ञान पोस्ट स्टूडियो)
 * Professional personalized posters with automated user profile branding,
 * category-wise accordion, real-time mantra search, expandable cards,
 * privacy controls, multi-template selector, high-res canvas export & sharing.
 */

import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  UserProfile, getActiveUser, getEffectiveBrandingName, savePosterToHistory,
  getUserPosters, SavedPosterRecord, deletePosterFromHistory
} from '../engine/authSystem.ts';
import { POSTER_TEMPLATES, PosterTemplate } from '../engine/posterTemplates.ts';
import {
  Download, Share2, Sparkles, User, ShieldCheck, Check,
  Settings, ArrowLeft, Palette, CheckCircle2,
  Trash2, FileImage, Layers, Search, ChevronDown, ChevronUp,
  Folder, BookOpen, Sliders, ArrowRight
} from 'lucide-react';

interface Props {
  onBack?: () => void;
  onOpenAuthModal?: () => void;
}

export const SanatanPostStudio: React.FC<Props> = React.memo(({
  onBack,
  onOpenAuthModal
}) => {
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(null);
  const [selectedTemplate, setSelectedTemplate] = useState<PosterTemplate>(POSTER_TEMPLATES[0]);
  const [customTitle, setCustomTitle] = useState(POSTER_TEMPLATES[0].title);
  const [customSubTitle, setCustomSubTitle] = useState(POSTER_TEMPLATES[0].subTitle);
  const [customShloka, setCustomShloka] = useState(POSTER_TEMPLATES[0].sanskritShloka);
  const [customMeaning, setCustomMeaning] = useState(POSTER_TEMPLATES[0].hindiMeaning);
  const [customTagline, setCustomTagline] = useState(POSTER_TEMPLATES[0].tagline);

  // Search & Accordion State
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedCategories, setExpandedCategories] = useState<Record<string, boolean>>({
    'suprabhat': true,
    'shiva': true
  });
  const [expandedMantraIds, setExpandedMantraIds] = useState<Record<string, boolean>>({});

  // Active branding toggles for this poster (initialized from user profile)
  const [brandingToggles, setBrandingToggles] = useState({
    showProfessionalName: true,
    showDesignation: true,
    showPhoto: true,
    showOrganization: true,
    showPhone: false, // Strict privacy: opt-in only
    showLogo: true,
    showQrCode: false
  });

  // Color theme selection
  const [themeGradient, setThemeGradient] = useState<'teal' | 'saffron' | 'royal' | 'navy' | 'maroon'>('teal');

  // Export & Feedback states
  const [isExporting, setIsExporting] = useState(false);
  const [exportSuccessMessage, setExportSuccessMessage] = useState('');
  const [savedHistory, setSavedHistory] = useState<SavedPosterRecord[]>([]);
  const [activeTab, setActiveTab] = useState<'studio' | 'history'>('studio');

  const posterCardRef = useRef<HTMLDivElement>(null);
  const previewSectionRef = useRef<HTMLDivElement>(null);

  // Load authenticated user and their isolated history
  useEffect(() => {
    loadUserData();
  }, []);

  const loadUserData = () => {
    const u = getActiveUser();
    setCurrentUser(u);
    if (u) {
      setBrandingToggles({
        showProfessionalName: u.branding.showProfessionalName,
        showDesignation: u.branding.showDesignation,
        showPhoto: u.branding.showPhoto,
        showOrganization: u.branding.showOrganization,
        showPhone: u.branding.showPhone,
        showLogo: u.branding.showLogo,
        showQrCode: u.branding.showQrCode
      });
      setSavedHistory(getUserPosters(u.id));
    }
  };

  const handleSelectTemplate = (tmpl: PosterTemplate, scrollToPreview = false) => {
    setSelectedTemplate(tmpl);
    setCustomTitle(tmpl.title);
    setCustomSubTitle(tmpl.subTitle);
    setCustomShloka(tmpl.sanskritShloka);
    setCustomMeaning(tmpl.hindiMeaning);
    setCustomTagline(tmpl.tagline);

    if (scrollToPreview && previewSectionRef.current) {
      previewSectionRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const toggleCategoryExpand = (catId: string) => {
    setExpandedCategories(prev => ({
      ...prev,
      [catId]: !prev[catId]
    }));
  };

  const toggleMantraExpand = (e: React.MouseEvent, tmplId: string) => {
    e.stopPropagation();
    setExpandedMantraIds(prev => ({
      ...prev,
      [tmplId]: !prev[tmplId]
    }));
  };

  const getBrandingDisplayName = () => {
    if (!currentUser) return 'ज्योतिषाचार्य गणेश बहुगुणा';
    if (brandingToggles.showProfessionalName && currentUser.professionalName?.trim()) {
      return currentUser.professionalName.trim();
    }
    return currentUser.loginName || 'ज्योतिषाचार्य गणेश बहुगुणा';
  };

  const getGradientClass = () => {
    switch (themeGradient) {
      case 'saffron':
        return 'from-[#7c2d12] via-[#ea580c] to-[#9a3412]';
      case 'royal':
        return 'from-[#1e1b4b] via-[#4338ca] to-[#312e81]';
      case 'navy':
        return 'from-[#0f172a] via-[#1e293b] to-[#020617]';
      case 'maroon':
        return 'from-[#4c0519] via-[#881337] to-[#2a040f]';
      case 'teal':
      default:
        return 'from-[#0F766E] via-[#115E59] to-[#042f2e]';
    }
  };

  // Group templates by category
  const categoriesList = useMemo(() => {
    const categoriesMap: Record<string, { id: string; labelHindi: string; items: PosterTemplate[] }> = {
      suprabhat: { id: 'suprabhat', labelHindi: 'सुप्रभात एवं प्रेरणा', items: [] },
      shiva: { id: 'shiva', labelHindi: 'शिव आराधना', items: [] },
      vishnu: { id: 'vishnu', labelHindi: 'विष्णु आराधना', items: [] },
      devi: { id: 'devi', labelHindi: 'देवी उपासना', items: [] },
      festival: { id: 'festival', labelHindi: 'पर्व एवं व्रत विशेष', items: [] },
      jyotish: { id: 'jyotish', labelHindi: 'ज्योतिष संदेश एवं पंचांग', items: [] },
      vastu: { id: 'vastu', labelHindi: 'वास्तु शास्त्र परामर्श', items: [] }
    };

    POSTER_TEMPLATES.forEach(tmpl => {
      const q = searchQuery.trim().toLowerCase();
      if (!q || tmpl.title.toLowerCase().includes(q) || tmpl.sanskritShloka.toLowerCase().includes(q) || tmpl.hindiMeaning.toLowerCase().includes(q) || tmpl.categoryHindi.toLowerCase().includes(q)) {
        if (categoriesMap[tmpl.category]) {
          categoriesMap[tmpl.category].items.push(tmpl);
        } else {
          categoriesMap.suprabhat.items.push(tmpl);
        }
      }
    });

    return Object.values(categoriesMap).filter(cat => cat.items.length > 0);
  }, [searchQuery]);

  /**
   * Draw high-resolution poster to canvas and export as PNG
   */
  const handleExportPNG = async () => {
    setIsExporting(true);
    setExportSuccessMessage('');

    try {
      const canvas = document.createElement('canvas');
      const width = 1080;
      const height = 1350; // 4:5 Instagram / WhatsApp portrait standard
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');

      if (!ctx) throw new Error('Canvas 2D context unavailable');

      // 1. Background Gradient
      const grad = ctx.createLinearGradient(0, 0, width, height);
      if (themeGradient === 'saffron') {
        grad.addColorStop(0, '#7c2d12');
        grad.addColorStop(0.5, '#ea580c');
        grad.addColorStop(1, '#451a03');
      } else if (themeGradient === 'royal') {
        grad.addColorStop(0, '#1e1b4b');
        grad.addColorStop(0.5, '#3730a3');
        grad.addColorStop(1, '#0f172a');
      } else if (themeGradient === 'navy') {
        grad.addColorStop(0, '#0f172a');
        grad.addColorStop(0.5, '#1e293b');
        grad.addColorStop(1, '#020617');
      } else if (themeGradient === 'maroon') {
        grad.addColorStop(0, '#4c0519');
        grad.addColorStop(0.5, '#881337');
        grad.addColorStop(1, '#1e050c');
      } else {
        grad.addColorStop(0, '#0F766E');
        grad.addColorStop(0.5, '#115E59');
        grad.addColorStop(1, '#042f2e');
      }
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, width, height);

      // 2. Sacred Border & Ornaments
      ctx.strokeStyle = '#C69C45';
      ctx.lineWidth = 14;
      ctx.strokeRect(30, 30, width - 60, height - 60);

      ctx.strokeStyle = '#FEF3C7';
      ctx.lineWidth = 3;
      ctx.strokeRect(48, 48, width - 96, height - 96);

      // Corner ornaments
      const corners = [
        [55, 55],
        [width - 55, 55],
        [55, height - 55],
        [width - 55, height - 55]
      ];
      ctx.fillStyle = '#C69C45';
      corners.forEach(([cx, cy]) => {
        ctx.beginPath();
        ctx.arc(cx, cy, 12, 0, Math.PI * 2);
        ctx.fill();
      });

      // 3. Top Vedic Header
      ctx.fillStyle = '#C69C45';
      ctx.font = 'bold 32px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('॥ श्री गणेशाय नमः ॥ ॐ नमो भगवते वासुदेवाय ॥', width / 2, 120);

      // Category Pill
      ctx.fillStyle = 'rgba(255, 255, 255, 0.15)';
      ctx.beginPath();
      ctx.roundRect((width - 450) / 2, 145, 450, 48, 24);
      ctx.fill();
      ctx.fillStyle = '#FEF3C7';
      ctx.font = 'bold 22px sans-serif';
      ctx.fillText(selectedTemplate.categoryHindi, width / 2, 177);

      // Title & Subtitle
      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 48px sans-serif';
      ctx.fillText(customTitle, width / 2, 260);

      ctx.fillStyle = '#FEF3C7';
      ctx.font = '28px sans-serif';
      ctx.fillText(customSubTitle, width / 2, 310);

      // Decorative divider
      ctx.strokeStyle = '#C69C45';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(width / 2 - 200, 340);
      ctx.lineTo(width / 2 + 200, 340);
      ctx.stroke();

      // 4. Sanskrit Shloka Box
      ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
      ctx.beginPath();
      ctx.roundRect(80, 380, width - 160, 260, 30);
      ctx.fill();
      ctx.strokeStyle = '#C69C45';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = '#FEF3C7';
      ctx.font = 'bold 36px serif';
      wrapText(ctx, customShloka, width / 2, 460, width - 240, 52);

      // 5. Hindi Meaning
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '26px sans-serif';
      wrapText(ctx, customMeaning, width / 2, 700, width - 200, 42);

      // 6. Tagline
      ctx.fillStyle = '#FEF3C7';
      ctx.font = 'italic bold 26px sans-serif';
      ctx.fillText(`“ ${customTagline} ”`, width / 2, 980);

      // 7. AUTOMATIC BRANDING BAR (Bottom 250px)
      const barTop = height - 250;
      ctx.fillStyle = 'rgba(0, 0, 0, 0.65)';
      ctx.beginPath();
      ctx.roundRect(50, barTop, width - 100, 190, 24);
      ctx.fill();
      ctx.strokeStyle = '#C69C45';
      ctx.lineWidth = 3;
      ctx.stroke();

      const brandingName = getBrandingDisplayName();
      const designation = currentUser?.designation || 'वैदिक ज्योतिषी एवं वास्तु विशेषज्ञ';
      const organization = currentUser?.organization || 'श्री गणेश वैदिक शोध प्रतिष्ठान';
      const phone = currentUser?.phone || '';

      let textStartX = 200;

      // Draw Photo if enabled
      if (brandingToggles.showPhoto && currentUser?.photoUrl) {
        try {
          const img = await loadImage(currentUser.photoUrl);
          ctx.save();
          ctx.beginPath();
          ctx.arc(130, barTop + 95, 60, 0, Math.PI * 2);
          ctx.closePath();
          ctx.clip();
          ctx.drawImage(img, 70, barTop + 35, 120, 120);
          ctx.restore();

          // Gold ring
          ctx.strokeStyle = '#C69C45';
          ctx.lineWidth = 6;
          ctx.beginPath();
          ctx.arc(130, barTop + 95, 60, 0, Math.PI * 2);
          ctx.stroke();
          textStartX = 220;
        } catch {
          textStartX = 90;
        }
      } else {
        textStartX = 90;
      }

      ctx.textAlign = 'left';
      // Brand Name
      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 36px sans-serif';
      ctx.fillText(brandingName, textStartX, barTop + 65);

      // Designation
      if (brandingToggles.showDesignation) {
        ctx.fillStyle = '#FEF3C7';
        ctx.font = '24px sans-serif';
        ctx.fillText(designation, textStartX, barTop + 105);
      }

      // Organization & Optional Phone
      ctx.fillStyle = '#CBD5E1';
      ctx.font = '22px sans-serif';
      let detailsLine = '';
      if (brandingToggles.showOrganization) {
        detailsLine += organization;
      }
      if (brandingToggles.showPhone && phone) {
        detailsLine += detailsLine ? `  •  सम्पर्क: ${phone}` : `सम्पर्क: ${phone}`;
      }
      if (detailsLine) {
        ctx.fillText(detailsLine, textStartX, barTop + 145);
      }

      // Generate Data URL and trigger download
      const dataUrl = canvas.toDataURL('image/png');
      const link = document.createElement('a');
      link.download = `Vedic_Post_${Date.now()}.png`;
      link.href = dataUrl;
      link.click();

      // Save to user's isolated history
      if (currentUser) {
        savePosterToHistory({
          userId: currentUser.id,
          title: customTitle,
          category: selectedTemplate.categoryHindi,
          brandingSnapshot: {
            nameUsed: brandingName,
            designationUsed: brandingToggles.showDesignation ? designation : undefined,
            organizationUsed: brandingToggles.showOrganization ? organization : undefined,
            phoneIncluded: brandingToggles.showPhone && !!phone,
            photoIncluded: brandingToggles.showPhoto && !!currentUser.photoUrl
          },
          thumbnailUrl: dataUrl
        });
        setSavedHistory(getUserPosters(currentUser.id));
      }

      setExportSuccessMessage('ज्ञान पोस्टर सफलतापूर्वक तैयार एवं डाउनलोड किया गया!');
      setTimeout(() => setExportSuccessMessage(''), 4000);
    } catch (err: unknown) {
      alert('पोस्टर निर्यात में त्रुटि: ' + (err instanceof Error ? err.message : 'Unknown error'));
    } finally {
      setIsExporting(false);
    }
  };

  /**
   * Helper to wrap text inside canvas
   */
  const wrapText = (
    ctx: CanvasRenderingContext2D,
    text: string,
    x: number,
    y: number,
    maxWidth: number,
    lineHeight: number
  ) => {
    const words = text.split(' ');
    let line = '';
    let currentY = y;

    for (let n = 0; n < words.length; n++) {
      const testLine = line + words[n] + ' ';
      const metrics = ctx.measureText(testLine);
      const testWidth = metrics.width;
      if (testWidth > maxWidth && n > 0) {
        ctx.fillText(line, x, currentY);
        line = words[n] + ' ';
        currentY += lineHeight;
      } else {
        line = testLine;
      }
    }
    ctx.fillText(line, x, currentY);
  };

  const loadImage = (src: string): Promise<HTMLImageElement> => {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => resolve(img);
      img.onerror = reject;
      img.src = src;
    });
  };

  const handleShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: customTitle,
          text: `${customTitle}\n\n${customShloka}\n\n${customMeaning}\n\n— ${getBrandingDisplayName()}`
        });
      } catch {
        // User canceled share
      }
    } else {
      navigator.clipboard.writeText(`${customTitle}\n\n${customShloka}\n\n${customMeaning}\n\n— ${getBrandingDisplayName()}`);
      alert('पोस्टर का सन्देश क्लिपबोर्ड में कॉपी किया गया!');
    }
  };

  const handleDeleteHistory = (posterId: string) => {
    if (currentUser) {
      deletePosterFromHistory(currentUser.id, posterId);
      setSavedHistory(getUserPosters(currentUser.id));
    }
  };

  return (
    <div className="space-y-2.5 sm:space-y-3 pb-20 sm:pb-10 font-sans px-3 sm:px-4 max-w-7xl mx-auto">
      {/* 1. Compact Studio Header */}
      <div className="bg-white rounded-2xl p-3 sm:p-3.5 border border-[#E2ECE8] shadow-2xs flex items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-[#CCFBF1] text-[#0F766E] flex items-center justify-center shrink-0">
            <Palette className="w-4 h-4 sm:w-4.5 sm:h-4.5" />
          </div>
          <div className="min-w-0">
            <h2 className="text-[15px] sm:text-base font-extrabold text-[#163B39] truncate leading-tight">
              भक्ति एवं ज्योतिष पोस्ट स्टूडियो
            </h2>
            <p className="text-[11px] sm:text-xs text-[#4A6B68] truncate">
              दैनिक सुविचार, पर्व व ज्योतिष ज्ञान के स्वतः ब्रांडेड पोस्टर्स
            </p>
          </div>
        </div>

        {onOpenAuthModal && (
          <button
            onClick={onOpenAuthModal}
            className="px-2.5 py-1.5 bg-[#0F766E] text-white hover:bg-[#115E59] rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 shadow-2xs shrink-0 cursor-pointer"
          >
            <Settings className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{currentUser ? 'ब्रांडिंग सेटिंग्स' : 'लॉगिन'}</span>
            <span className="sm:hidden">सेटिंग्स</span>
          </button>
        )}
      </div>

      {/* 2. Compact Profile & Branding Status Card */}
      <div className="bg-white p-2.5 sm:p-3 rounded-2xl border border-[#E2ECE8] shadow-2xs flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-[#0F766E] text-white flex items-center justify-center font-bold text-sm shadow-2xs overflow-hidden border border-[#C69C45] shrink-0">
            {currentUser?.photoUrl ? (
              <img src={currentUser.photoUrl} alt="User" className="w-full h-full object-cover" />
            ) : (
              currentUser?.loginName?.[0]?.toUpperCase() || 'U'
            )}
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 flex-wrap">
              <strong className="text-xs sm:text-sm text-[#163B39] truncate">
                {getBrandingDisplayName()}
              </strong>
              <span className="px-1.5 py-0.5 rounded bg-[#CCFBF1] text-[#0F766E] text-[10px] font-bold">
                सक्रिय ब्रांडिंग
              </span>
            </div>
            <span className="text-[#4A6B68] text-[11px] block truncate">
              {currentUser
                ? `लॉगिन: ${currentUser.loginName} (${currentUser.email})`
                : 'अतिथि मोड — व्यक्तिगत विवरण हेतु लॉगिन करें'}
            </span>
          </div>
        </div>

        <div data-testid="sanatan-post-tabbar" className="flex items-center gap-1.5 shrink-0">
          <button
            onClick={() => setActiveTab('studio')}
            data-active={activeTab === 'studio'}
            className={`h-9 px-3 rounded-xl text-xs font-bold transition-all flex items-center cursor-pointer ${
              activeTab === 'studio'
                ? 'bg-[#0F766E] text-white shadow-2xs'
                : 'bg-[#F6FBF9] text-[#163B39] border border-[#E2ECE8] hover:bg-[#E2ECE8]'
            }`}
          >
            पोस्टर सम्पादक
          </button>
          <button
            onClick={() => setActiveTab('history')}
            data-active={activeTab === 'history'}
            className={`h-9 px-3 rounded-xl text-xs font-bold transition-all flex items-center cursor-pointer ${
              activeTab === 'history'
                ? 'bg-[#0F766E] text-white shadow-2xs'
                : 'bg-[#F6FBF9] text-[#163B39] border border-[#E2ECE8] hover:bg-[#E2ECE8]'
            }`}
          >
            सहेजे गए पोस्टर्स ({savedHistory.length})
          </button>
        </div>
      </div>

      {exportSuccessMessage && (
        <div className="p-3 bg-emerald-50 text-emerald-800 border border-emerald-200 rounded-2xl font-bold text-xs flex items-center gap-2 animate-fade-in shadow-2xs">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          {exportSuccessMessage}
        </div>
      )}

      {/* 3. Main Studio Viewport */}
      {activeTab === 'studio' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 sm:gap-4">
          {/* Left Column: Categorized Topic Accordion & Controls (5 cols) */}
          <div className="lg:col-span-5 space-y-2.5 sm:space-y-3">
            {/* Search & Topic Selector Header */}
            <div className="bg-white p-3 sm:p-3.5 rounded-2xl border border-[#E2ECE8] shadow-2xs space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="font-extrabold text-xs sm:text-sm text-[#163B39] flex items-center gap-1.5">
                  <Layers className="w-4 h-4 text-[#0F766E]" />
                  <span>पोस्ट विषय एवं मंत्र चयन</span>
                </h3>
                <span className="text-[10px] font-bold text-[#0F766E] bg-[#CCFBF1] px-2 py-0.5 rounded-full">
                  {POSTER_TEMPLATES.length} उपलब्ध
                </span>
              </div>

              {/* Real-time Search Bar */}
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-[#4A6B68] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="मंत्र, विषय या पोस्ट नाम खोजें..."
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                  className="w-full pl-8 pr-3 py-1.5 rounded-xl border border-[#E2ECE8] bg-[#F6FBF9] text-xs text-[#163B39] focus:outline-none focus:border-[#0F766E]"
                />
              </div>

              {/* Categorized Accordion List */}
              <div className="space-y-2 pt-1 max-h-[460px] overflow-y-auto pr-0.5">
                {categoriesList.length === 0 ? (
                  <div className="text-center py-6 text-xs text-[#4A6B68]">
                    कोई मिलता-जुलता मंत्र या विषय नहीं मिला।
                  </div>
                ) : (
                  categoriesList.map(cat => {
                    const isExpanded = expandedCategories[cat.id] ?? true;
                    return (
                      <div key={cat.id} className="border border-[#E2ECE8] rounded-xl overflow-hidden bg-white">
                        {/* Category Accordion Header */}
                        <button
                          type="button"
                          onClick={() => toggleCategoryExpand(cat.id)}
                          className="w-full px-3 py-2 bg-[#F6FBF9] hover:bg-[#CCFBF1]/20 flex items-center justify-between text-xs font-bold text-[#163B39] transition-all cursor-pointer"
                        >
                          <span className="flex items-center gap-1.5">
                            <Folder className="w-3.5 h-3.5 text-[#0F766E]" />
                            <span>{cat.labelHindi}</span>
                            <span className="text-[10px] bg-white text-[#0F766E] px-1.5 py-0.2 rounded border border-[#E2ECE8]">
                              {cat.items.length}
                            </span>
                          </span>
                          {isExpanded ? (
                            <ChevronUp className="w-3.5 h-3.5 text-[#4A6B68]" />
                          ) : (
                            <ChevronDown className="w-3.5 h-3.5 text-[#4A6B68]" />
                          )}
                        </button>

                        {/* Category Items List */}
                        {isExpanded && (
                          <div className="p-1.5 space-y-1.5 bg-white border-t border-[#E2ECE8]">
                            {cat.items.map(tmpl => {
                              const isSelected = selectedTemplate.id === tmpl.id;
                              const isMantraExpanded = expandedMantraIds[tmpl.id] ?? false;

                              return (
                                <div
                                  key={tmpl.id}
                                  onClick={() => handleSelectTemplate(tmpl)}
                                  className={`p-2.5 rounded-xl border transition-all cursor-pointer min-h-[72px] sm:min-h-[80px] flex flex-col justify-between ${
                                    isSelected
                                      ? 'border-[#0F766E] bg-[#CCFBF1]/40 shadow-2xs ring-1 ring-[#0F766E]'
                                      : 'border-[#E2ECE8] bg-[#F6FBF9] hover:bg-white hover:border-[#0F766E]/50'
                                  }`}
                                >
                                  <div className="flex items-start justify-between gap-1.5">
                                    <div className="min-w-0 flex-1">
                                      <div className="flex items-center gap-1.5">
                                        <strong className="text-xs sm:text-sm font-bold text-[#163B39] truncate">
                                          {tmpl.title}
                                        </strong>
                                      </div>
                                      <p className="text-[11px] text-[#4A6B68] mt-0.5 truncate">
                                        {tmpl.subTitle}
                                      </p>
                                    </div>

                                    {isSelected ? (
                                      <span className="p-1 bg-[#0F766E] text-white rounded-lg shrink-0">
                                        <Check className="w-3.5 h-3.5" />
                                      </span>
                                    ) : (
                                      <button
                                        type="button"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          handleSelectTemplate(tmpl, true);
                                        }}
                                        className="px-2 py-1 bg-[#0F766E]/10 hover:bg-[#0F766E] text-[#0F766E] hover:text-white rounded-lg text-[10px] font-bold transition-all shrink-0 flex items-center gap-0.5"
                                      >
                                        <span>चुनें</span>
                                        <ArrowRight className="w-3 h-3" />
                                      </button>
                                    )}
                                  </div>

                                  {/* Shloka Text & Expand Option */}
                                  <div className="mt-1.5 pt-1.5 border-t border-[#E2ECE8]/60 flex flex-col gap-1">
                                    <p className={`text-[11px] font-devanagari text-[#163B39] leading-relaxed ${isMantraExpanded ? '' : 'line-clamp-2'}`}>
                                      {tmpl.sanskritShloka}
                                    </p>
                                    <div className="flex items-center justify-between pt-0.5">
                                      <button
                                        type="button"
                                        onClick={(e) => toggleMantraExpand(e, tmpl.id)}
                                        className="text-[10px] font-bold text-[#0F766E] hover:underline"
                                      >
                                        {isMantraExpanded ? 'कम देखें' : 'पूरा पाठ देखें'}
                                      </button>
                                      <span className="text-[9px] text-[#4A6B68] italic truncate max-w-[150px]">
                                        {tmpl.tagline}
                                      </span>
                                    </div>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            {/* Poster Theme Color Selector */}
            <div className="bg-white p-3 rounded-2xl border border-[#E2ECE8] shadow-2xs space-y-2 text-xs">
              <h3 className="font-extrabold text-xs text-[#163B39] flex items-center gap-1.5">
                <Palette className="w-3.5 h-3.5 text-[#C69C45]" />
                <span>पोस्टर रंग संयोजन (Gradients)</span>
              </h3>
              <div className="grid grid-cols-5 gap-1.5">
                {(['teal', 'saffron', 'royal', 'navy', 'maroon'] as const).map(g => {
                  const labels = { teal: 'टील', saffron: 'केसरी', royal: 'इंडिगो', navy: 'श्याम', maroon: 'मरून' };
                  const bgColors = {
                    teal: 'bg-[#0F766E]',
                    saffron: 'bg-[#ea580c]',
                    royal: 'bg-[#4338ca]',
                    navy: 'bg-[#1e293b]',
                    maroon: 'bg-[#881337]'
                  };
                  return (
                    <button
                      key={g}
                      onClick={() => setThemeGradient(g)}
                      className={`py-1.5 rounded-xl text-center text-[10px] sm:text-[11px] font-bold text-white transition-all cursor-pointer ${bgColors[g]} ${
                        themeGradient === g ? 'ring-2 ring-offset-1 ring-[#0F766E] scale-105 shadow-2xs' : 'opacity-85 hover:opacity-100'
                      }`}
                    >
                      {labels[g]}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Privacy & Branding Controls */}
            <div className="bg-white p-3 sm:p-3.5 rounded-2xl border border-[#E2ECE8] shadow-2xs space-y-2 text-xs">
              <div className="flex items-center justify-between border-b border-[#E2ECE8] pb-1.5">
                <h3 className="font-extrabold text-xs text-[#163B39] flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-[#0F766E]" />
                  <span>ब्रांडिंग दृश्यता विवरण</span>
                </h3>
              </div>

              <div className="grid grid-cols-2 gap-1.5">
                <label className="flex items-center justify-between p-1.5 bg-[#F6FBF9] rounded-xl cursor-pointer">
                  <span className="text-[#163B39] font-medium text-[11px]">नाम/उपाधि</span>
                  <input
                    type="checkbox"
                    checked={brandingToggles.showProfessionalName}
                    onChange={e => setBrandingToggles({ ...brandingToggles, showProfessionalName: e.target.checked })}
                    className="w-3.5 h-3.5 accent-[#0F766E]"
                  />
                </label>

                <label className="flex items-center justify-between p-1.5 bg-[#F6FBF9] rounded-xl cursor-pointer">
                  <span className="text-[#163B39] font-medium text-[11px]">पद व उपाधि</span>
                  <input
                    type="checkbox"
                    checked={brandingToggles.showDesignation}
                    onChange={e => setBrandingToggles({ ...brandingToggles, showDesignation: e.target.checked })}
                    className="w-3.5 h-3.5 accent-[#0F766E]"
                  />
                </label>

                <label className="flex items-center justify-between p-1.5 bg-[#F6FBF9] rounded-xl cursor-pointer">
                  <span className="text-[#163B39] font-medium text-[11px]">संस्थान नाम</span>
                  <input
                    type="checkbox"
                    checked={brandingToggles.showOrganization}
                    onChange={e => setBrandingToggles({ ...brandingToggles, showOrganization: e.target.checked })}
                    className="w-3.5 h-3.5 accent-[#0F766E]"
                  />
                </label>

                <label className="flex items-center justify-between p-1.5 bg-[#F6FBF9] rounded-xl cursor-pointer">
                  <span className="text-[#163B39] font-medium text-[11px]">प्रोफ़ाइल फ़ोटो</span>
                  <input
                    type="checkbox"
                    checked={brandingToggles.showPhoto}
                    onChange={e => setBrandingToggles({ ...brandingToggles, showPhoto: e.target.checked })}
                    className="w-3.5 h-3.5 accent-[#0F766E]"
                  />
                </label>
              </div>

              <label className="flex items-center justify-between p-2 bg-amber-50/70 border border-amber-200 rounded-xl cursor-pointer">
                <div>
                  <span className="text-amber-900 font-bold block text-[11px]">फ़ोन नंबर मुद्रित करें</span>
                  <span className="text-[9px] text-amber-700 block">गोपनीयता: स्वतः अप्रकाशित</span>
                </div>
                <input
                  type="checkbox"
                  checked={brandingToggles.showPhone}
                  onChange={e => setBrandingToggles({ ...brandingToggles, showPhone: e.target.checked })}
                  className="w-3.5 h-3.5 accent-amber-600"
                />
              </label>
            </div>

            {/* Quick Text Edit */}
            <div className="bg-white p-3 sm:p-3.5 rounded-2xl border border-[#E2ECE8] shadow-2xs space-y-2 text-xs">
              <h3 className="font-extrabold text-xs text-[#163B39]">
                संदेश त्वरित सम्पादन (Quick Edit)
              </h3>
              <div className="space-y-1.5">
                <div>
                  <label className="text-gray-500 block text-[10px]">शीर्षक:</label>
                  <input
                    type="text"
                    value={customTitle}
                    onChange={e => setCustomTitle(e.target.value)}
                    className="w-full p-1.5 bg-[#F6FBF9] border border-[#E2ECE8] rounded-xl text-[#163B39] text-xs font-bold"
                  />
                </div>
                <div>
                  <label className="text-gray-500 block text-[10px]">संस्कृत श्लोक:</label>
                  <textarea
                    rows={2}
                    value={customShloka}
                    onChange={e => setCustomShloka(e.target.value)}
                    className="w-full p-1.5 bg-[#F6FBF9] border border-[#E2ECE8] rounded-xl text-[#163B39] text-xs font-devanagari"
                  />
                </div>
                <div>
                  <label className="text-gray-500 block text-[10px]">हिन्दी भावार्थ:</label>
                  <textarea
                    rows={2}
                    value={customMeaning}
                    onChange={e => setCustomMeaning(e.target.value)}
                    className="w-full p-1.5 bg-[#F6FBF9] border border-[#E2ECE8] rounded-xl text-[#163B39] text-xs"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Right Column: Live Poster Preview Workspace & Export Action (7 cols) */}
          <div ref={previewSectionRef} className="lg:col-span-7 space-y-3 scroll-mt-4">
            {/* Action Bar Header */}
            <div className="bg-white p-2.5 rounded-2xl border border-[#E2ECE8] shadow-2xs flex items-center justify-between">
              <span className="text-xs font-bold text-[#163B39] flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-[#C69C45]" />
                <span>लाइव पोस्टर प्रीव्यू (Live Poster Workspace)</span>
              </span>
              <button
                type="button"
                onClick={handleExportPNG}
                disabled={isExporting}
                className="px-3 py-1.5 bg-[#0F766E] text-white hover:bg-[#115E59] rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 shadow-2xs cursor-pointer"
              >
                <Download className="w-3.5 h-3.5 text-[#FEF3C7]" />
                <span>{isExporting ? 'बनाया जा रहा है...' : 'HD पोस्टर डाउनलोड'}</span>
              </button>
            </div>

            {/* Live Interactive Poster Preview Card */}
            <div
              ref={posterCardRef}
              className={`bg-gradient-to-br ${getGradientClass()} text-white p-5 sm:p-7 rounded-3xl border-4 border-[#C69C45] shadow-xl relative overflow-hidden transition-all duration-300 min-h-[520px] sm:min-h-[560px] flex flex-col justify-between`}
            >
              {/* Subtle Decorative Sacred Background Watermark Decoration */}
              <div className="absolute inset-0 pointer-events-none flex items-center justify-center opacity-10 select-none">
                <svg viewBox="0 0 200 200" className="w-80 h-80 text-white fill-current">
                  <path d="M100 15 A85 85 0 1 0 100 185 A85 85 0 1 0 100 15 M100 35 A65 65 0 1 1 100 165 A65 65 0 1 1 100 35" />
                  <circle cx="100" cy="100" r="45" fill="none" stroke="currentColor" strokeWidth="4" />
                  <text x="100" y="112" fontSize="36" textAnchor="middle" fontWeight="bold" fill="currentColor">
                    ॐ
                  </text>
                </svg>
              </div>

              {/* Inner Sacred Border */}
              <div className="absolute inset-2 sm:inset-3 border border-[#FEF3C7]/40 rounded-2xl pointer-events-none" />

              {/* Top Shloka Header */}
              <div className="text-center relative z-10 space-y-1.5">
                <div className="flex items-center justify-center gap-1.5 text-[11px] font-bold text-[#C69C45] uppercase tracking-widest">
                  <Sparkles className="w-3 h-3" />
                  ॥ ॐ श्री गणेशाय नमः ॥
                  <Sparkles className="w-3 h-3" />
                </div>

                <span className="inline-block px-2.5 py-0.5 bg-white/15 backdrop-blur-xs rounded-full text-[11px] font-bold text-[#FEF3C7] border border-white/10">
                  {selectedTemplate.categoryHindi}
                </span>

                <h3 className="text-lg sm:text-2xl font-extrabold text-white tracking-tight pt-0.5">
                  {customTitle}
                </h3>
                <p className="text-xs text-[#FEF3C7]/90 font-medium">
                  {customSubTitle}
                </p>
              </div>

              {/* Sanskrit Shloka Box */}
              <div className="relative z-10 my-3 bg-black/25 backdrop-blur-xs p-3.5 sm:p-4.5 rounded-2xl border border-[#C69C45]/70 text-center space-y-2.5">
                <p className="text-sm sm:text-base font-bold text-[#FEF3C7] font-devanagari leading-relaxed">
                  {customShloka}
                </p>
                <div className="w-20 h-0.5 bg-[#C69C45] mx-auto opacity-70" />
                <p className="text-xs sm:text-sm text-white/95 leading-relaxed font-devanagari">
                  {customMeaning}
                </p>
              </div>

              {/* Tagline */}
              <div className="relative z-10 text-center mb-1">
                <p className="text-xs text-[#FEF3C7] italic font-semibold">
                  “ {customTagline} ”
                </p>
              </div>

              {/* AUTOMATIC BRANDING BAR */}
              <div className="relative z-10 mt-auto bg-black/60 backdrop-blur-md p-3 rounded-2xl border border-[#C69C45] flex items-center justify-between gap-2.5 text-xs">
                <div className="flex items-center gap-2.5 min-w-0">
                  {/* Profile Photo */}
                  {brandingToggles.showPhoto && currentUser?.photoUrl && (
                    <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-full border-2 border-[#C69C45] overflow-hidden shrink-0 shadow-xs">
                      <img src={currentUser.photoUrl} alt="Branding" className="w-full h-full object-cover" />
                    </div>
                  )}

                  <div className="min-w-0">
                    {/* Professional Name */}
                    {brandingToggles.showProfessionalName && (
                      <strong className="text-xs sm:text-sm text-white block truncate tracking-tight">
                        {getBrandingDisplayName()}
                      </strong>
                    )}

                    {/* Designation */}
                    {brandingToggles.showDesignation && (
                      <span className="text-[10px] sm:text-[11px] text-[#FEF3C7] block truncate">
                        {currentUser?.designation || 'वैदिक ज्योतिषी एवं वास्तु विशेषज्ञ'}
                      </span>
                    )}

                    {/* Organization and Optional Phone */}
                    <div className="text-[10px] text-gray-300 flex flex-wrap items-center gap-1 truncate mt-0.5">
                      {brandingToggles.showOrganization && (
                        <span>{currentUser?.organization || 'श्री गणेश ज्योतिष अनुसंधान'}</span>
                      )}
                      {brandingToggles.showPhone && currentUser?.phone && (
                        <span className="text-amber-300 font-bold">
                          • सम्पर्क: {currentUser.phone}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Organization Logo */}
                {brandingToggles.showLogo && currentUser?.logoUrl && (
                  <div className="w-9 h-9 rounded-xl bg-white/10 p-1 border border-white/20 shrink-0">
                    <img src={currentUser.logoUrl} alt="Logo" className="w-full h-full object-contain" />
                  </div>
                )}
              </div>
            </div>

            {/* Bottom Action Buttons: Export PNG & Share */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
              <button
                onClick={handleExportPNG}
                disabled={isExporting}
                className="py-2.5 px-3 bg-[#0F766E] hover:bg-[#115E59] disabled:opacity-50 text-white rounded-xl font-bold text-xs flex items-center justify-center gap-2 shadow-2xs transition-all active:scale-[0.99] cursor-pointer"
              >
                <Download className="w-4 h-4 text-[#FEF3C7]" />
                {isExporting ? 'पोस्टर तैयार हो रहा है...' : 'HD पोस्टर डाउनलोड करें (PNG)'}
              </button>

              <button
                onClick={handleShare}
                className="py-2.5 px-3 bg-white hover:bg-[#F6FBF9] text-[#163B39] border border-[#E2ECE8] rounded-xl font-bold text-xs flex items-center justify-center gap-2 shadow-2xs transition-all active:scale-[0.99] cursor-pointer"
              >
                <Share2 className="w-4 h-4 text-[#0F766E]" />
                मित्रों व यजमानों को साझा करें (Share)
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 4. History Viewport */}
      {activeTab === 'history' && (
        <div className="bg-white p-4 sm:p-5 rounded-2xl border border-[#E2ECE8] shadow-2xs space-y-3">
          <div className="flex items-center justify-between border-b border-[#E2ECE8] pb-2.5">
            <div>
              <h3 className="text-xs sm:text-sm font-extrabold text-[#163B39]">
                आपके व्यक्तिगत सहेजे गए पोस्टर्स
              </h3>
              <p className="text-[11px] text-[#4A6B68]">
                प्रत्येक उपयोगकर्ता का इतिहास पृथक एवं सुरक्षित रहता है।
              </p>
            </div>
            <span className="text-xs font-bold text-[#0F766E]">
              कुल: {savedHistory.length}
            </span>
          </div>

          {savedHistory.length === 0 ? (
            <div className="text-center py-10 text-[#4A6B68] space-y-2">
              <FileImage className="w-10 h-10 mx-auto text-gray-300" />
              <p className="font-bold text-xs">अभी तक कोई पोस्टर सहेजा नहीं गया है।</p>
              
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
              {savedHistory.map(item => (
                <div
                  key={item.id}
                  className="p-2.5 bg-[#F6FBF9] rounded-xl border border-[#E2ECE8] flex flex-col justify-between space-y-2.5"
                >
                  {item.thumbnailUrl && (
                    <img
                      src={item.thumbnailUrl}
                      alt={item.title}
                      className="w-full h-40 object-cover rounded-lg border border-[#E2ECE8]"
                    />
                  )}
                  <div>
                    <span className="text-[9px] font-bold text-[#0F766E] uppercase">
                      {item.category}
                    </span>
                    <h4 className="font-bold text-xs text-[#163B39] truncate">
                      {item.title}
                    </h4>
                    <span className="text-[10px] text-gray-500 block mt-0.5">
                      ब्रांडिंग: {item.brandingSnapshot.nameUsed}
                    </span>
                    <span className="text-[10px] text-gray-400 block font-sans">
                      {new Date(item.createdAt).toLocaleDateString('hi-IN', {
                        day: 'numeric',
                        month: 'short',
                        year: 'numeric'
                      })}
                    </span>
                  </div>

                  <div className="flex items-center justify-between border-t border-[#E2ECE8] pt-1.5 text-xs">
                    <a
                      href={item.thumbnailUrl}
                      download={`Vedic_Poster_${item.id}.png`}
                      className="text-[#0F766E] font-bold hover:underline flex items-center gap-1 text-[11px]"
                    >
                      <Download className="w-3.5 h-3.5" />
                      डाउनलोड
                    </a>
                    <button
                      onClick={() => handleDeleteHistory(item.id)}
                      className="text-rose-600 hover:text-rose-800 p-1 cursor-pointer"
                      title="हटाएं"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
});

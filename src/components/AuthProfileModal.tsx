/**
 * Authentication & Professional Profile Branding Modal
 * Login, Registration, Multi-Account Switching, and Privacy-Controlled Branding Settings.
 */

import React, { useState, useEffect, useRef } from 'react';
import {
  X, User, Lock, Mail, Phone, Building, Briefcase, Camera, Image as ImageIcon,
  Check, AlertCircle, LogOut, Shield, ShieldCheck, Sparkles, Eye, EyeOff, Cloud, RefreshCw
} from 'lucide-react';
import {
  UserProfile, getActiveUser, loginUserSecure, registerUserSecure, logoutUser, updateUserProfile,
  isCurrentUserAdmin
} from '../engine/authSystem.ts';
import {
  getCloudSyncState,
  subscribeToCloudSyncState,
  signInWithGoogleCloud,
  signOutFromGoogleCloud,
  syncAllLocalDataToCloud,
  type CloudSyncState
} from '../engine/cloudSyncEngine.ts';
import { OfficialBrandLogo } from './OfficialBrandLogo.tsx';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onUserChanged: (user: UserProfile | null) => void;
  initialTab?: 'profile' | 'login' | 'register';
}

export const AuthProfileModal: React.FC<Props> = ({
  isOpen,
  onClose,
  onUserChanged,
  initialTab = 'profile'
}) => {
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(null);
  const [activeTab, setActiveTab] = useState<'profile' | 'login' | 'register'>(initialTab);
  const [cloudState, setCloudState] = useState<CloudSyncState>(() => getCloudSyncState());
  const [cloudStatusMsg, setCloudStatusMsg] = useState('');

  // Login form state
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginError, setLoginError] = useState('');
  const [authBusy, setAuthBusy] = useState(false);

  // Register form state
  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regProfName, setRegProfName] = useState('');
  const [regError, setRegError] = useState('');

  // Profile edit form state
  const [editLoginName, setEditLoginName] = useState('');
  const [editProfName, setEditProfName] = useState('');
  const [editDesignation, setEditDesignation] = useState('');
  const [editOrganization, setEditOrganization] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editPhotoUrl, setEditPhotoUrl] = useState('');
  const [editLogoUrl, setEditLogoUrl] = useState('');
  const [editBranding, setEditBranding] = useState({
    showProfessionalName: true,
    showDesignation: true,
    showPhoto: true,
    showOrganization: true,
    showPhone: false,
    showLogo: true,
    showQrCode: false
  });
  const [saveSuccessMsg, setSaveSuccessMsg] = useState('');

  const photoFileInputRef = useRef<HTMLInputElement>(null);
  const logoFileInputRef = useRef<HTMLInputElement>(null);
  const isAdmin = isCurrentUserAdmin();

  useEffect(() => {
    const unsub = subscribeToCloudSyncState(state => {
      setCloudState(state);
    });
    return unsub;
  }, []);

  useEffect(() => {
    if (isOpen) {
      const u = getActiveUser();
      setCurrentUser(u);
      if (!u && activeTab === 'profile') {
        setActiveTab('login');
      } else if (u) {
        populateFormFromUser(u);
      }
    }
  }, [isOpen]);

  const populateFormFromUser = (u: UserProfile) => {
    setEditLoginName(u.loginName || '');
    setEditProfName(u.professionalName || '');
    setEditDesignation(u.designation || '');
    setEditOrganization(u.organization || '');
    setEditPhone(u.phone || '');
    setEditPhotoUrl(u.photoUrl || '');
    setEditLogoUrl(u.logoUrl || '');
    setEditBranding({
      showProfessionalName: u.branding?.showProfessionalName ?? true,
      showDesignation: u.branding?.showDesignation ?? true,
      showPhoto: u.branding?.showPhoto ?? true,
      showOrganization: u.branding?.showOrganization ?? true,
      showPhone: u.branding?.showPhone ?? false,
      showLogo: u.branding?.showLogo ?? true,
      showQrCode: u.branding?.showQrCode ?? false
    });
  };

  if (!isOpen) return null;

  const handleGoogleCloudSignIn = async () => {
    setCloudStatusMsg('');
    try {
      const syncedProfile = await signInWithGoogleCloud();
      if (syncedProfile) {
        setCurrentUser(syncedProfile);
        populateFormFromUser(syncedProfile);
        setActiveTab('profile');
        onUserChanged(syncedProfile);
      }
      const afterLogin = getCloudSyncState();
      setCloudStatusMsg(afterLogin.conflictedKundliCount > 0
        ? `Google से संपर्क हुआ; ${afterLogin.conflictedKundliCount} रिकॉर्डों की समीक्षा आवश्यक है। कोई रिकॉर्ड ओवरराइट नहीं हुआ।`
        : 'Google क्लाउड से संपर्क हुआ। सिंक स्थिति की जाँच करें।');
    } catch (err) {
      setCloudStatusMsg(err instanceof Error ? err.message : 'क्लाउड लॉगिन में समस्या आई');
    }
  };

  const handleManualCloudSync = async () => {
    setCloudStatusMsg('');
    try {
      const res = await syncAllLocalDataToCloud();
      setCloudStatusMsg(res.conflictCount > 0
        ? `${res.conflictCount} अलग ग्राहक रिकॉर्ड मिले; उन्हें स्वतः ओवरराइट नहीं किया गया।`
        : `क्लाउड संपर्क पूर्ण: ${res.totalCloudCount} कुंडलियाँ मिलीं।`);
    } catch (err) {
      setCloudStatusMsg(err instanceof Error ? err.message : 'सिंक में त्रुटि हुई');
    }
  };

  const handleGoogleCloudSignOut = async () => {
    setCloudStatusMsg('');
    await signOutFromGoogleCloud();
    setCloudStatusMsg('क्लाउड खाते से लॉगआउट किया गया। स्थानीय डेटा सुरक्षित है।');
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (authBusy) return;
    setAuthBusy(true);
    setLoginError('');
    const res = await loginUserSecure(loginEmail, loginPassword);
    setLoginPassword('');
    setAuthBusy(false);
    if (res.success && res.user) {
      setCurrentUser(res.user);
      populateFormFromUser(res.user);
      setActiveTab('profile');
      onUserChanged(res.user);
    } else {
      setLoginError(res.error || 'लॉगिन विफल (Login failed)');
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (authBusy) return;
    setAuthBusy(true);
    setRegError('');
    const res = await registerUserSecure({
      loginName: regName,
      email: regEmail,
      password: regPassword,
      professionalName: regProfName || undefined
    });
    setRegPassword('');
    setAuthBusy(false);
    if (res.success && res.user) {
      setCurrentUser(res.user);
      populateFormFromUser(res.user);
      setActiveTab('profile');
      onUserChanged(res.user);
    } else {
      setRegError(res.error || 'पंजीकरण विफल (Registration failed)');
    }
  };

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    setSaveSuccessMsg('');
    const res = updateUserProfile({
      loginName: editLoginName,
      professionalName: editProfName,
      designation: editDesignation,
      organization: editOrganization,
      phone: editPhone,
      photoUrl: editPhotoUrl,
      logoUrl: editLogoUrl,
      branding: {
        ...currentUser?.branding,
        ...editBranding
      }
    });

    if (res.success && res.user) {
      setCurrentUser(res.user);
      onUserChanged(res.user);
      if (cloudState.isConnected) {
        void syncAllLocalDataToCloud().catch(() => {});
      }
      setSaveSuccessMsg('प्रोफ़ाइल एवं ब्रांडिंग सेटिंग्स सफलतापूर्वक सहेजी गईं!');
      setTimeout(() => setSaveSuccessMsg(''), 3000);
    }
  };

  const handleLogout = () => {
    logoutUser();
    setLoginPassword('');
    setRegPassword('');
    setCurrentUser(null);
    onUserChanged(null);
    setActiveTab('login');
  };

  const handleFileUpload = (
    e: React.ChangeEvent<HTMLInputElement>,
    setter: (val: string) => void
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      alert('कृपया 2MB से छोटी छवि का चयन करें (File size must be under 2MB)');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setter(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4 overflow-y-auto animate-fade-in font-devanagari">
      <div className="bg-white w-full max-w-xl rounded-3xl border border-[#E2ECE8] shadow-2xl overflow-hidden my-6">
        {/* Header Bar */}
        <div className="bg-[#0F766E] text-white p-4 sm:p-5 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-white/10 flex items-center justify-center">
              <User className="w-5 h-5 text-[#FEF3C7]" />
            </div>
            <div>
              <h3 className="font-extrabold text-base sm:text-lg">
                प्रोफ़ाइल एवं ऑटो-ब्रांडिंग
              </h3>
              <p className="text-xs text-white/80">
                व्यक्तिगत ज्योतिषीय ब्रांडिंग एवं खाता प्रबन्धन
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            aria-label="Close"
            className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div role="tablist" className="flex border-b border-[#E2ECE8] bg-[#F6FBF9] text-xs font-bold text-[#4A6B68] overflow-x-auto no-scrollbar scrollbar-none">
          {currentUser && (
            <button
              onClick={() => setActiveTab('profile')}
              className={`flex-1 py-3 text-center transition-colors border-b-2 ${
                activeTab === 'profile'
                  ? 'border-[#0F766E] text-[#0F766E] bg-white'
                  : 'border-transparent hover:text-[#163B39]'
              }`}
            >
              प्रोफ़ाइल व ब्रांडिंग
            </button>
          )}

          <button
            onClick={() => setActiveTab('login')}
            className={`flex-1 py-3 text-center transition-colors border-b-2 ${
              activeTab === 'login'
                ? 'border-[#0F766E] text-[#0F766E] bg-white'
                : 'border-transparent hover:text-[#163B39]'
            }`}
          >
            {currentUser ? 'खाता बदलें' : 'लॉगिन'}
          </button>

          <button
            onClick={() => setActiveTab('register')}
            className={`flex-1 py-3 text-center transition-colors border-b-2 ${
              activeTab === 'register'
                ? 'border-[#0F766E] text-[#0F766E] bg-white'
                : 'border-transparent hover:text-[#163B39]'
            }`}
          >
            नया पंजीकरण
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-6 max-h-[75vh] overflow-y-auto space-y-6">
          {/* Cloud Login & Multi-Device Sync Card */}
          <div
            data-testid="auth-cloud-sync-card"
            className="rounded-2xl border border-[#0F766E]/25 bg-gradient-to-br from-[#F0FDF4] via-[#F6FBF9] to-[#CCFBF1]/40 p-4 space-y-3 shadow-xs"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-[#0F766E] text-white flex items-center justify-center shrink-0">
                  <Cloud className="w-4 h-4 text-[#FEF3C7]" />
                </div>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h4 className="text-xs sm:text-sm font-extrabold text-[#163B39]">
                      क्लाउड लॉगिन एवं मल्टी-डिवाइस सिंक
                    </h4>
                    <span
                      data-testid="cloud-connection-badge"
                      className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${
                        cloudState.isConnected
                          ? 'bg-emerald-700 text-white'
                          : 'bg-amber-100 text-amber-900 border border-amber-300'
                      }`}
                    >
                      {cloudState.isConnected ? 'क्लाउड सिंक सक्रिय' : 'लोकल मोड'}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#4A6B68] mt-0.5">
                    {cloudState.isConnected
                      ? `Google खाता: ${cloudState.email || 'जुड़ा हुआ'} • सिंक कुण्डलियाँ: ${cloudState.syncedKundliCount}${
                          cloudState.lastSyncedAt ? ` • अंतिम सिंक: ${cloudState.lastSyncedAt}` : ''
                        }${cloudState.conflictedKundliCount > 0 ? ` • ${cloudState.conflictedKundliCount} रिकॉर्ड समीक्षा योग्य` : ''}`
                      : 'सभी मोबाइल व कंप्यूटर पर अपनी सहेजी गई कुण्डलियाँ, प्रोफ़ाइल और कस्टमाइजेशन सुरक्षित सिंक करें।'}
                  </p>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {!cloudState.isConnected ? (
                <button
                  type="button"
                  data-testid="cloud-google-login-btn"
                  disabled={cloudState.isSyncing}
                  onClick={() => void handleGoogleCloudSignIn()}
                  className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-xs font-extrabold shadow-xs transition-colors disabled:opacity-50"
                >
                  <Cloud className="w-3.5 h-3.5" />
                  <span>{cloudState.isSyncing ? 'कनेक्ट हो रहा है...' : 'Google से क्लाउड लॉगिन करें'}</span>
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    data-testid="cloud-sync-now-btn"
                    disabled={cloudState.isSyncing}
                    onClick={() => void handleManualCloudSync()}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-xs font-bold transition-colors disabled:opacity-50"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${cloudState.isSyncing ? 'animate-spin' : ''}`} />
                    <span>{cloudState.isSyncing ? 'सिंक हो रहा है...' : 'अभी क्लाउड सिंक करें'}</span>
                  </button>
                  <button
                    type="button"
                    data-testid="cloud-logout-btn"
                    disabled={cloudState.isSyncing}
                    onClick={() => void handleGoogleCloudSignOut()}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-red-200 bg-white hover:bg-red-50 text-red-700 text-xs font-bold transition-colors disabled:opacity-50"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>क्लाउड लॉगआउट</span>
                  </button>
                </>
              )}
            </div>

            {(cloudStatusMsg || cloudState.errorMessage) && (
              <p className="text-[11px] font-semibold text-[#0F766E] bg-white/80 rounded-lg px-2.5 py-1.5 border border-[#E2ECE8]">
                {cloudStatusMsg || cloudState.errorMessage}
              </p>
            )}
          </div>

          {/* TAB 1: Profile & Branding Settings */}
          {activeTab === 'profile' && currentUser && (
            <form onSubmit={handleSaveProfile} className="space-y-6 text-xs">
              {/* Authenticated user indicator */}
              <div className="p-3.5 bg-[#CCFBF1]/40 border border-[#99F6E4] rounded-2xl flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-[#0F766E] text-white flex items-center justify-center font-bold text-sm">
                    {currentUser.loginName[0]?.toUpperCase() || 'U'}
                  </div>
                  <div>
                    <span className="font-bold text-[#163B39] block text-sm">
                      {currentUser.loginName}
                    </span>
                    <span className="text-[11px] text-[#4A6B68]">
                      लॉगिन ईमेल: {currentUser.email}
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleLogout}
                  className="px-3 py-1.5 bg-white text-rose-600 hover:bg-rose-50 border border-rose-200 rounded-xl font-bold flex items-center gap-1.5 transition-colors"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  लॉगआउट
                </button>
              </div>

              {saveSuccessMsg && (
                <div className="p-3 bg-emerald-50 text-emerald-800 border border-emerald-200 rounded-xl font-bold flex items-center gap-2 animate-fade-in">
                  <Check className="w-4 h-4 text-emerald-600" />
                  {saveSuccessMsg}
                </div>
              )}

              {/* Name Configurations */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div className="flex items-center gap-2">
                  <label className="font-bold text-[#163B39] shrink-0 min-w-[85px] sm:min-w-[95px]">
                    खाता नाम:
                  </label>
                  <input
                    type="text"
                    value={editLoginName}
                    onChange={e => setEditLoginName(e.target.value)}
                    required
                    className="flex-1 min-w-0 p-2 bg-[#F6FBF9] border border-[#E2ECE8] rounded-xl text-[#163B39] font-medium focus:outline-[#0F766E]"
                    placeholder="उदा. Ganesh Bahuguna"
                  />
                </div>

                <div className="flex items-center gap-2">
                  <label className="font-bold text-[#163B39] shrink-0 min-w-[85px] sm:min-w-[95px]">
                    ब्रांडिंग नाम:
                  </label>
                  <input
                    type="text"
                    value={editProfName}
                    onChange={e => setEditProfName(e.target.value)}
                    className="flex-1 min-w-0 p-2 bg-[#F6FBF9] border border-[#E2ECE8] rounded-xl text-[#0F766E] font-bold focus:outline-[#0F766E]"
                    placeholder="उदा. ज्योतिषाचार्य गणेश बहुगुणा"
                  />
                </div>
              </div>

              {/* Professional Credentials */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div className="flex items-center gap-2">
                  <label className="font-bold text-[#163B39] shrink-0 min-w-[85px] sm:min-w-[95px]">
                    पद / उपाधि:
                  </label>
                  <input
                    type="text"
                    value={editDesignation}
                    onChange={e => setEditDesignation(e.target.value)}
                    className="flex-1 min-w-0 p-2 bg-[#F6FBF9] border border-[#E2ECE8] rounded-xl text-[#163B39] font-medium focus:outline-[#0F766E]"
                    placeholder="उदा. वैदिक ज्योतिष एवं वास्तु विशेषज्ञ"
                  />
                </div>

                <div className="flex items-center gap-2">
                  <label className="font-bold text-[#163B39] shrink-0 min-w-[85px] sm:min-w-[95px]">
                    संस्थान:
                  </label>
                  <input
                    type="text"
                    value={editOrganization}
                    onChange={e => setEditOrganization(e.target.value)}
                    className="flex-1 min-w-0 p-2 bg-[#F6FBF9] border border-[#E2ECE8] rounded-xl text-[#163B39] font-medium focus:outline-[#0F766E]"
                    placeholder="उदा. श्री गणेश ज्योतिष शोध संस्थान"
                  />
                </div>
              </div>

              {/* Contact Phone & Privacy Alert */}
              <div className="flex items-center gap-2">
                <label className="font-bold text-[#163B39] shrink-0 min-w-[85px] sm:min-w-[95px]">
                  फ़ोन नंबर:
                </label>
                <input
                  type="text"
                  value={editPhone}
                  onChange={e => setEditPhone(e.target.value)}
                  className="flex-1 min-w-0 p-2 bg-[#F6FBF9] border border-[#E2ECE8] rounded-xl text-[#163B39] font-medium focus:outline-[#0F766E]"
                  placeholder="+91 98765 43210"
                />
              </div>

              {/* Official application identity is immutable for all accounts. */}
              <div className="p-4 bg-[#FAF6EC] rounded-2xl border border-[#D4AF37]/60 flex items-center gap-4">
                <OfficialBrandLogo variant="emblem" className="w-20 h-20 shrink-0" />
                <div>
                  <h4 className="font-extrabold text-sm text-[#163B39]">ज्योतिषाचार्य गणेश बहुगुणा</h4>
                  
                </div>
              </div>

              {/* Photo & Logo Upload */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 bg-[#F6FBF9] rounded-2xl border border-[#E2ECE8]">
                {/* Profile Photo */}
                <div className="space-y-2">
                  <label className="font-bold text-[#163B39] block">
                    प्रोफ़ाइल फ़ोटो
                  </label>
                  <div className="flex items-center gap-3">
                    <div className="w-14 h-14 rounded-full bg-white border-2 border-[#C69C45] overflow-hidden flex items-center justify-center text-[#4A6B68] shadow-xs">
                      {editPhotoUrl ? (
                        <img src={editPhotoUrl} alt="User" className="w-full h-full object-cover" />
                      ) : (
                        <User className="w-7 h-7 text-gray-300" />
                      )}
                    </div>
                    <div className="space-y-1">
                      <input
                        type="file"
                        accept="image/*"
                        ref={photoFileInputRef}
                        className="hidden"
                        onChange={e => handleFileUpload(e, setEditPhotoUrl)}
                      />
                      <button
                        type="button"
                        onClick={() => photoFileInputRef.current?.click()}
                        className="px-3 py-1.5 bg-[#0F766E] text-white rounded-xl text-[11px] font-bold hover:bg-[#115E59] transition-colors flex items-center gap-1.5"
                      >
                        <Camera className="w-3.5 h-3.5" />
                        फ़ोटो चुनें
                      </button>
                      {editPhotoUrl && (
                        <button
                          type="button"
                          onClick={() => setEditPhotoUrl('')}
                          className="text-[10px] text-rose-600 hover:underline block"
                        >
                          हटाएं
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                {/* Organization Logo */}
                <div className="space-y-2">
                  <label className="font-bold text-[#163B39] block">
                    संस्थान का लोगो
                  </label>
                  <div className="flex items-center gap-3">
                    <div className="w-14 h-14 rounded-2xl bg-white border border-[#E2ECE8] overflow-hidden flex items-center justify-center text-[#4A6B68] shadow-xs">
                      {editLogoUrl ? (
                        <img src={editLogoUrl} alt="Logo" className="w-full h-full object-contain p-1" />
                      ) : (
                        <ImageIcon className="w-7 h-7 text-gray-300" />
                      )}
                    </div>
                    <div className="space-y-1">
                      <input
                        type="file"
                        accept="image/*"
                        ref={logoFileInputRef}
                        className="hidden"
                        onChange={e => handleFileUpload(e, setEditLogoUrl)}
                      />
                      <button
                        type="button"
                        onClick={() => logoFileInputRef.current?.click()}
                        className="px-3 py-1.5 bg-[#F6FBF9] hover:bg-[#E2ECE8] border border-[#E2ECE8] text-[#163B39] rounded-xl text-[11px] font-bold transition-colors flex items-center gap-1.5"
                      >
                        <ImageIcon className="w-3.5 h-3.5" />
                        लोगो चुनें
                      </button>
                      {editLogoUrl && (
                        <button
                          type="button"
                          onClick={() => setEditLogoUrl('')}
                          className="text-[10px] text-rose-600 hover:underline block"
                        >
                          हटाएं
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* Privacy and Consent Switches */}
              <div className="space-y-2">
                <h4 className="font-bold text-sm text-[#163B39] flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-[#0F766E]" />
                  ब्रांडिंग दृश्यता एवं गोपनीयता सेटिंग्स (Privacy & Visibility)
                </h4>
                

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2">
                  {/* Show Prof Name */}
                  <label className="p-3 bg-white border border-[#E2ECE8] rounded-xl flex items-center justify-between cursor-pointer hover:border-[#0F766E] transition-colors">
                    <span className="font-semibold text-[#163B39]">व्यावसायिक नाम दिखाएं</span>
                    <input
                      type="checkbox"
                      checked={editBranding.showProfessionalName}
                      onChange={e => setEditBranding({ ...editBranding, showProfessionalName: e.target.checked })}
                      className="w-4 h-4 accent-[#0F766E] rounded"
                    />
                  </label>

                  {/* Show Designation */}
                  <label className="p-3 bg-white border border-[#E2ECE8] rounded-xl flex items-center justify-between cursor-pointer hover:border-[#0F766E] transition-colors">
                    <span className="font-semibold text-[#163B39]">पद / उपाधि दिखाएं</span>
                    <input
                      type="checkbox"
                      checked={editBranding.showDesignation}
                      onChange={e => setEditBranding({ ...editBranding, showDesignation: e.target.checked })}
                      className="w-4 h-4 accent-[#0F766E] rounded"
                    />
                  </label>

                  {/* Show Organization */}
                  <label className="p-3 bg-white border border-[#E2ECE8] rounded-xl flex items-center justify-between cursor-pointer hover:border-[#0F766E] transition-colors">
                    <span className="font-semibold text-[#163B39]">संस्थान का नाम दिखाएं</span>
                    <input
                      type="checkbox"
                      checked={editBranding.showOrganization}
                      onChange={e => setEditBranding({ ...editBranding, showOrganization: e.target.checked })}
                      className="w-4 h-4 accent-[#0F766E] rounded"
                    />
                  </label>

                  {/* Show Photo */}
                  <label className="p-3 bg-white border border-[#E2ECE8] rounded-xl flex items-center justify-between cursor-pointer hover:border-[#0F766E] transition-colors">
                    <span className="font-semibold text-[#163B39]">प्रोफ़ाइल फ़ोटो दिखाएं</span>
                    <input
                      type="checkbox"
                      checked={editBranding.showPhoto}
                      onChange={e => setEditBranding({ ...editBranding, showPhoto: e.target.checked })}
                      className="w-4 h-4 accent-[#0F766E] rounded"
                    />
                  </label>

                  {/* Show Phone (Opt-in privacy) */}
                  <label className="p-3 bg-amber-50/60 border border-amber-200 rounded-xl flex items-center justify-between cursor-pointer hover:border-amber-400 transition-colors sm:col-span-2">
                    <div>
                      <span className="font-bold text-amber-900 block">
                        फ़ोन नंबर पोस्टर पर दिखाएं
                      </span>
                      <span className="text-[10px] text-amber-700 block">
                        गोपनीयता विकल्प: डिफ़ॉल्ट रूप से बन्द रहता है। केवल सहमति होने पर ही ऑन करें।
                      </span>
                    </div>
                    <input
                      type="checkbox"
                      checked={editBranding.showPhone}
                      onChange={e => setEditBranding({ ...editBranding, showPhone: e.target.checked })}
                      className="w-4 h-4 accent-amber-600 rounded"
                    />
                  </label>

                  {/* Show Logo */}
                  <label className="p-3 bg-white border border-[#E2ECE8] rounded-xl flex items-center justify-between cursor-pointer hover:border-[#0F766E] transition-colors">
                    <span className="font-semibold text-[#163B39]">संस्थान लोगो दिखाएं</span>
                    <input
                      type="checkbox"
                      checked={editBranding.showLogo}
                      onChange={e => setEditBranding({ ...editBranding, showLogo: e.target.checked })}
                      className="w-4 h-4 accent-[#0F766E] rounded"
                    />
                  </label>
                </div>
              </div>

              {/* Submit Button */}
              <div className="pt-2">
                <button
                  type="submit"
                  className="w-full py-3 bg-[#0F766E] hover:bg-[#115E59] text-white font-extrabold rounded-2xl transition-colors shadow-xs flex items-center justify-center gap-2 text-sm"
                >
                  <Sparkles className="w-4 h-4 text-[#FEF3C7]" />
                  सेटिंग्स सहेजें
                </button>
              </div>
            </form>
          )}

          {/* TAB 2: Login Screen */}
          {activeTab === 'login' && (
            <form onSubmit={handleLogin} className="space-y-4 text-xs">
              <div className="text-center space-y-1">
                <h4 className="text-base font-extrabold text-[#163B39]">
                  ज्योतिष मंच पर लॉगिन करें
                </h4>
                
              </div>

              {loginError && (
                <div className="p-3 bg-rose-50 text-rose-800 border border-rose-200 rounded-xl font-bold flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-rose-600" />
                  {loginError}
                </div>
              )}

              <div>
                <label className="font-bold text-[#163B39] block mb-1">
                  ईमेल पता
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-gray-400 absolute left-3 top-3" />
                  <input
                    type="email"
                    value={loginEmail}
                    onChange={e => setLoginEmail(e.target.value)}
                    required
                    className="w-full pl-9 pr-3 py-2.5 bg-[#F6FBF9] border border-[#E2ECE8] rounded-xl text-[#163B39] focus:outline-[#0F766E]"
                    placeholder="gcbahuguna007@yahoo.com"
                  />
                </div>
              </div>

              <div>
                <label className="font-bold text-[#163B39] block mb-1">
                  पासवर्ड
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-gray-400 absolute left-3 top-3" />
                  <input
                    type="password"
                    value={loginPassword}
                    onChange={e => setLoginPassword(e.target.value)}
                    required
                    className="w-full pl-9 pr-3 py-2.5 bg-[#F6FBF9] border border-[#E2ECE8] rounded-xl text-[#163B39] focus:outline-[#0F766E]"
                    placeholder="••••••••"
                  />
                </div>
                <div className="mt-1 text-[11px] text-[#4A6B68] flex items-center gap-1">
                  <ShieldCheck className="w-3.5 h-3.5 text-[#0F766E]" />
                  <span>सुरक्षित ऑफ़लाइन पासवर्ड प्रमाणीकरण (PBKDF2-HMAC-SHA256)</span>
                </div>
              </div>

              <button
                type="submit"
                disabled={authBusy}
                className="w-full py-3 bg-[#0F766E] hover:bg-[#115E59] text-white font-extrabold rounded-2xl transition-colors shadow-xs text-sm"
              >
                {authBusy ? 'सुरक्षित लॉगिन हो रहा है…' : 'लॉगिन करें'}
              </button>

              <div className="text-center pt-2">
                <button
                  type="button"
                  onClick={() => setActiveTab('register')}
                  className="text-xs text-[#0F766E] font-bold hover:underline"
                >
                  नया खाता बनाना चाहते हैं? यहाँ क्लिक करें
                </button>
              </div>
            </form>
          )}

          {/* TAB 3: Register Screen */}
          {activeTab === 'register' && (
            <form onSubmit={handleRegister} className="space-y-4 text-xs">
              <div className="text-center space-y-1">
                <h4 className="text-base font-extrabold text-[#163B39]">
                  नया खाता पंजीकरण
                </h4>
                <p className="text-[#4A6B68]">
                  एक बार पंजीकृत करें, जीवन भर स्वचालित ब्रांडिंग का आनंद लें।
                </p>
              </div>

              {regError && (
                <div className="p-3 bg-rose-50 text-rose-800 border border-rose-200 rounded-xl font-bold flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-rose-600" />
                  {regError}
                </div>
              )}

              <div>
                <label className="font-bold text-[#163B39] block mb-1">
                  पूरा नाम *
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-gray-400 absolute left-3 top-3" />
                  <input
                    type="text"
                    value={regName}
                    onChange={e => setRegName(e.target.value)}
                    required
                    className="w-full pl-9 pr-3 py-2.5 bg-[#F6FBF9] border border-[#E2ECE8] rounded-xl text-[#163B39] focus:outline-[#0F766E]"
                    placeholder="उदा. गणेश बहुगुणा"
                  />
                </div>
              </div>

              <div>
                <label className="font-bold text-[#163B39] block mb-1">
                  व्यावसायिक नाम (वैकल्पिक)
                </label>
                <input
                  type="text"
                  value={regProfName}
                  onChange={e => setRegProfName(e.target.value)}
                  className="w-full p-2.5 bg-[#F6FBF9] border border-[#E2ECE8] rounded-xl text-[#0F766E] font-bold focus:outline-[#0F766E]"
                  placeholder="उदा. ज्योतिषाचार्य गणेश बहुगुणा"
                />
                <span className="text-[10px] text-[#4A6B68] mt-0.5 block">
                  यदि आप पोस्टर्स पर अपनी उपाधि सहित नाम चाहते हैं।
                </span>
              </div>

              <div>
                <label className="font-bold text-[#163B39] block mb-1">
                  ईमेल पता *
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-gray-400 absolute left-3 top-3" />
                  <input
                    type="email"
                    value={regEmail}
                    onChange={e => setRegEmail(e.target.value)}
                    required
                    className="w-full pl-9 pr-3 py-2.5 bg-[#F6FBF9] border border-[#E2ECE8] rounded-xl text-[#163B39] focus:outline-[#0F766E]"
                    placeholder="name@example.com"
                  />
                </div>
              </div>

              <div>
                <label className="font-bold text-[#163B39] block mb-1">
                  पासवर्ड *
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-gray-400 absolute left-3 top-3" />
                  <input
                    type="password"
                    value={regPassword}
                    onChange={e => setRegPassword(e.target.value)}
                    required
                    minLength={10}
                    className="w-full pl-9 pr-3 py-2.5 bg-[#F6FBF9] border border-[#E2ECE8] rounded-xl text-[#163B39] focus:outline-[#0F766E]"
                    placeholder="कम से कम 10 अक्षर"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={authBusy}
                className="w-full py-3 bg-[#0F766E] hover:bg-[#115E59] text-white font-extrabold rounded-2xl transition-colors shadow-xs text-sm"
              >
                {authBusy ? 'सुरक्षित खाता बन रहा है…' : 'खाता बनाएं'}
              </button>

              <div className="text-center pt-2">
                <button
                  type="button"
                  onClick={() => setActiveTab('login')}
                  className="text-xs text-[#0F766E] font-bold hover:underline"
                >
                  पहले से खाता है? लॉगिन करें
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};

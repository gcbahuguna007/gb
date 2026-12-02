/**
 * Fixed 5-Column Bottom Navigation Bar Component (स्थायी 5-स्तंभ नेविगेशन बार)
 * Project: Jyotishacharya Ganesh Bahuguna
 *
 * Requirements:
 * - Exactly 5 Tabs in exact required order:
 *   1. होम (Home)
 *   2. कुंडली मिलान (Kundli Matching)
 *   3. दैनिक पंचांग (Daily Panchang)
 *   4. दिशा यंत्र (Disha Yantra)
 *   5. संकल्प (Sankalp)
 * - CSS Grid: repeat(5, minmax(0, 1fr)) — 20% width per tab in a single horizontal row
 * - Content-safe 76px minimum height for legible two-line Devanagari labels
 * - Royal theme active highlight with gold accent & teal typography
 * - Responsive from 320px mobile to desktop with zero horizontal overflow
 * - Android Safe Area inset compatibility
 */

import React from 'react';
import { Home, Users, Calendar, Compass, ScrollText } from 'lucide-react';
import { useCustomization } from '../context/CustomizationContext.tsx';
import { sortItemsByCustomOrder } from '../engine/customizationEngine.ts';

export type BottomNavTabId = 'home' | 'matching' | 'panchang' | 'disha' | 'sankalp';

export interface BottomNavTabItem {
  id: BottomNavTabId;
  label: string;
  icon: React.ElementType;
  testId: string;
}

export const BOTTOM_NAV_TABS: readonly BottomNavTabItem[] = [
  {
    id: 'home',
    label: 'होम',
    icon: Home,
    testId: 'bottom-nav-home'
  },
  {
    id: 'matching',
    label: 'कुंडली मिलान',
    icon: Users,
    testId: 'bottom-nav-matching'
  },
  {
    id: 'panchang',
    label: 'दैनिक पंचांग',
    icon: Calendar,
    testId: 'bottom-nav-panchang'
  },
  {
    id: 'disha',
    label: 'दिशा यंत्र',
    icon: Compass,
    testId: 'bottom-nav-disha'
  },
  {
    id: 'sankalp',
    label: 'संकल्प',
    icon: ScrollText,
    testId: 'bottom-nav-sankalp'
  }
] as const;

interface BottomNavigationBarProps {
  currentScreen: string;
  onNavigate: (screenId: BottomNavTabId) => void;
  className?: string;
}

export const BottomNavigationBar: React.FC<BottomNavigationBarProps> = React.memo(({
  currentScreen,
  onNavigate,
  className = ''
}) => {
  const { activeConfig } = useCustomization();
  const navRef = React.useRef<HTMLElement | null>(null);
  // Reserve the real navigation height, including multiline Hindi labels,
  // user font size, and Android safe-area; fixed 102px left content obscured.
  React.useEffect(() => {
    const node = navRef.current;
    if (!node) return;
    const update = () => {
      const height = Math.ceil(node.getBoundingClientRect().height);
      if (height > 0) document.documentElement.style.setProperty('--jgb-bottom-nav-height', `${height}px`);
    };
    update();
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(update);
    observer?.observe(node);
    const schedule = () => window.requestAnimationFrame(update);
    window.addEventListener('resize', schedule);
    window.addEventListener('jyotish_appearance_updated', schedule);
    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', schedule);
      window.removeEventListener('jyotish_appearance_updated', schedule);
      document.documentElement.style.removeProperty('--jgb-bottom-nav-height');
    };
  }, []);
  const orderedTabs = React.useMemo(
    () => sortItemsByCustomOrder(BOTTOM_NAV_TABS, item => item.id, activeConfig.bottomNavOrder),
    [activeConfig.bottomNavOrder]
  );
  return (
    <nav
      ref={navRef}
      data-testid="bottom-navigation-bar"
      aria-label="मुख्य नेविगेशन बार"
      className={`fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-[#E2ECE8] shadow-[0_-2px_12px_rgba(0,0,0,0.06)] pb-[env(safe-area-inset-bottom)] select-none font-devanagari ${className}`}
    >
      <div className="w-full max-w-5xl mx-auto">
        <div
          role="group"
          className="grid grid-cols-5 w-full min-h-[76px] items-stretch justify-items-stretch"
          style={{ gridTemplateColumns: 'repeat(5, minmax(0, 1fr))' }}
        >
          {orderedTabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = currentScreen === tab.id;

            return (
              <button
                key={tab.id}
                type="button"
                aria-current={isActive ? 'page' : undefined}
                data-testid={tab.testId}
                title={tab.label}
                onClick={() => {
                  if (tab.id === 'disha') {
                    if (typeof window !== 'undefined' && 'DeviceOrientationEvent' in window) {
                      const DevOrient = window.DeviceOrientationEvent as unknown as {
                        requestPermission?: () => Promise<'granted' | 'denied'>;
                      };
                      if (typeof DevOrient.requestPermission === 'function') {
                        DevOrient.requestPermission().catch(() => {});
                      }
                    }
                  }
                  onNavigate(tab.id);
                }}
                className={`relative flex flex-col items-center justify-center gap-1 px-0.5 py-2 min-w-0 w-full h-full transition-all cursor-pointer active:scale-95 group ${
                  isActive
                    ? 'bg-[#F0FDFA] text-[#0F766E]'
                    : 'text-[#4A6B68] hover:bg-[#F6FBF9] hover:text-[#163B39]'
                }`}
              >
                {/* Active Royal Gold Top Accent Bar */}
                {isActive && (
                  <span
                    data-testid={`${tab.testId}-active-indicator`}
                    className="absolute top-0 left-1/2 -translate-x-1/2 w-8 h-0.8 bg-[#C69C45] rounded-b-full shadow-2xs"
                  />
                )}

                {/* Clearly visible navigation icon */}
                <Icon
                  style={{ width: '24px', height: '24px' }}
                  className={`shrink-0 transition-transform ${
                    isActive ? 'scale-105 text-[#0F766E]' : 'group-hover:scale-105 text-[#4A6B68]'
                  }`}
                />

                {/* Readable two-line labels; never truncate individual matras. */}
                <span
                  className={`text-[12px] sm:text-[13px] font-extrabold tracking-normal text-center leading-[1.35] max-w-full px-0.5 whitespace-normal break-words ${
                    isActive ? 'text-[#0F766E]' : 'text-[#4A6B68] group-hover:text-[#163B39]'
                  }`}
                >
                  {tab.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </nav>
  );
});

export default BottomNavigationBar;

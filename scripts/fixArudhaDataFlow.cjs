const fs = require('fs');
const path = require('path');

const filePath = path.resolve(process.cwd(), 'src/components/KundliManagerView.tsx');
let content = fs.readFileSync(filePath, 'utf8');

// 1. Place authoritative jaimini, specialLagnas, and arudhaLagnaInfo right after d9VargaChart (before gocharChartData & activeSwipeChart)
const d9VargaAnchor = `  const d9VargaChart = useMemo(
    () =>
      getOrComputeDerived(\`\${birthCacheKey}|varga:9\`, () =>
        calculateDivisionalChart(chartData.planets, chartData.ascendant, 9)
      ),
    [birthCacheKey, chartData.planets, chartData.ascendant]
  );`;

const d9VargaReplacement = `  const d9VargaChart = useMemo(
    () =>
      getOrComputeDerived(\`\${birthCacheKey}|varga:9\`, () =>
        calculateDivisionalChart(chartData.planets, chartData.ascendant, 9)
      ),
    [birthCacheKey, chartData.planets, chartData.ascendant]
  );

  // Authoritative Jaimini & Arudha Lagna Calculation (single source of truth across Charts, Jaimini, SpecialLagna, and Share/AI Export)
  const jaimini = useMemo(
    () =>
      getOrComputeDerived(\`\${birthCacheKey}|jaimini\`, () =>
        calculateJaimini(chartData.planets, chartData.ascendant, parsedDate)
      ),
    [birthCacheKey, chartData.planets, chartData.ascendant, parsedDate]
  );

  const arudhaLagnaInfo = useMemo(
    () => jaimini.arudhaLagna,
    [jaimini]
  );

  // Authoritative Special Lagnas Calculation
  const specialLagnas = useMemo(
    () =>
      calculateSpecialLagnas(
        parsedDate,
        selectedCity.latitude,
        selectedCity.longitude,
        chartData.planets,
        chartData.ascendant,
        ayanamsha
      ),
    [parsedDate, selectedCity.latitude, selectedCity.longitude, chartData.planets, chartData.ascendant, ayanamsha]
  );`;

if (!content.includes(d9VargaAnchor)) {
  throw new Error('Could not find d9VargaAnchor');
}
content = content.replace(d9VargaAnchor, d9VargaReplacement);

// 2. Simplify activeSwipeChart to use jaimini & specialLagnas directly and give Arudha Lagna a clean, accurate title/label
const swipeArudhaOld = `    if (activeChartTab === 'karakamsha' || activeChartTab === 'swamsha' || activeChartTab === 'arudha') {
      const jaiminiChartData = getOrComputeDerived(\`\${birthCacheKey}|jaimini\`, () =>
        calculateJaimini(chartData.planets, chartData.ascendant, parsedDate)
      );
      const ak = jaiminiChartData.atmakaraka || jaiminiChartData.karakas[0];
      if (activeChartTab === 'karakamsha') {
        const recentered = recenterFromSign(d1VargaChart.planets, d1VargaChart.ascendant, ak.navamshaSignIndex);
        return {
          key: activeChartTab,
          label: tabMeta.label,
          shortBadge: tabMeta.shortBadge,
          title: \`कारकांश कुंडली — आत्मकारक \${ak.planetHindi}\`,
          subtitle: tabMeta.subtitle,
          planets: recentered.planets,
          ascendant: recentered.ascendant,
          lagnaSummaryLabel: \`कारकांश लग्न: \${ak.navamshaSignHindiName} (आत्मकारक: \${ak.planetHindi})\`
        };
      }
      if (activeChartTab === 'swamsha') {
        const recentered = recenterFromSign(d9VargaChart.planets, d9VargaChart.ascendant, ak.navamshaSignIndex);
        return {
          key: activeChartTab,
          label: tabMeta.label,
          shortBadge: tabMeta.shortBadge,
          title: \`स्वांश कुंडली — आत्मकारक \${ak.planetHindi}\`,
          subtitle: tabMeta.subtitle,
          planets: recentered.planets,
          ascendant: recentered.ascendant,
          lagnaSummaryLabel: \`स्वांश लग्न: \${ak.navamshaSignHindiName} (D9 आत्मकारक: \${ak.planetHindi})\`
        };
      }
      const al = jaiminiChartData.arudhaLagna;
      const recentered = recenterFromSign(d1VargaChart.planets, d1VargaChart.ascendant, al.signIndex);
      return {
        key: activeChartTab,
        label: tabMeta.label,
        shortBadge: tabMeta.shortBadge,
        title: 'आरूढ़ एवं इंदु लग्न चक्र',
        subtitle: tabMeta.subtitle,
        planets: recentered.planets,
        ascendant: recentered.ascendant,
        lagnaSummaryLabel: \`आरूढ़ लग्न (AL): \${al.signHindiName} (लग्न से भाव \${al.houseFromLagna})\`
      };
    }

    if (activeChartTab === 'indu') {
      const il = calculateSpecialLagnas(
        parsedDate,
        selectedCity.latitude,
        selectedCity.longitude,
        chartData.planets,
        chartData.ascendant,
        ayanamsha
      ).induLagna;`;

const swipeArudhaNew = `    if (activeChartTab === 'karakamsha' || activeChartTab === 'swamsha' || activeChartTab === 'arudha') {
      const ak = jaimini.atmakaraka || jaimini.karakas[0];
      if (activeChartTab === 'karakamsha') {
        const recentered = recenterFromSign(d1VargaChart.planets, d1VargaChart.ascendant, ak.navamshaSignIndex);
        return {
          key: activeChartTab,
          label: tabMeta.label,
          shortBadge: tabMeta.shortBadge,
          title: \`कारकांश कुंडली — आत्मकारक \${ak.planetHindi}\`,
          subtitle: tabMeta.subtitle,
          planets: recentered.planets,
          ascendant: recentered.ascendant,
          lagnaSummaryLabel: \`कारकांश लग्न: \${ak.navamshaSignHindiName} (आत्मकारक: \${ak.planetHindi})\`
        };
      }
      if (activeChartTab === 'swamsha') {
        const recentered = recenterFromSign(d9VargaChart.planets, d9VargaChart.ascendant, ak.navamshaSignIndex);
        return {
          key: activeChartTab,
          label: tabMeta.label,
          shortBadge: tabMeta.shortBadge,
          title: \`स्वांश कुंडली — आत्मकारक \${ak.planetHindi}\`,
          subtitle: tabMeta.subtitle,
          planets: recentered.planets,
          ascendant: recentered.ascendant,
          lagnaSummaryLabel: \`स्वांश लग्न: \${ak.navamshaSignHindiName} (D9 आत्मकारक: \${ak.planetHindi})\`
        };
      }
      const al = arudhaLagnaInfo;
      const recentered = recenterFromSign(d1VargaChart.planets, d1VargaChart.ascendant, al.signIndex);
      return {
        key: activeChartTab,
        label: 'आरूढ़ लग्न',
        shortBadge: 'AL',
        title: \`आरूढ़ लग्न (AL) — \${al.signHindiName}\`,
        subtitle: tabMeta.subtitle,
        planets: recentered.planets,
        ascendant: recentered.ascendant,
        lagnaSummaryLabel: \`आरूढ़ लग्न (AL): \${al.signHindiName} (लग्न से भाव \${al.houseFromLagna})\`
      };
    }

    if (activeChartTab === 'indu') {
      const il = specialLagnas.induLagna;`;

if (!content.includes(swipeArudhaOld)) {
  throw new Error('Could not find swipeArudhaOld');
}
content = content.replace(swipeArudhaOld, swipeArudhaNew);

// Update activeSwipeChart dependency array to include jaimini, arudhaLagnaInfo, specialLagnas
const swipeDepsOld = `    d1VargaChart,
    d9VargaChart,
    moon,`;
const swipeDepsNew = `    d1VargaChart,
    d9VargaChart,
    jaimini,
    arudhaLagnaInfo,
    specialLagnas,
    moon,`;
content = content.replace(swipeDepsOld, swipeDepsNew);

// 3. Remove the duplicate gated `const jaimini = useMemo(...)` and duplicate `specialLagnas` / `arudhaLagnaInfo` lower down
const duplicateJaiminiOld = `  const jaimini = useMemo(() => {
    if (activeTab !== 'Jaimini') return null;
    return getOrComputeDerived(\`\${birthCacheKey}|jaimini\`, () =>
      calculateJaimini(chartData.planets, chartData.ascendant, parsedDate)
    );
  }, [activeTab, birthCacheKey, chartData.planets, chartData.ascendant, parsedDate]);`;

if (!content.includes(duplicateJaiminiOld)) {
  throw new Error('Could not find duplicateJaiminiOld');
}
content = content.replace(duplicateJaiminiOld, '');

const duplicateSpecialAndArudhaOld = `  // Authoritative Special Lagnas Calculation
  const specialLagnas = useMemo(
    () =>
      calculateSpecialLagnas(
        parsedDate,
        selectedCity.latitude,
        selectedCity.longitude,
        chartData.planets,
        chartData.ascendant,
        ayanamsha
      ),
    [parsedDate, selectedCity.latitude, selectedCity.longitude, chartData.planets, chartData.ascendant, ayanamsha]
  );

  // Authoritative Arudha Lagna (from Jaimini engine) for unified display alongside Indu Lagna
  const arudhaLagnaInfo = useMemo(
    () =>
      getOrComputeDerived(\`\${birthCacheKey}|jaimini\`, () =>
        calculateJaimini(chartData.planets, chartData.ascendant, parsedDate)
      ).allArudhas[0],
    [birthCacheKey, chartData.planets, chartData.ascendant, parsedDate]
  );`;

if (!content.includes(duplicateSpecialAndArudhaOld)) {
  throw new Error('Could not find duplicateSpecialAndArudhaOld');
}
content = content.replace(duplicateSpecialAndArudhaOld, '');

// 4. Pass jaimini and specialLagnas into sharePayload so Arudha Lagna flows into Share & AI Export
const sharePayloadOld = `      ashtakavarga: d1Ashtakavarga,
      planetaryAvasthasAndBala,
      parsedBirthDate: parsedDate
    }),
    [
      personName,
      gender,
      birthDate,
      birthTime,
      selectedCity,
      chartData.ayanamshaName,
      chartData.ayanamsha,
      activeSwipeChart,
      displayedChart,
      d9VargaChart,
      chartData.houses,
      dashaData,
      d1Ashtakavarga,
      planetaryAvasthasAndBala,
      parsedDate
    ]`;

const sharePayloadNew = `      ashtakavarga: d1Ashtakavarga,
      planetaryAvasthasAndBala,
      specialLagnas,
      jaimini,
      parsedBirthDate: parsedDate
    }),
    [
      personName,
      gender,
      birthDate,
      birthTime,
      selectedCity,
      chartData.ayanamshaName,
      chartData.ayanamsha,
      activeSwipeChart,
      displayedChart,
      d9VargaChart,
      chartData.houses,
      dashaData,
      d1Ashtakavarga,
      planetaryAvasthasAndBala,
      specialLagnas,
      jaimini,
      parsedDate
    ]`;

if (!content.includes(sharePayloadOld)) {
  throw new Error('Could not find sharePayloadOld');
}
content = content.replace(sharePayloadOld, sharePayloadNew);

// 5. Enrich renderArudhaAndInduCombinedCard() with arudhaLagnaInfo's rich fields and render it in activeTab === 'Charts' when activeChartTab is 'arudha' or 'indu'
const arudhaCardOld = `          <strong
            data-testid="arudha-lagna-rashi"
            className="text-sm sm:text-base text-[#163B39] block"
          >
            {arudhaLagnaInfo.signHindiName} राशि • स्वामी: {alSignLordHindi} (लग्नेश: {lagnaLordHindi} - {lagnaLordSignHindi})
          </strong>
        </div>`;

const arudhaCardNew = `          <strong
            data-testid="arudha-lagna-rashi"
            className="text-sm sm:text-base text-[#163B39] block"
          >
            {arudhaLagnaInfo.signHindiName} राशि • स्वामी: {alSignLordHindi} (लग्नेश: {lagnaLordHindi} - {lagnaLordSignHindi})
          </strong>
          <div className="text-[11px] text-[#4A6B68] font-medium flex flex-wrap items-center justify-between gap-1 pt-0.5">
            <span>{arudhaLagnaInfo.exceptionRuleHindi || 'सामान्य गणना'}</span>
            <span>
              स्थित ग्रह: {arudhaLagnaInfo.occupyingPlanetsHindi && arudhaLagnaInfo.occupyingPlanetsHindi.length > 0
                ? arudhaLagnaInfo.occupyingPlanetsHindi.join(', ')
                : 'ग्रह-रहित'}
            </span>
          </div>
        </div>`;

if (!content.includes(arudhaCardOld)) {
  throw new Error('Could not find arudhaCardOld');
}
content = content.replace(arudhaCardOld, arudhaCardNew);

const chartsEndOld = `              <button
                type="button"
                data-testid="d1-quick-box-bhrigu_nandi_nadi"
                onClick={() => {
                  setIsParamparikMenuOpen(false);
                  setUnavailableOption(null);
                  setActiveTab('BhriguNandiNadi');
                }}
                className="px-0.5 py-0.5 sm:px-2 sm:py-1 rounded-xl border text-[9px] sm:text-[11px] font-extrabold text-center transition-colors flex items-center justify-center h-[36px] sm:h-[40px] min-h-[36px] sm:min-h-[40px] max-h-[36px] sm:max-h-[40px] leading-[1.1] shadow-2xs overflow-hidden bg-[#F6FBF9] hover:bg-[#CCFBF1]/40 text-[#163B39] border-[#E2ECE8] hover:border-[#0F766E]"
              >
                <span>भृगु नंदी नाड़ी</span>
              </button>
            </div>
          </div>
        </div>
      )}`;

const chartsEndNew = `              <button
                type="button"
                data-testid="d1-quick-box-bhrigu_nandi_nadi"
                onClick={() => {
                  setIsParamparikMenuOpen(false);
                  setUnavailableOption(null);
                  setActiveTab('BhriguNandiNadi');
                }}
                className="px-0.5 py-0.5 sm:px-2 sm:py-1 rounded-xl border text-[9px] sm:text-[11px] font-extrabold text-center transition-colors flex items-center justify-center h-[36px] sm:h-[40px] min-h-[36px] sm:min-h-[40px] max-h-[36px] sm:max-h-[40px] leading-[1.1] shadow-2xs overflow-hidden bg-[#F6FBF9] hover:bg-[#CCFBF1]/40 text-[#163B39] border-[#E2ECE8] hover:border-[#0F766E]"
              >
                <span>भृगु नंदी नाड़ी</span>
              </button>
            </div>
          </div>

          {(activeChartTab === 'arudha' || activeChartTab === 'indu') &&
            renderArudhaAndInduCombinedCard()}
        </div>
      )}`;

if (!content.includes(chartsEndOld)) {
  throw new Error('Could not find chartsEndOld');
}
content = content.replace(chartsEndOld, chartsEndNew);

// 6. Include specialLagnas.arudhaLagna in SpecialLagna tab's specialLagnaItems list
const specialLagnaListOld = `        const specialLagnaItems = [
          specialLagnas.horaLagna,
          specialLagnas.ghatiLagna,
          specialLagnas.bhavaLagna,
          specialLagnas.sreeLagna,
          specialLagnas.induLagna,
          specialLagnas.pranapadaLagna,
          specialLagnas.varnadaLagna,
          specialLagnas.pakaLagna
        ];`;

const specialLagnaListNew = `        const specialLagnaItems = [
          specialLagnas.arudhaLagna,
          specialLagnas.induLagna,
          specialLagnas.horaLagna,
          specialLagnas.ghatiLagna,
          specialLagnas.bhavaLagna,
          specialLagnas.sreeLagna,
          specialLagnas.pranapadaLagna,
          specialLagnas.varnadaLagna,
          specialLagnas.pakaLagna
        ];`;

if (!content.includes(specialLagnaListOld)) {
  throw new Error('Could not find specialLagnaListOld');
}
content = content.replace(specialLagnaListOld, specialLagnaListNew);

fs.writeFileSync(filePath, content, 'utf8');
console.log('Successfully fixed Arudha Lagna data flow in KundliManagerView.tsx');

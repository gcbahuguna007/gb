"""Phase448 real-component Playwright UI checks (not Android hardware verification).

Run with Node >= 24.12 and installed npm dependencies:
    npm run dev
    python validation/phase448/e2e_vimshottari_reference.py

The harness serves PRODUCTION VimshottariToolView and theme CSS. Native Back
is tested only via production routing function simulation; verify on Android device.
"""
import os
import shutil
from playwright.sync_api import sync_playwright, expect

URL = os.environ.get('DASHA_UI_TEST_URL', 'http://127.0.0.1:3000/test-pages/vimshottari.html')


def tab(page, level, index):
    return page.get_by_test_id(f'dasha-tab-{level}-{index}')


def prepare(browser, width=375, height=780, mobile=False):
    page = browser.new_page(viewport={'width':width,'height':height}, is_mobile=mobile, device_scale_factor=2 if mobile else 1)
    page.goto(URL, wait_until='networkidle')
    expect(page.get_by_test_id('vimshottari-tool-screen')).to_be_visible()
    return page


def test_reference_periods_and_full_cycle(browser):
    page = prepare(browser)
    expect(page.get_by_test_id('dasha-tabs-maha').get_by_role('tab')).to_have_count(9)
    assert [int(x.get_attribute('data-planet-index')) for x in page.get_by_test_id('dasha-tabs-maha').get_by_role('tab').all()] == list(range(9))
    tab(page,'maha',0).click()
    expect(page.get_by_test_id('dasha-summary-maha')).to_contain_text('6 वर्ष')
    tab(page,'antar',0).click()
    expect(page.get_by_test_id('dasha-summary-antar')).to_contain_text('3 मास 18 दिन')
    tab(page,'pratyantar',0).click()
    expect(page.get_by_test_id('dasha-summary-pratyantar')).to_contain_text('5 दिन 24 घटिका')
    expect(page.get_by_test_id('dasha-selected-path')).to_have_text('सूर्य / सूर्य / सूर्य')
    # Pratyantar numbering starts from selected antar, and changes with parents.
    tab(page,'maha',2).click()
    expect(page.get_by_test_id('dasha-summary-antar')).to_have_attribute('data-selected','false')
    assert page.get_by_test_id('dasha-tabs-antar').get_by_role('tab').first.get_attribute('data-planet-index') == '2'
    tab(page,'antar',2).click()
    assert page.get_by_test_id('dasha-tabs-pratyantar').get_by_role('tab').first.get_attribute('data-planet-index') == '2'
    tab(page,'pratyantar',2).click()
    expect(page.get_by_test_id('dasha-summary-pratyantar')).to_contain_text('8 दिन 34 घटिका 30 पल')
    page.close()


def test_clickable_breadcrumb_and_back(browser):
    page = prepare(browser)
    for level, idx in [('maha',0),('antar',1),('pratyantar',2)]:
        tab(page,level,idx).click()
    expect(page.get_by_test_id('dasha-selected-path')).to_have_text('सूर्य / चन्द्र / मंगल')
    page.get_by_test_id('dasha-breadcrumb-antar').click()
    expect(page.get_by_test_id('dasha-tabs-pratyantar').get_by_role('tab')).to_have_count(9)
    expect(page.get_by_test_id('dasha-summary-pratyantar')).to_have_attribute('data-selected','false')
    expect(page.get_by_test_id('dasha-selected-path')).to_have_text('सूर्य / चन्द्र')
    tab(page,'pratyantar',2).click()
    page.get_by_test_id('dasha-breadcrumb-maha').click()
    expect(page.get_by_test_id('dasha-tabs-pratyantar')).to_have_count(0)
    expect(page.get_by_test_id('dasha-tabs-antar')).to_have_count(9)
    expect(page.get_by_test_id('dasha-selected-path')).to_have_text('सूर्य')
    tab(page,'antar',1).click()
    tab(page,'pratyantar',2).click()
    back=page.get_by_test_id('simulate-android-back')
    for expected in ('सूर्य / चन्द्र','सूर्य',None):
        back.click()
        if expected: expect(page.get_by_test_id('dasha-selected-path')).to_have_text(expected)
        else: expect(page.get_by_test_id('dasha-selected-path')).to_have_text('महादशा का ग्रह चुनें')
    back.click()
    expect(page.get_by_test_id('tools-returned')).to_be_visible()
    page.close()


def test_mobile_themes_and_offline_interactions(browser):
    for width in (320,360,375,412,768):
        page = prepare(browser,width=width,mobile=width<500)
        for palette in ('classic','royal','indigo','rose'):
            page.get_by_test_id(f'test-palette-{palette}').click()
            tab(page,'maha',4).click()
            tab(page,'antar',5).click()
            tab(page,'pratyantar',6).click()
            assert page.evaluate('document.documentElement.scrollWidth <= window.innerWidth'), (width,palette)
            for level in ('maha','antar','pratyantar'):
                selected=page.get_by_test_id(f'dasha-tabs-{level}').get_by_role('tab',selected=True)
                expect(selected).to_have_count(1)
                style=selected.evaluate('e=>getComputedStyle(e).borderTopStyle')
                assert style=={'maha':'solid','antar':'double','pratyantar':'dashed'}[level],(palette,style)
            assert page.get_by_test_id('dasha-breadcrumb-maha').evaluate('e=>e.getBoundingClientRect().height')>=44
        # Already-loaded standalone reference must keep operating without network.
        page.context.set_offline(True)
        tab(page,'maha',2).click()
        tab(page,'antar',2).click()
        tab(page,'pratyantar',2).click()
        expect(page.get_by_test_id('dasha-summary-pratyantar')).to_contain_text('8 दिन 34 घटिका 30 पल')
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
        page.context.set_offline(False)
        page.close()


if __name__ == '__main__':
    with sync_playwright() as p:
        chrome_path=shutil.which('chromium') or shutil.which('google-chrome') or shutil.which('chrome')
        options={'executable_path':chrome_path} if chrome_path else {}
        browser=p.chromium.launch(headless=True,args=['--no-sandbox'],**options)
        for check in (test_reference_periods_and_full_cycle,test_clickable_breadcrumb_and_back,test_mobile_themes_and_offline_interactions):
            check(browser)
            print('PASS',check.__name__)
        browser.close()

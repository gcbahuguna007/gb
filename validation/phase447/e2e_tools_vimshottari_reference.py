"""Production React components in test harness; actual Playwright browser checks.

Run Vite with npm dependencies installed and Node >=24.12.0:
  npm run dev
  python validation/phase447/e2e_tools_vimshottari_reference.py

Android native back is route-simulated here, not a physical hardware Back test.
"""
import os
import shutil
from playwright.sync_api import sync_playwright, expect

URL = os.environ.get('DASHA_UI_TEST_URL', 'http://127.0.0.1:3000/test-pages/vimshottari.html')


def get_tab(page, level, index):
    return page.get_by_test_id(f'dasha-tab-{level}-{index}')


def test_tools_palettes(browser):
    page = browser.new_page(viewport={'width': 375, 'height': 760})
    page.goto(URL, wait_until='networkidle')
    page.get_by_test_id('show-tools').click()
    expect(page.get_by_test_id('tools-screen')).to_be_visible()
    expect(page.locator('.tools-list-entry')).to_have_count(5)
    expect(page.get_by_test_id('tool-tab-tools-vimshottar-dasha')).to_contain_text('विंशोत्तरी दशा')
    colors = set()
    for palette in ('classic', 'royal', 'indigo', 'rose'):
        page.get_by_test_id(f'test-palette-{palette}').click()
        result = page.evaluate("""() => {
           const root = getComputedStyle(document.documentElement);
           const title = getComputedStyle(document.querySelector('.tools-page-heading'));
           const entry = getComputedStyle(document.querySelector('.tools-list-entry'));
           const arrow = getComputedStyle(document.querySelector('.tools-entry-arrow'));
           return { ink: root.getPropertyValue('--appearance-ink').trim(),
                    accent: root.getPropertyValue('--appearance-accent').trim(),
                    border: root.getPropertyValue('--appearance-border').trim(),
                    title: title.color, button: entry.color, borderColor: entry.borderTopColor,
                    arrow: arrow.color};
        }""")
        # Compare CSS computed values directly (both sides share CSSOM conversion).
        assert result['title'] == result['button'], (palette, result)
        assert result['borderColor'] != 'rgba(0, 0, 0, 0)', result
        colors.add(result['borderColor'])
    assert len(colors) == 4, colors
    page.get_by_test_id('test-high-contrast').click()
    page.get_by_test_id('test-strong-borders').click()
    assert page.locator('.tools-list-entry').first.evaluate('e => getComputedStyle(e).borderTopWidth') == '2px'
    page.get_by_test_id('tool-tab-tools-vimshottar-dasha').click()
    expect(page.get_by_test_id('vimshottari-tool-screen')).to_be_visible()
    page.close()


def test_selected_periods_and_borders(browser):
    page = browser.new_page(viewport={'width': 375, 'height': 740})
    page.goto(URL, wait_until='networkidle')
    for level, planet in [('maha', 4), ('antar', 5), ('pratyantar', 6)]:
        get_tab(page, level, planet).click()
        current = page.get_by_test_id(f'dasha-summary-{level}')
        expect(current).to_have_attribute('data-selected', 'true')
        expect(current).to_contain_text('अवधि:')
        expect(get_tab(page, level, planet)).to_have_attribute('aria-selected', 'true')
    expect(page.get_by_test_id('dasha-selected-path')).to_have_text('बृहस्पति / शनि / बुध')
    for level, expected_style in [('maha', 'solid'), ('antar', 'double'), ('pratyantar', 'dashed')]:
        tab = get_tab(page, level, {'maha':4,'antar':5,'pratyantar':6}[level])
        assert tab.evaluate('e => getComputedStyle(e).borderTopStyle') == expected_style
        assert page.get_by_test_id(f'dasha-summary-{level}').evaluate('e => getComputedStyle(e).borderTopStyle') == expected_style
    # This reference screen cannot show birth-based calendar dates.
    expect(page.get_by_test_id('vimshottari-tool-screen')).to_contain_text('जन्म-कुंडली या वास्तविक कैलेंडर तिथियों से संबंधित नहीं है')
    # Parent change clears old child selections and their summaries.
    get_tab(page, 'maha', 0).click()
    expect(page.get_by_test_id('dasha-summary-antar')).to_have_attribute('data-selected', 'false')
    expect(page.get_by_test_id('dasha-summary-pratyantar')).to_have_attribute('data-selected', 'false')
    page.close()


def test_mobile_list_and_tabs(browser):
    for width in (320, 360, 375, 412):
        page = browser.new_page(viewport={'width': width, 'height': 750}, is_mobile=True, device_scale_factor=2)
        page.goto(URL, wait_until='networkidle')
        page.get_by_test_id('show-tools').click()
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'), f'tools overflow at {width}'
        page.get_by_test_id('tool-tab-tools-vimshottar-dasha').click()
        get_tab(page, 'maha', 4).click()
        get_tab(page, 'antar', 5).click()
        get_tab(page, 'pratyantar', 6).click()
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'), f'dasha overflow at {width}'
        page.close()


if __name__ == '__main__':
    with sync_playwright() as p:
        browser_path = shutil.which('chromium') or shutil.which('google-chrome') or shutil.which('chrome')
        options = {'executable_path': browser_path} if browser_path else {}
        browser = p.chromium.launch(headless=True, args=['--no-sandbox'], **options)
        for test in (test_tools_palettes, test_selected_periods_and_borders, test_mobile_list_and_tabs):
            test(browser)
            print('PASS', test.__name__)
        browser.close()

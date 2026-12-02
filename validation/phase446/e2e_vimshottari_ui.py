"""Actual Chromium/Playwright DOM tests for 9 planet tabs, mobile viewport,
custom palettes and the production Android Back routing function. Requires
npm dependencies, a running Vite dev server and Python playwright.

  npm run dev
  python validation/phase446/e2e_vimshottari_ui.py

Android Back is *simulated at the Capacitor routing function*, not verified on
an Android device; use a physical Android device/emulator for final acceptance.
"""
from playwright.sync_api import sync_playwright, expect
import os
import shutil

URL = os.environ.get('DASHA_UI_TEST_URL', 'http://127.0.0.1:3000/test-pages/vimshottari.html')


def tab(page, level, i):
    return page.get_by_test_id(f'dasha-tab-{level}-{i}')


def test_interactions(browser):
    page = browser.new_page(viewport={'width': 375, 'height': 760})
    page.goto(URL, wait_until='networkidle')
    expect(page.get_by_test_id('dasha-tabs-maha').get_by_role('tab')).to_have_count(9)
    expect(page.get_by_test_id('dasha-tabs-antar')).to_have_count(0)
    tab(page, 'maha', 0).click()  # Sun / 6 years
    expect(tab(page, 'maha', 0)).to_have_attribute('aria-selected', 'true')
    expect(page.get_by_test_id('dasha-tabs-antar').get_by_role('tab')).to_have_count(9)
    expect(tab(page, 'antar', 0)).to_contain_text('सूर्य')
    tab(page, 'antar', 1).click()  # Sun > Moon
    expect(tab(page, 'antar', 1)).to_have_attribute('aria-selected', 'true')
    expect(page.get_by_test_id('dasha-tabs-pratyantar').get_by_role('tab')).to_have_count(9)
    expect(tab(page, 'pratyantar', 1)).to_contain_text('चन्द्र')
    tab(page, 'pratyantar', 2).click()
    expect(tab(page, 'pratyantar', 2)).to_have_attribute('aria-selected', 'true')
    expect(page.get_by_test_id('dasha-selected-path')).to_contain_text('सूर्य / चन्द्र / मंगल')
    tab(page, 'maha', 5).click()  # Change parent resets all children
    expect(page.get_by_test_id('dasha-tabs-antar').get_by_role('tab')).to_have_count(9)
    expect(page.get_by_test_id('dasha-tabs-pratyantar')).to_have_count(0)
    expect(page.get_by_test_id('dasha-selected-path')).to_have_text('शनि')
    # Keyboard arrows switch active tab, not just focus an inert button.
    tab(page, 'maha', 5).focus()
    page.keyboard.press('ArrowRight')
    expect(tab(page, 'maha', 6)).to_have_attribute('aria-selected', 'true')
    assert tab(page, 'maha', 6).evaluate('(e) => document.activeElement === e')
    page.close()


def test_mobile(browser):
    for width in (320, 360, 375, 412):
        page = browser.new_page(viewport={'width': width, 'height': 740}, is_mobile=True, device_scale_factor=2)
        page.goto(URL, wait_until='networkidle')
        tab(page, 'maha', 0).click()
        tab(page, 'antar', 0).click()
        tab(page, 'pratyantar', 0).click()
        assert page.evaluate('document.documentElement.scrollWidth <= window.innerWidth'), f'horizontal overflow at {width}px'
        assert page.get_by_test_id('dasha-tabs-maha').evaluate('e => getComputedStyle(e).gridTemplateColumns.split(" ").length') == 3
        page.close()


def test_palettes(browser):
    page = browser.new_page(viewport={'width': 400, 'height': 740})
    page.goto(URL, wait_until='networkidle')
    tab(page, 'maha', 0).click()
    styles = []
    for palette in ('classic', 'royal', 'indigo', 'rose'):
        page.get_by_test_id(f'test-palette-{palette}').click()
        selected = tab(page, 'maha', 0)
        border = selected.evaluate('e => getComputedStyle(e).borderTopColor')
        color = selected.evaluate('e => getComputedStyle(e).color')
        assert border != 'rgba(0, 0, 0, 0)', palette
        styles.append((border, color))
    assert len({c[0] for c in styles}) == 4, styles
    assert len({c[1] for c in styles}) >= 2, styles
    page.close()


def test_android_back_route(browser):
    page = browser.new_page(viewport={'width': 375, 'height': 740})
    page.goto(URL, wait_until='networkidle')
    tab(page, 'maha', 0).click()
    tab(page, 'antar', 1).click()
    tab(page, 'pratyantar', 2).click()
    back = page.get_by_test_id('simulate-android-back')
    back.click()  # pratyantar deselected, remain on tool
    expect(tab(page, 'pratyantar', 2)).to_have_attribute('aria-selected', 'false')
    expect(page.get_by_test_id('vimshottari-tool-screen')).to_have_count(1)
    back.click()  # antar cleared, pratyantar section vanishes
    expect(page.get_by_test_id('dasha-tabs-pratyantar')).to_have_count(0)
    back.click()  # maha cleared, antar section vanishes
    expect(page.get_by_test_id('dasha-tabs-antar')).to_have_count(0)
    back.click()  # only now return to Tools
    expect(page.get_by_test_id('tools-returned')).to_be_visible()
    page.close()


if __name__ == '__main__':
    with sync_playwright() as p:
        browser_path = shutil.which('chromium') or shutil.which('google-chrome') or shutil.which('chrome')
        options = {'executable_path': browser_path} if browser_path else {}
        chromium = p.chromium.launch(headless=True, args=['--no-sandbox'], **options)
        for test in (test_interactions, test_mobile, test_palettes, test_android_back_route):
            test(chromium)
            print('PASS', test.__name__)
        chromium.close()

from playwright.sync_api import sync_playwright

def verify_cmd_k(page):
    page.goto('http://localhost:3008')
    page.wait_for_selector('input[aria-label="Search articles, CVEs, or software"]')

    # Take full page screenshot of the visual hint
    page.screenshot(path='verification/cmd_k_hint.png', full_page=True)

if __name__ == '__main__':
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        page = browser.new_page(viewport={'width': 1280, 'height': 800})
        try:
            verify_cmd_k(page)
        finally:
            browser.close()

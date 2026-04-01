from playwright.sync_api import sync_playwright
import time

def verify_shortcut():
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        context = browser.new_context()
        page = context.new_page()

        try:
            print("Navigating to home page...")
            page.goto("http://localhost:3008")

            # Wait for search input to be visible and have the hint
            print("Waiting for page load...")
            page.wait_for_selector('input[aria-label="Search articles, CVEs, or software"]')

            # Small delay for hydration and useEffect to run
            time.sleep(2)

            # Take screenshot showing the hint
            print("Taking screenshot with hint...")
            page.screenshot(path="verification_with_hint.png")

            # Send Cmd+K / Ctrl+K
            print("Pressing shortcut...")
            # We use 'Control+K' to simulate Windows/Linux since playwright usually defaults to standard platform unless configured
            page.keyboard.press("Control+K")

            # Wait a moment for focus
            time.sleep(1)

            # Take screenshot showing focus
            print("Taking screenshot of focus...")
            page.screenshot(path="verification_focused.png")

            # Check if input is focused
            is_focused = page.evaluate('document.activeElement === document.querySelector("input[aria-label=\'Search articles, CVEs, or software\']")')
            print(f"Is input focused? {is_focused}")

            print("Verification complete!")

        except Exception as e:
            print(f"Verification failed: {e}")
            raise e
        finally:
            browser.close()

if __name__ == "__main__":
    verify_shortcut()

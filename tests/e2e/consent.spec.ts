import { test, expect } from '@playwright/test';

test.describe('YuhQuiz Privacy, Consent Banner & Non-Consent Gating', () => {
  test('1. Banner shows 3 equal-prominence buttons (Anti-Dark Patterns) and gates login when unset', async ({ page }) => {
    await page.goto('/');

    const banner = page.getByTestId('consent-banner');
    await expect(banner).toBeVisible();

    const essentialBtn = page.getByTestId('consent-essential-btn');
    const customizeBtn = page.getByTestId('consent-customize-btn');
    const acceptAllBtn = page.getByTestId('consent-accept-all-btn');

    await expect(essentialBtn).toBeVisible();
    await expect(customizeBtn).toBeVisible();
    await expect(acceptAllBtn).toBeVisible();

    const [boxEssential, boxCustomize, boxAccept] = await Promise.all([
      essentialBtn.boundingBox(),
      customizeBtn.boundingBox(),
      acceptAllBtn.boundingBox(),
    ]);

    expect(boxEssential).not.toBeNull();
    expect(boxCustomize).not.toBeNull();
    expect(boxAccept).not.toBeNull();
    // Anti-Dark Pattern: nút từ chối không bị thu nhỏ hơn nút chấp nhận
    expect(Math.abs(boxEssential!.height - boxAccept!.height)).toBeLessThanOrEqual(4);
    expect(Math.abs(boxCustomize!.height - boxAccept!.height)).toBeLessThanOrEqual(4);

    // Chưa đồng ý -> bấm Đăng nhập phải mở cổng xác nhận trước
    await page.getByTestId('landing-login-btn').click();
    await expect(page.getByTestId('consent-preference-modal')).toBeVisible();
  });

  test('2. Essential-only dismisses banner, preserves optional=false, and unlocks Auth + SignUp legal checkbox', async ({ page }) => {
    await page.goto('/');
    await page.getByTestId('consent-essential-btn').click();

    await expect(page.getByTestId('consent-banner')).toBeHidden();
    const consentRaw = await page.evaluate(() => localStorage.getItem('yq_consent'));
    expect(consentRaw).toBeTruthy();
    const parsed = JSON.parse(consentRaw!);
    expect(parsed.status).toBe('essential_only');
    expect(parsed.essential).toBe(true);
    expect(parsed.optional).toBe(false);

    // Mở AuthModal và chuyển sang Đăng ký -> phải có checkbox đồng ý chưa tick sẵn
    await page.getByTestId('landing-login-btn').click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await dialog.getByRole('button', { name: /Đăng ký tài khoản mới/i }).click();
    const checkbox = dialog.locator('#auth-signup-legal-consent');
    await expect(checkbox).toBeVisible();
    await expect(checkbox).not.toBeChecked();
  });

  test('3. Declining core terms enters Guest/Read-only mode, keeps policies readable, and allows re-consent', async ({ page }) => {
    await page.goto('/');
    await page.getByTestId('consent-customize-btn').click();
    await expect(page.getByTestId('consent-preference-modal')).toBeVisible();

    await page.getByTestId('consent-decline-core-btn').click();
    await expect(page.getByTestId('guest-readonly-notice')).toBeVisible();
    await expect(page.getByTestId('landing-login-btn')).toBeDisabled();
    await expect(page.getByTestId('landing-teacher-btn')).toBeDisabled();
    await expect(page.getByTestId('landing-student-btn')).toBeDisabled();

    // Các trang chính sách vẫn đọc được ở chế độ Guest/Read-only
    await page.goto('/legal/cookies');
    await expect(page.getByRole('heading', { name: /Chính sách Sử dụng Cookie/i })).toBeVisible();
    await expect(page.locator('table')).toBeVisible();

    // Quay lại trang chủ và cấp phép lại từ nút thông báo hoặc Footer
    await page.goto('/');
    await page.getByTestId('footer-consent-settings').click();
    await expect(page.getByTestId('consent-preference-modal')).toBeVisible();
    await page.getByRole('button', { name: 'Chấp nhận tất cả' }).click();

    await expect(page.getByTestId('guest-readonly-notice')).toBeHidden();
    await expect(page.getByTestId('landing-login-btn')).toBeEnabled();
  });

  test('4. Mobile (375x812) renders ConsentBanner, PreferenceModal, and /legal/cookies without clipping or overflow', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto('/');

    const banner = page.getByTestId('consent-banner');
    await expect(banner).toBeVisible();
    const hasOverflowLanding = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    expect(hasOverflowLanding).toBe(false);

    await page.getByTestId('consent-customize-btn').click();
    await expect(page.getByTestId('consent-preference-modal')).toBeVisible();

    await page.goto('/legal/cookies');
    const headerOverflow = await page.evaluate(() => {
      const homeBtn = Array.from(document.querySelectorAll('header button')).pop();
      const rect = homeBtn?.getBoundingClientRect();
      return {
        pageOverflow: document.documentElement.scrollWidth > window.innerWidth,
        rightEdge: rect ? rect.right : 0,
      };
    });
    expect(headerOverflow.pageOverflow).toBe(false);
    expect(headerOverflow.rightEdge).toBeLessThanOrEqual(375);
  });
});

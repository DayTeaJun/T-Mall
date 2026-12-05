import { test, expect } from "@playwright/test";

test("로그인하면 마이페이지 링크가 보인다", async ({ page }) => {
  await page.goto("/signin");

  await page.locator("#email").fill(process.env.TEST_USER_EMAIL ?? "");
  await page.locator("#password").fill(process.env.TEST_USER_PASSWORD ?? "");
  await page.getByRole("button", { name: "로그인", exact: true }).click();

  await expect(page.getByText("마이페이지")).toBeVisible();
});

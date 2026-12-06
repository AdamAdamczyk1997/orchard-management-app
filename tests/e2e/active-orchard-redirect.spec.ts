import { expect, test } from "@playwright/test";
import { loginWithPassword, waitForDashboard } from "./support/app";
import { SEEDED_USERS } from "./support/fixtures";

test("active orchard sync keeps malformed next redirects on the app origin", async ({ page }) => {
  await loginWithPassword(
    page,
    SEEDED_USERS.owner.email,
    SEEDED_USERS.owner.password,
  );
  await waitForDashboard(page, SEEDED_USERS.owner.primaryOrchardName);
  const appOrigin = new URL(page.url()).origin;

  for (const next of ["/\\example.com", "/\t/example.com", "/\n/example.com"]) {
    const response = await page.request.get(
      `/auth/sync-active-orchard?${new URLSearchParams({ next })}`,
      { maxRedirects: 0 },
    );
    expect(response.status()).toBe(307);
    expect(response.headers().location).toBe(`${appOrigin}/dashboard`);
  }

  await page.goto("/dashboard");
  await waitForDashboard(page, SEEDED_USERS.owner.primaryOrchardName);
});

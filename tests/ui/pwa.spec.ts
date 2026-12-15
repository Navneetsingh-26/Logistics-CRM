import { expect, test } from "../support/ui";

test("the app can be installed: manifest, icons and service worker", async ({ page, request }) => {
  await page.goto("/login");
  const href = await page.locator('link[rel="manifest"]').getAttribute("href");
  const manifest = await (await request.get(href!)).json();
  expect(manifest).toMatchObject({ display: "standalone", start_url: "/" });
  for (const icon of manifest.icons) expect((await request.get(icon.src)).headers()["content-type"]).toBe("image/png");
  await expect.poll(() => page.evaluate(async () => Boolean((await navigator.serviceWorker.getRegistration())?.active))).toBe(true);
});

test("without internet a friendly page is shown, and no customer data is stored", async ({ page, context, data }) => {
  const customer = await data.customer();
  await page.goto("/customers");
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.goto(`/customers/${customer.id}`);
  await context.setOffline(true);
  await page.goto("/customers");
  await expect(page.getByRole("heading", { name: "No internet connection" })).toBeVisible();
  const stored = await page.evaluate(async () => {
    const urls = [];
    for (const name of await caches.keys()) for (const req of await (await caches.open(name)).keys()) urls.push(new URL(req.url).pathname);
    return urls;
  });
  expect(stored).toEqual(["/offline.html"]);
  await context.setOffline(false);
});

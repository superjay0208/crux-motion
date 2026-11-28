import { expect, test, type Page } from "@playwright/test";
import { initialInputs } from "../src/core/types";
import { observation } from "../tests/fixtures/hands";

async function provideCamera(page: Page) {
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = async () => {
      const canvas = document.createElement("canvas");
      canvas.width = 640;
      canvas.height = 480;
      const context = canvas.getContext("2d")!;
      const draw = () => context.fillRect(0, 0, canvas.width, canvas.height);
      draw();
      setInterval(draw, 100);
      return canvas.captureStream(10);
    };
  });
}
test("camera play shows the uncropped feed beside the wall and expands on demand", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await provideCamera(page);
  await page.goto("/");
  await page.locator("#camera-start").click();
  const preview = page.locator("#camera-preview");
  await expect(preview.locator(".tracking-overlay")).toBeVisible({ timeout: 45000 });
  const before = (await preview.boundingBox())!;
  expect(before.width).toBeGreaterThan(400);
  expect(before.height).toBeGreaterThan(230);
  expect(before.y + before.height).toBeLessThan(720);
  expect((await page.locator("#wall").boundingBox())!.width).toBeGreaterThan(500);
  for (const layer of ["video", ".tracking-overlay"]) {
    await expect(preview.locator(layer)).toHaveCSS("object-fit", "contain");
  }
  await preview.getByRole("button", { name: "Enlarge view" }).click();
  const after = (await preview.boundingBox())!;
  expect(after.width).toBeGreaterThan(before.width * 1.2);
  expect(after.height).toBeGreaterThan(before.height * 1.2);
  await preview.getByRole("button", { name: "Standard view" }).click();
  expect((await preview.boundingBox())!.width).toBeCloseTo(before.width, 0);
  await page.setViewportSize({ width: 390, height: 844 });
  const mobile = (await preview.boundingBox())!;
  expect(mobile.x + mobile.width).toBeLessThanOrEqual(391);
  expect(mobile.y + mobile.height).toBeLessThan(844);
  console.log("Webcam preview (CSS pixels)", { standard: before, enlarged: after, mobile });
});

async function providePoses(page: Page, first: "jug" | "open") {
  const input = initialInputs();
  input.left.target.y = input.right.target.y = 0.15;
  const jug = observation(input, 0, 0);
  input.left.grip = input.right.grip = "release";
  const open = observation(input, 0, 0);
  // Replace only the detector output. Recognition, readiness, physics, fall,
  // result UI, retry and both countdowns run through the production entry point.
  await page.route("**/tracking.worker.js", route => route.fulfill({
    contentType: "text/javascript",
    body: `const poses = ${JSON.stringify({ jug, open })}; self.pose = "${first}";
      self.onmessage = ({data}) => {
        if (data.kind === "init") return postMessage({kind:"ready", delegate:"fixture"});
        data.frame.close();
        postMessage({...poses[self.pose], sequence:data.sequence, t:data.t});
      };`,
  }));
}
test("two tracked Jug fists restart a fallen camera climb without a click", async ({ page }) => {
  await provideCamera(page);
  await providePoses(page, "jug");
  await page.goto("/?route=motion-13");
  await page.locator("#camera-start").click();
  await expect.poll(() => page.evaluate(() => window.cruxMotion.camera.ready)).toBe(true);
  await page.locator("#resume").click();
  await expect(page.locator("#game-overlay")).toBeHidden({ timeout: 8000 });
  const worker = page.workers().find(w => w.url().includes("tracking.worker.js"))!;
  await worker.evaluate(() => { Object.assign(globalThis, { pose: "open" }); });
  await expect(page.locator("#retry-gesture")).toBeVisible();
  await worker.evaluate(() => { Object.assign(globalThis, { pose: "jug" }); });
  await expect(page.locator("#start-countdown")).toBeVisible();
  await expect(page.locator("#game-overlay")).toBeHidden({ timeout: 8000 });
  await expect(page.locator("#route-name")).toHaveText("Freeblast Slab");
  expect(await page.evaluate(() => window.cruxMotion.snapshot.contacts)).toEqual(["start-l", "start-r"]);
});

test("Freerider ledge waits until the player rests and closes both fists", async ({ page }) => {
  await provideCamera(page);
  await providePoses(page, "jug");
  await page.addInitScript(() => {
    localStorage.setItem("crux-motion:v1", JSON.stringify({
      version: 1, cleared: [], best: {}, muted: true, reduced: true, freeriderLedge: true,
    }));
  });
  await page.goto("/?experience=freerider&from=ledge");
  await page.locator("#camera-start").click();
  await expect(page.locator("#ledge-cue")).toHaveText("Lower or open both hands to take a break.");
  const worker = page.workers().find(w => w.url().includes("tracking.worker.js"))!;
  await worker.evaluate(() => { Object.assign(globalThis, { pose: "open" }); });
  await expect(page.locator("#ledge-cue")).toContainText("two Jug fists");
  await worker.evaluate(() => { Object.assign(globalThis, { pose: "jug" }); });
  await expect(page.locator("#route-name")).toHaveText("Monster Offwidth");
  await expect(page.locator("#start-countdown")).toBeVisible();
  await expect(page.locator("#game-overlay")).toBeHidden({ timeout: 8000 });
});

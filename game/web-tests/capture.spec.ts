import { expect, test } from "@playwright/test";

test("camera play shows the uncropped feed beside the wall and expands on demand", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  // Exercise normal camera startup with a 4:3 source and no physical webcam.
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

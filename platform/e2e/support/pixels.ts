// Decode a small CSS-pixel screenshot in the browser so the test observes the composited result.
import type { Page } from "playwright";

export async function redChannel(
  page: Page,
  clip: { x: number; y: number; width: number; height: number },
) {
  const shot = await page.screenshot({ clip, scale: "css" });
  return page.evaluate(async (data) => {
    const image = new Image();
    image.src = "data:image/png;base64," + data;
    await image.decode();
    const canvas = document.createElement("canvas");
    canvas.width = image.width;
    canvas.height = image.height;
    const c = canvas.getContext("2d")!;
    c.drawImage(image, 0, 0);
    return Array.from(
      c.getImageData(0, 0, image.width, image.height).data.filter((_, i) => i % 4 === 0),
    );
  }, shot.toString("base64"));
}

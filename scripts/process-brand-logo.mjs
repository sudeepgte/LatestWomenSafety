import sharp from "sharp";
import path from "path";

const inputPath = path.resolve("public/brand/fight-d-fear-original.jpg");
const outDir = path.resolve("public/brand");

async function processLogo() {
  console.log("Reading original logo...");
  const image = sharp(inputPath);
  const metadata = await image.metadata();
  console.log(`Original dimensions: ${metadata.width}x${metadata.height}`);

  // 1. Get raw pixel buffer with alpha channel
  const { data, info } = await image.ensureAlpha().raw().toBuffer({ resolveWithObject: true });

  const width = info.width;
  const height = info.height;
  const channels = info.channels; // 4: r, g, b, a

  // Find bounding box of the non-white content
  let minX = width;
  let minY = height;
  let maxX = 0;
  let maxY = 0;

  // We convert near-white pixels (e.g. background > 242 on R, G, B) to transparent
  // and smoothly feather edge pixels
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * channels;
      const r = data[idx];
      const g = data[idx + 1];
      const b = data[idx + 2];

      // Check distance from white (255, 255, 255)
      const dist = Math.sqrt(Math.pow(255 - r, 2) + Math.pow(255 - g, 2) + Math.pow(255 - b, 2));

      if (dist < 18) {
        // Pure background
        data[idx + 3] = 0;
      } else if (dist < 45) {
        // Feather edge
        const alpha = Math.round(((dist - 18) / 27) * 255);
        data[idx + 3] = alpha;
        minX = Math.min(minX, x);
        minY = Math.min(minY, y);
        maxX = Math.max(maxX, x);
        maxY = Math.max(maxY, y);
      } else {
        // Solid artwork
        data[idx + 3] = 255;
        minX = Math.min(minX, x);
        minY = Math.min(minY, y);
        maxX = Math.max(maxX, x);
        maxY = Math.max(maxY, y);
      }
    }
  }

  console.log(`Artwork bounding box: (${minX}, ${minY}) to (${maxX}, ${maxY})`);
  const cropWidth = maxX - minX;
  const cropHeight = maxY - minY;

  // Add small 4% padding around the artwork
  const pad = Math.round(cropWidth * 0.04);
  const left = Math.max(0, minX - pad);
  const top = Math.max(0, minY - pad);
  const w = Math.min(width - left, cropWidth + pad * 2);
  const h = Math.min(height - top, cropHeight + pad * 2);

  console.log(`Cropping to (${left}, ${top}, ${w}, ${h})...`);

  const transparentImg = sharp(data, {
    raw: { width, height, channels: 4 },
  }).extract({ left, top, width: w, height: h });

  // Save full transparent PNG
  await transparentImg.clone().png({ quality: 100 }).toFile(path.join(outDir, "fight-d-fear-logo.png"));
  console.log("Saved: fight-d-fear-logo.png");

  // Save WebP version
  await transparentImg.clone().webp({ quality: 95 }).toFile(path.join(outDir, "fight-d-fear-logo.webp"));
  console.log("Saved: fight-d-fear-logo.webp");

  // Save compact icon version (square fitted 128x128)
  await transparentImg.clone().resize(128, 128, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toFile(path.join(outDir, "fight-d-fear-icon.png"));
  console.log("Saved: fight-d-fear-icon.png");

  // Save favicon (32x32) in public root and public/brand
  await transparentImg.clone().resize(32, 32, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toFile(path.resolve("public/favicon.png"));
  await transparentImg.clone().resize(32, 32, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toFile(path.join(outDir, "favicon.png"));
  console.log("Saved: favicon.png");
}

processLogo().catch(err => {
  console.error("Error processing logo:", err);
  process.exit(1);
});

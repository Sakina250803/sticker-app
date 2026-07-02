const sharp = require("sharp");

/**
 * Takes a transparent PNG cutout buffer and adds a solid-color sticker
 * outline plus padding, returning a new PNG buffer with the subject
 * layered on top of its outline.
 *
 * The outline is built by extracting the cutout's alpha channel as a
 * mask, growing it via Gaussian blur + threshold (an isotropic
 * approximation of morphological dilation), then filling the grown
 * mask with the chosen border color.
 *
 * Note: sharp's native dilate() was evaluated and found to behave
 * unreliably across versions/inputs in testing (see project notes),
 * so blur+threshold is used instead -- verified against synthetic
 * masks to grow the mask edge outward isotropically by approximately
 * `borderWidth` pixels.
 */
async function buildSticker(cutoutPngBuffer, { borderWidth, borderColor, feather }) {
  const meta = await sharp(cutoutPngBuffer).metadata();
  const w = meta.width;
  const h = meta.height;

  // Optional feather: soften just the alpha channel for a less jagged edge.
  let workingBuffer = cutoutPngBuffer;
  if (feather > 0) {
    workingBuffer = await featherAlpha(cutoutPngBuffer, feather);
  }

  if (borderWidth <= 0) {
    return workingBuffer;
  }

  const pad = borderWidth + 16;
  const canvasW = w + pad * 2;
  const canvasH = h + pad * 2;
  const { r, g, b } = hexToRgb(borderColor);

  // Place the alpha mask onto a padded canvas first, so the blur has
  // room to grow outward without being clipped at the original image
  // bounds, then grow it by ~borderWidth px via blur+threshold.
  // NOTE: extractChannel() immediately followed by extend() in a single
  // chained pipeline produces incorrect results in this sharp version
  // (the extended border comes out opaque instead of using the given
  // background) -- splitting them across a buffer round-trip avoids it.
  const alphaChannelOnly = await sharp(workingBuffer)
    .ensureAlpha()
    .extractChannel("alpha")
    .png()
    .toBuffer();

  const alphaOnPaddedCanvas = await sharp(alphaChannelOnly)
    .extend({
      top: pad,
      bottom: pad,
      left: pad,
      right: pad,
      background: { r: 0, g: 0, b: 0 },
    })
    .png()
    .toBuffer();

  // Calibrated against a synthetic-mask test: sigma = borderWidth / 1.8
  // with a low threshold grows the mask edge outward by approximately
  // borderWidth pixels, isotropically (no directional bias).
  // NOTE: blur() immediately followed by threshold() in one chain also
  // hits the same sharp bug as extractChannel+extend above -- split
  // across a buffer round-trip.
  const sigma = Math.max(0.3, borderWidth / 1.8);
  const blurredMask = await sharp(alphaOnPaddedCanvas).blur(sigma).png().toBuffer();
  const dilatedMask = await sharp(blurredMask).threshold(3).png().toBuffer();

  // Colorize the dilated mask: a flat color fill with the dilated mask
  // joined on as its alpha channel.
  // NOTE: dest-in composite blend uses the OVERLAY's alpha channel as the
  // mask -- dilatedMask above has no alpha channel (it's a plain 3-channel
  // greyscale-as-RGB image from threshold()), so dest-in silently had
  // nothing to mask with. joinChannel attaches it as real alpha instead.
  const maskSingleChannel = await sharp(dilatedMask).extractChannel(0).png().toBuffer();
  const flatColorRGB = await sharp({
    create: { width: canvasW, height: canvasH, channels: 3, background: { r, g, b } },
  })
    .png()
    .toBuffer();
  const colorLayer = await sharp(flatColorRGB).joinChannel(maskSingleChannel).png().toBuffer();

  // Composite: outline layer, then the original (feathered) subject centered on top.
  const final = await sharp(colorLayer)
    .composite([{ input: workingBuffer, left: pad, top: pad }])
    .png()
    .toBuffer();

  return final;
}

async function featherAlpha(pngBuffer, radius) {
  const alphaChannelOnly = await sharp(pngBuffer)
    .ensureAlpha()
    .extractChannel("alpha")
    .png()
    .toBuffer();
  const alpha = await sharp(alphaChannelOnly)
    .blur(Math.max(0.3, radius))
    .png()
    .toBuffer();

  const rgb = await sharp(pngBuffer).removeAlpha().png().toBuffer();

  return sharp(rgb).ensureAlpha().joinChannel(alpha).png().toBuffer();
}

function hexToRgb(hex) {
  const clean = hex.replace("#", "");
  const r = parseInt(clean.substring(0, 2), 16);
  const g = parseInt(clean.substring(2, 4), 16);
  const b = parseInt(clean.substring(4, 6), 16);
  return { r, g, b };
}

module.exports = { buildSticker };

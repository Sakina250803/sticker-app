const { removeBackground: imglyRemoveBackground } = require("@imgly/background-removal-node");

/**
 * Runs AI-based background removal on an image buffer and returns a PNG buffer
 * with transparency where the background was detected.
 *
 * Uses @imgly/background-removal-node, which runs a segmentation model
 * locally (no external API key, no per-call cost). First call in a process
 * is slower because it loads/caches the model.
 */
async function removeBackground(inputBuffer, mimeType = "image/png") {
  const blob = new Blob([inputBuffer], { type: mimeType });
  const resultBlob = await imglyRemoveBackground(blob, {
    // "isnet" model family, balanced speed/quality. Output as PNG w/ alpha.
    output: {
      format: "image/png",
      quality: 0.92,
    },
  });
  const arrayBuffer = await resultBlob.arrayBuffer();
  return Buffer.from(arrayBuffer);
}

module.exports = { removeBackground };

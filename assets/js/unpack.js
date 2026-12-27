// A helper that works beside the page (a worker): fetches a picture and unpacks it, so the page never has to stop for it.
// It hands over plain pixels: Safari loses the content of a picture that comes from a worker.
/** The depth pictures back to metres, as 16-bit numbers. */
function distances(px, maxDepth) {
  const d = new Uint16Array(px.length), num = new Float32Array(1), bits = new Uint32Array(num.buffer);
  for (let i = 0; i < d.length; i++) {
    num[0] = (((px[i] & 255) + ((px[i] >> 8) & 255) / 255) / 255) * maxDepth;
    d[i] = num[0] > 0.001 ? (bits[0] - 0x38000000) >> 13 : 0;
  }
  return d;
}
let line = Promise.resolve();
onmessage = ({ data: { id, src, depth, width } }) => {
  const file = fetch(src).then(r => (r.ok ? r.blob() : Promise.reject(new Error(r.status))));
  file.catch(() => {});
  line = line.then(async () => { // one at a time
    try {
      const img = await createImageBitmap(await file, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
      const w = width && img.width > width ? width : img.width, h = Math.round((img.height * w) / img.width);
      const g = new OffscreenCanvas(w, h).getContext('2d', { willReadFrequently: true });
      g.imageSmoothingQuality = 'high';
      g.drawImage(img, 0, 0, w, h);
      img.close();
      const { buffer } = g.getImageData(0, 0, w, h).data, ready = depth ? distances(new Uint32Array(buffer), depth) : new Uint8Array(buffer);
      postMessage({ id, w, h, ready }, [ready.buffer]);
    } catch (e) { postMessage({ id }); }
  });
};

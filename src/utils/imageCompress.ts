const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
]);

const MAX_RAW_FILE_BYTES = 10 * 1024 * 1024; // 10 MB raw upload cap

export interface CompressedPhotoPair {
  fullDataUrl: string; // <= 240,000 chars for photos subcollection
  coverDataUrl: string; // <= 190,000 chars for providerProfiles.coverPhoto
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Imeshindikana kusoma picha hii.'));
    reader.readAsDataURL(file);
  });
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Faili hili si picha sahihi.'));
    img.src = src;
  });
}

function renderCompressedJpeg(
  img: HTMLImageElement,
  maxDimension: number,
  maxChars: number,
  startQuality: number
): string {
  let width = img.naturalWidth || img.width;
  let height = img.naturalHeight || img.height;
  if (!width || !height) {
    throw new Error('Vipimo vya picha havijatambulika.');
  }

  let scale = Math.min(1, maxDimension / Math.max(width, height));
  let quality = startQuality;

  for (let attempt = 0; attempt < 7; attempt += 1) {
    const targetW = Math.max(120, Math.round(width * scale));
    const targetH = Math.max(120, Math.round(height * scale));
    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Kivinjari hakiruhusu kupunguza ukubwa wa picha.');
    }
    ctx.fillStyle = '#111111';
    ctx.fillRect(0, 0, targetW, targetH);
    ctx.drawImage(img, 0, 0, targetW, targetH);

    const out = canvas.toDataURL('image/jpeg', quality);
    if (out.length <= maxChars && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(out)) {
      return out;
    }

    if (quality > 0.45) {
      quality -= 0.1;
    } else {
      scale *= 0.8;
    }
  }

  throw new Error('Picha ni kubwa sana. Tafadhali chagua picha ndogo zaidi.');
}

export async function compressProviderPhoto(file: File): Promise<CompressedPhotoPair> {
  if (!ALLOWED_MIME_TYPES.has(file.type.toLowerCase())) {
    throw new Error('Tafadhali chagua picha ya aina ya JPG, PNG, au WebP pekee.');
  }
  if (file.size > MAX_RAW_FILE_BYTES) {
    throw new Error('Picha imezidi 10MB. Tafadhali chagua picha ndogo zaidi.');
  }

  const rawDataUrl = await readFileAsDataUrl(file);
  const img = await loadImage(rawDataUrl);

  const fullDataUrl = renderCompressedJpeg(img, 900, 225000, 0.78);
  const coverDataUrl = renderCompressedJpeg(img, 520, 175000, 0.68);
  return { fullDataUrl, coverDataUrl };
}

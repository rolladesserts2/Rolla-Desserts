export const MAX_PRODUCT_DOCUMENT_BYTES = 800 * 1024;

export const MAX_IMAGE_DIMENSION = 900;
export const JPEG_QUALITY = 0.78;
/* Extra photos share the product document, so they are stored smaller. */
export const GALLERY_IMAGE_DIMENSION = 640;
export const GALLERY_JPEG_QUALITY = 0.6;

export function estimateDataUrlBytes(dataUrl) {
  const value = String(dataUrl || '');
  const comma = value.indexOf(',');
  const payload = comma === -1 ? value : value.slice(comma + 1);
  return Math.ceil((payload.length * 3) / 4);
}

export function estimateProductDocumentBytes(data) {
  return new TextEncoder().encode(JSON.stringify(data)).length;
}

export function productFitsFirestoreDocument(existing, payload, id) {
  const documentData = {
    ...(existing || {}),
    ...payload,
    id: id || existing?.id || 'generated-document-id',
    createdAt: existing?.createdAt || 'firestore-timestamp',
    updatedAt: 'firestore-timestamp',
  };
  return estimateProductDocumentBytes(documentData) <= MAX_PRODUCT_DOCUMENT_BYTES;
}

export async function createProductImageDataUrl(file, options = {}) {
  const maxDimension = Number(options.maxDimension) > 0 ? Number(options.maxDimension) : MAX_IMAGE_DIMENSION;
  const quality = Number(options.quality) > 0 ? Number(options.quality) : JPEG_QUALITY;
  if (!file || !/^image\/(?!svg\+xml)/i.test(file.type)) {
    throw new Error('unsupported-image');
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = objectUrl;
    await new Promise((resolve, reject) => {
      image.onload = resolve;
      image.onerror = () => reject(new Error('image-decode-failed'));
    });

    const scale = Math.min(1, maxDimension / image.naturalWidth, maxDimension / image.naturalHeight);
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);

    const blob = await new Promise((resolve, reject) => {
      canvas.toBlob(
        (result) => (result ? resolve(result) : reject(new Error('image-encode-failed'))),
        'image/jpeg',
        quality,
      );
    });

    return await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(new Error('image-read-failed'));
      reader.readAsDataURL(blob);
    });
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

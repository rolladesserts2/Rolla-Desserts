export const MAX_PRODUCT_DOCUMENT_BYTES = 800 * 1024;

const MAX_IMAGE_DIMENSION = 800;
const JPEG_QUALITY = 0.8;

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

export async function createProductImageDataUrl(file) {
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

    const scale = Math.min(1, MAX_IMAGE_DIMENSION / image.naturalWidth, MAX_IMAGE_DIMENSION / image.naturalHeight);
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);

    const blob = await new Promise((resolve, reject) => {
      canvas.toBlob(
        (result) => (result ? resolve(result) : reject(new Error('image-encode-failed'))),
        'image/jpeg',
        JPEG_QUALITY,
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

import { estimateProductDocumentBytes, MAX_PRODUCT_DOCUMENT_BYTES } from './product-image.js';

export { normalizeVideoUrl, officialVideoEmbedUrl } from '../../../js/core/video-embed.js';

export function galleryFitsFirestoreDocument(existing, payload, id) {
  const documentData = {
    ...(existing || {}),
    ...payload,
    id: id || existing?.id || 'generated-document-id',
    createdAt: existing?.createdAt || 'firestore-timestamp',
    updatedAt: 'firestore-timestamp',
  };
  return estimateProductDocumentBytes(documentData) <= MAX_PRODUCT_DOCUMENT_BYTES;
}
export function orderedGallery(items) {
  return [...items].sort((a, b) => {
    const orderDifference = Number(a.sortOrder || 0) - Number(b.sortOrder || 0);
    return orderDifference || String(a.id).localeCompare(String(b.id));
  });
}

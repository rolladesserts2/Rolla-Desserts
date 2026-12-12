import assert from 'node:assert/strict';
import test from 'node:test';

import {
  createProductImageDataUrl,
  estimateProductDocumentBytes,
  MAX_PRODUCT_DOCUMENT_BYTES,
  productFitsFirestoreDocument,
} from '../../admin/js/modules/product-image.js';

test('Firestore document byte estimate counts UTF-8 data and remains below the safety ceiling', () => {
  const product = { name: { en: 'Rolla', ar: 'رولا' }, img: `data:image/jpeg;base64,${'a'.repeat(700_000)}` };
  const bytes = estimateProductDocumentBytes(product);

  assert.ok(bytes > 700_000);
  assert.ok(bytes < MAX_PRODUCT_DOCUMENT_BYTES);
  assert.ok(estimateProductDocumentBytes({ img: 'a'.repeat(MAX_PRODUCT_DOCUMENT_BYTES) }) > MAX_PRODUCT_DOCUMENT_BYTES);
});

test('save size guard includes existing fields, aliases, and Firestore timestamp fields', () => {
  const existing = { id: 'existing-id', legacyField: 'x'.repeat(150_000), createdAt: { seconds: 1, nanoseconds: 0 } };
  const payload = {
    img: `data:image/jpeg;base64,${'a'.repeat(700_000)}`,
    imagePath: 'assets/images/rolla/example.jpg',
    imageUrl: 'assets/images/rolla/example.jpg',
  };

  assert.equal(productFitsFirestoreDocument(null, payload, null), true);
  assert.equal(productFitsFirestoreDocument(existing, payload, existing.id), false);
});

test('uploaded images are scaled to 900px and encoded as JPEG at quality 0.78', async () => {
  const original = {
    image: globalThis.Image,
    document: globalThis.document,
    fileReader: globalThis.FileReader,
    createObjectURL: Object.getOwnPropertyDescriptor(URL, 'createObjectURL'),
    revokeObjectURL: Object.getOwnPropertyDescriptor(URL, 'revokeObjectURL'),
  };
  let canvasSize;
  let encoding;
  let revoked = false;

  globalThis.Image = class {
    naturalWidth = 1600;
    naturalHeight = 400;
    set src(value) {
      this._src = value;
      queueMicrotask(() => this.onload());
    }
  };
  globalThis.document = {
    createElement() {
      return {
        set width(value) {
          canvasSize = { ...canvasSize, width: value };
        },
        get width() {
          return canvasSize?.width;
        },
        set height(value) {
          canvasSize = { ...canvasSize, height: value };
        },
        get height() {
          return canvasSize?.height;
        },
        getContext() {
          return { drawImage() {} };
        },
        toBlob(callback, type, quality) {
          encoding = { type, quality };
          callback({ type });
        },
      };
    },
  };
  globalThis.FileReader = class {
    readAsDataURL(blob) {
      this.result = `data:${blob.type};base64,compressed`;
      this.onload();
    }
  };
  Object.defineProperty(URL, 'createObjectURL', { configurable: true, value: () => 'blob:test-image' });
  Object.defineProperty(URL, 'revokeObjectURL', { configurable: true, value: () => { revoked = true; } });

  try {
    const result = await createProductImageDataUrl({ type: 'image/png' });
    assert.equal(result, 'data:image/jpeg;base64,compressed');
    assert.deepEqual(canvasSize, { width: 900, height: 225 });
    assert.deepEqual(encoding, { type: 'image/jpeg', quality: 0.78 });
    assert.equal(revoked, true);
  } finally {
    if (original.image === undefined) delete globalThis.Image;
    else globalThis.Image = original.image;
    if (original.document === undefined) delete globalThis.document;
    else globalThis.document = original.document;
    if (original.fileReader === undefined) delete globalThis.FileReader;
    else globalThis.FileReader = original.fileReader;
    if (original.createObjectURL) Object.defineProperty(URL, 'createObjectURL', original.createObjectURL);
    else delete URL.createObjectURL;
    if (original.revokeObjectURL) Object.defineProperty(URL, 'revokeObjectURL', original.revokeObjectURL);
    else delete URL.revokeObjectURL;
  }
});

test('SVG files are rejected instead of embedded as data URLs', async () => {
  await assert.rejects(createProductImageDataUrl({ type: 'image/svg+xml' }), { message: 'unsupported-image' });
});

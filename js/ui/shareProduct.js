/**
 * ROLLA DESSERTS — share a product as a story picture.
 *
 * Drawn on a canvas from the product's own photo, so it needs no service and no
 * permission beyond the share sheet. Where the share sheet cannot take a file,
 * the same picture is downloaded instead.
 */

import { STORY_SIZE, shareCaption, shareFilename, storyLayout } from '../core/share-card.js';

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.crossOrigin = 'anonymous';
    image.onload = () => resolve(image);
    image.onerror = reject;
    image.src = src;
  });
}

function wrapText(ctx, text, maxWidth) {
  const words = String(text).split(/\s+/);
  const lines = [];
  let current = '';
  for (const word of words) {
    const next = current ? `${current} ${word}` : word;
    if (ctx.measureText(next).width > maxWidth && current) {
      lines.push(current);
      current = word;
    } else {
      current = next;
    }
  }
  if (current) lines.push(current);
  return lines.slice(0, 3);
}

export async function buildStoryCanvas(product, { lang = 'ar', priceText = '', imageSrc = '' } = {}) {
  const canvas = document.createElement('canvas');
  canvas.width = STORY_SIZE.width;
  canvas.height = STORY_SIZE.height;
  const ctx = canvas.getContext('2d');
  const layout = storyLayout();

  const gradient = ctx.createLinearGradient(0, 0, 0, STORY_SIZE.height);
  gradient.addColorStop(0, '#1a1016');
  gradient.addColorStop(0.55, '#120b10');
  gradient.addColorStop(1, '#0b070a');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, STORY_SIZE.width, STORY_SIZE.height);

  if (imageSrc) {
    try {
      const image = await loadImage(imageSrc);
      ctx.save();
      ctx.beginPath();
      if (typeof ctx.roundRect === 'function') {
        ctx.roundRect(layout.photo.x, layout.photo.y, layout.photo.width, layout.photo.height, layout.photo.radius);
      } else {
        ctx.rect(layout.photo.x, layout.photo.y, layout.photo.width, layout.photo.height);
      }
      ctx.clip();
      const scale = Math.max(layout.photo.width / image.width, layout.photo.height / image.height);
      const width = image.width * scale;
      const height = image.height * scale;
      ctx.drawImage(
        image,
        layout.photo.x + (layout.photo.width - width) / 2,
        layout.photo.y + (layout.photo.height - height) / 2,
        width,
        height,
      );
      ctx.restore();
    } catch {
      /* a missing photo still leaves a usable card */
    }
  }

  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 64px system-ui, "Segoe UI", sans-serif';
  const name = product?.name?.[lang] || product?.name?.en || '';
  const lines = wrapText(ctx, name, layout.title.maxWidth);
  lines.forEach((line, index) => {
    ctx.fillText(line, layout.title.x, layout.title.y + index * 76);
  });

  if (priceText) {
    ctx.fillStyle = '#ff3d6e';
    ctx.font = '800 56px system-ui, "Segoe UI", sans-serif';
    ctx.fillText(priceText, layout.price.x, layout.price.y);
  }

  ctx.fillStyle = '#b9b9c3';
  ctx.font = '500 36px system-ui, "Segoe UI", sans-serif';
  ctx.fillText(lang === 'ar' ? 'رولا ديزرتس' : 'Rolla Desserts', layout.footer.x, layout.footer.y);

  return canvas;
}

export async function shareProduct(product, options = {}) {
  const canvas = await buildStoryCanvas(product, options);
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
  if (!blob) return { shared: false, downloaded: false };
  const file = new File([blob], shareFilename(product), { type: 'image/png' });
  const caption = shareCaption(product, options.lang, options.priceText);

  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({ files: [file], text: caption });
      return { shared: true, downloaded: false };
    } catch {
      /* the visitor closed the sheet: fall through to a download */
    }
  }

  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = shareFilename(product);
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  return { shared: false, downloaded: true };
}

/** Adds the share button to the product window, once. */
export function mountShareButton(modal, getDish, { lang = 'ar', getPriceText } = {}) {
  if (!modal || modal.querySelector('[data-share-product]')) return null;
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'btn btn-ghost btn-sm';
  button.setAttribute('data-share-product', '');
  button.textContent = lang === 'ar' ? 'شارك المنتج' : 'Share this product';
  const host = modal.querySelector('.modal__actions') || modal;
  host.appendChild(button);
  button.addEventListener('click', async () => {
    const dish = getDish();
    if (!dish) return;
    button.disabled = true;
    try {
      await shareProduct(dish, {
        lang,
        priceText: getPriceText ? getPriceText(dish) : '',
        imageSrc: dish.img || '',
      });
    } catch (error) {
      console.error('Sharing failed', error);
    } finally {
      button.disabled = false;
    }
  });
  return button;
}

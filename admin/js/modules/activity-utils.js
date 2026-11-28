export const ACTIVITY_TYPES = Object.freeze([
  { value: 'product.created', label: 'productCreated' },
  { value: 'product.edited', label: 'productEdited' },
  { value: 'product.deleted', label: 'productDeleted' },
  { value: 'order.statusChanged', label: 'orderStatusChanged' },
  { value: 'settings.saved', label: 'settingsSaved' },
  { value: 'gallery.created', label: 'galleryCreated' },
  { value: 'gallery.edited', label: 'galleryEdited' },
  { value: 'gallery.visibilityChanged', label: 'galleryVisibilityChanged' },
  { value: 'gallery.reordered', label: 'galleryReordered' },
  { value: 'gallery.deleted', label: 'galleryDeleted' },
  { value: 'review.approved', label: 'reviewApproved' },
  { value: 'review.rejected', label: 'reviewRejected' },
]);

export function filterActivityEntries(entries, type = 'all') {
  return type === 'all' ? [...entries] : entries.filter((entry) => entry.type === type);
}

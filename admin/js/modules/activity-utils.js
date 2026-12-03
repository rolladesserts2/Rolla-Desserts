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
  { value: 'admin.added', label: 'adminAdded' },
  { value: 'admin.updated', label: 'adminUpdated' },
  { value: 'admin.removed', label: 'adminRemoved' },
  { value: 'review.approved', label: 'reviewApproved' },
  { value: 'review.rejected', label: 'reviewRejected' },
  { value: 'offer.created', label: 'offerCreated' },
  { value: 'offer.edited', label: 'offerEdited' },
  { value: 'offer.enabled', label: 'offerEnabled' },
  { value: 'offer.disabled', label: 'offerDisabled' },
  { value: 'offer.deleted', label: 'offerDeleted' },
]);

export function filterActivityEntries(entries, type = 'all') {
  return type === 'all' ? [...entries] : entries.filter((entry) => entry.type === type);
}

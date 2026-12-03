export function normalizeReviewStatus(status) {
  return status === 'hidden' ? 'rejected' : status;
}

export function filterReviews(reviews, status = 'all', search = '') {
  const query = String(search || '').trim().toLowerCase();
  return reviews.filter((review) => {
    const matchesStatus = status === 'all' || normalizeReviewStatus(review.status) === status;
    const searchableText = `${review.name || ''} ${review.text || ''}`.toLowerCase();
    return matchesStatus && (!query || searchableText.includes(query));
  });
}

export function filterReviews(reviews, status = 'all') {
  return status === 'all' ? [...reviews] : reviews.filter((review) => review.status === status);
}

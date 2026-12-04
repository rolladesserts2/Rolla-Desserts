import { t } from '../store/i18n.js';

export function getMenuEmptyState(query, displayedQuery, lang, hasProducts) {
  if (query) {
    return {
      type: 'search',
      message: t('common.menuNoResults', lang).replace('{query}', displayedQuery),
      clearLabel: t('common.clearSearch', lang),
    };
  }

  if (hasProducts) {
    return {
      type: 'filter',
      message: t('common.noResults', lang),
    };
  }

  return {
    type: 'catalog',
    title: t('common.menuEmptyTitle', lang),
    detail: t('common.menuEmptyText', lang),
  };
}

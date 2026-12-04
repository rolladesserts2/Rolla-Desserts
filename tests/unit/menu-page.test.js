import assert from 'node:assert/strict';
import test from 'node:test';
import { getAllProducts, setFirestoreCatalog } from '../../js/data/catalog.js';
import { renderDishCards } from '../../js/ui/render.js';
import { getMenuEmptyState } from '../../js/core/menu-empty-state.js';

function render(products) {
  const container = {
    innerHTML: '',
    querySelectorAll: () => [],
  };
  renderDishCards(products, container);
  return container.innerHTML;
}

test('menu renderer displays bundled products and Firestore products', () => {
  globalThis.window = {
    ROLLA_DATA: {
      categories: [],
      dishes: [{ id: 'bundled', name: { en: 'Bundled dessert' }, desc: { en: 'Fallback' }, price: 10 }],
    },
  };

  assert.match(render(getAllProducts()), /Bundled dessert/);

  setFirestoreCatalog({
    categories: [],
    dishes: [{ id: 'firestore', name: { en: 'Firestore dessert' }, desc: { en: 'Published' }, price: 20 }],
  });
  assert.match(render(getAllProducts()), /Firestore dessert/);
});

test('menu distinguishes an empty catalog from a localized search miss', () => {
  assert.deepEqual(getMenuEmptyState('', '', 'en'), {
    type: 'catalog',
    title: 'No products available right now.',
    detail: "We're preparing something sweet. Please check back soon.",
  }, 'empty catalogs get a dedicated message');
  assert.deepEqual(getMenuEmptyState('', '', 'ar', false), {
    type: 'catalog',
    title: 'لا توجد منتجات متاحة الآن.',
    detail: 'نعمل على إضافة أصناف جديدة إلى القائمة. يرجى العودة قريباً.',
  });
  assert.deepEqual(getMenuEmptyState('', '', 'en', true), {
    type: 'filter',
    message: 'No results found.',
  });
  assert.deepEqual(getMenuEmptyState('lotus', 'Lotus', 'en', true), {
    type: 'search',
    message: 'No results for "Lotus"',
    clearLabel: 'Clear search',
  });
  assert.deepEqual(getMenuEmptyState('لوتس', 'لوتس', 'ar', true), {
    type: 'search',
    message: 'مفيش نتايج لـ «لوتس»',
    clearLabel: 'امسح البحث',
  });
});

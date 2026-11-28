import assert from 'node:assert/strict';
import test from 'node:test';
import { getAllProducts, setFirestoreCatalog } from '../../js/data/catalog.js';
import { renderDishCards } from '../../js/ui/render.js';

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

import assert from 'node:assert/strict';
import test from 'node:test';

globalThis.localStorage = { getItem: () => null, setItem: () => {} };
const { syncCatalogueFromServer } = await import('./productStore.js');

test('server catalogue updates details and adds new products without discarding local records', () => {
  const catalogue = [
    { id: 'existing', name: 'Old name', images: ['/old.jpg'], weightOptions: [{ weight: '100 g', stock: 2 }] },
    { id: 'untouched', name: 'Bundled product' }
  ];

  const changed = syncCatalogueFromServer(catalogue, [
    { id: 'existing', name: 'Updated name', images: ['/new.webp'], weightOptions: [{ weight: '100 g', stock: 8 }] },
    { id: 'new-product', name: 'New product', isActive: true }
  ]);

  assert.equal(changed, true);
  assert.equal(catalogue.length, 3);
  assert.equal(catalogue[0].name, 'Updated name');
  assert.equal(catalogue[0].weightOptions[0].stock, 8);
  assert.equal(catalogue[2].name, 'New product');
});

test('hidden products are marked inactive in the shared storefront catalogue', () => {
  const catalogue = [{ id: 'unavailable', isActive: true }];

  syncCatalogueFromServer(catalogue, [], ['unavailable']);

  assert.equal(catalogue[0].isActive, false);
});

test('catalogue sync preserves existing images when an update has no usable image entries', () => {
  const images = ['/images/products/existing.jpg'];
  const catalogue = [{ id: 'existing', images }];

  for (const incoming of [undefined, [], ['  '], ['javascript:invalid']]) {
    syncCatalogueFromServer(catalogue, [{ id: 'existing', images: incoming }]);
    assert.deepEqual(catalogue[0].images, images);
  }

  const upload = 'data:image/webp;base64,AA==';
  syncCatalogueFromServer(catalogue, [{
    id: 'existing',
    images: [upload, 'public/images/products/New photo.jpg']
  }]);
  assert.deepEqual(catalogue[0].images, [upload, '/images/products/New%20photo.jpg']);
});

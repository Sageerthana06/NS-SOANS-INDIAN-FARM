import assert from 'node:assert/strict';
import test, { beforeEach } from 'node:test';

const storage = new Map();
globalThis.localStorage = {
  getItem: (key) => storage.get(key) ?? null,
  setItem: (key, value) => storage.set(key, value),
  removeItem: (key) => storage.delete(key)
};

const { useCartStore } = await import('./cartStore.js');
const product = {
  id: 'test-product',
  slug: 'test-product',
  name: 'Test Product',
  brand: 'Test Farm',
  price: 10,
  weightOptions: [{ weight: '100 g', price: 10, stock: 5 }]
};

beforeEach(() => {
  useCartStore.getState().clearCart();
});

test('adds a priced weight variant and rejects quantities beyond available stock', () => {
  const { addToCart } = useCartStore.getState();
  assert.equal(addToCart(product, product.weightOptions[0], 4), true);
  assert.equal(useCartStore.getState().cart[0].weight, '100 g');
  assert.equal(useCartStore.getState().cart[0].quantity, 4);
  assert.equal(addToCart(product, product.weightOptions[0], 2), false);
  assert.equal(useCartStore.getState().cart[0].quantity, 4);
  assert.match(useCartStore.getState().cartError, /Only 5 units/);
  assert.equal(useCartStore.getState().cart.length, 1);
});

test('enforces stock on quantity updates and supports removal and clear', () => {
  useCartStore.getState().addToCart(product, product.weightOptions[0], 1);
  const itemId = useCartStore.getState().cart[0].cartItemId;
  useCartStore.getState().updateQuantity(itemId, 6);
  assert.equal(useCartStore.getState().cart[0].quantity, 1);
  useCartStore.getState().updateQuantity(itemId, 3);
  assert.equal(useCartStore.getState().cart[0].quantity, 3);
  useCartStore.getState().updateQuantity(itemId, 0);
  assert.equal(useCartStore.getState().cart.length, 0);
  useCartStore.getState().addToCart(product, product.weightOptions[0], 1);
  useCartStore.getState().clearCart();
  assert.equal(useCartStore.getState().cart.length, 0);
});

test('refuses variants without a confirmed stock quantity', () => {
  const noStock = { ...product, weightOptions: [{ weight: '100 g', price: 10 }] };
  assert.equal(useCartStore.getState().addToCart(noStock, noStock.weightOptions[0]), false);
  assert.equal(useCartStore.getState().cart.length, 0);
});

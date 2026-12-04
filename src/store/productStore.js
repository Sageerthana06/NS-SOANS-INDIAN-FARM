import { create } from 'zustand';
import { products } from '../data/products.js';
import { mergeProductImages } from '../data/productImageMap.js';
import { categories, subcategories } from '../data/categories.js';
import initialPriceDatabase from '../data/priceDatabase.json' with { type: 'json' };
import initialHistoryData from '../data/priceImportHistory.json' with { type: 'json' };
import { normalizeWeightKey } from '../utils/excelPriceParser.js';
import { useCartStore } from './cartStore.js';

export const PRICE_OVERRIDES_STORAGE_KEY = 'ns_soans_price_overrides_v1';
export const PRICE_HISTORY_STORAGE_KEY = 'ns_soans_price_import_history_v1';
const apiBaseUrl = String(
  import.meta.env?.VITE_API_BASE_URL || (import.meta.env?.DEV ? 'http://localhost:4000/api/v1' : '/api/v1')
).replace(/\/+$/, '');

export function syncCatalogueFromServer(catalogue, serverProducts, hiddenProductIds = []) {
  if (!Array.isArray(serverProducts)) return false;
  const localProductsById = new Map(catalogue.map((product) => [product.id, product]));
  for (const serverProduct of serverProducts) {
    const localProduct = localProductsById.get(serverProduct.id);
    const images = mergeProductImages(serverProduct.images, localProduct?.images);
    if (localProduct) {
      Object.assign(localProduct, serverProduct, { images });
    } else {
      const newProduct = { ...serverProduct, images };
      catalogue.push(newProduct);
      localProductsById.set(newProduct.id, newProduct);
    }
  }
  for (const hiddenId of hiddenProductIds) {
    const product = localProductsById.get(hiddenId);
    if (product) product.isActive = false;
  }
  return serverProducts.length > 0 || hiddenProductIds.length > 0;
}

function syncCategoryCatalogue() {
  const grouped = new Map();
  for (const product of products) {
    if (product.isActive === false || product.isDeleted === true || !product.category) continue;
    const key = product.category.toLocaleLowerCase();
    const group = grouped.get(key) || {
      name: product.category,
      slug: product.categorySlug || product.category.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''),
      collection: product.collection,
      count: 0
    };
    group.count += 1;
    grouped.set(key, group);
  }

  for (let index = categories.length - 1; index >= 0; index -= 1) {
    if (!grouped.has(categories[index].name.toLocaleLowerCase())) categories.splice(index, 1);
  }
  for (const group of grouped.values()) {
    const category = categories.find((entry) => entry.name.toLocaleLowerCase() === group.name.toLocaleLowerCase());
    if (category) {
      Object.assign(category, {
        id: group.slug,
        slug: group.slug,
        collection: group.collection,
        itemCount: group.count
      });
    } else {
      categories.push({
        id: group.slug,
        slug: group.slug,
        name: group.name,
        collection: group.collection,
        badge: group.name,
        description: '',
        image: `/images/categories/${group.slug}.webp`,
        itemCount: group.count
      });
    }
  }
  subcategories.splice(0, subcategories.length, ...categories.map((category) => ({
    id: category.slug,
    name: category.name,
    collection: category.collection,
    categorySlug: category.slug,
    count: category.itemCount
  })));
}

/**
 * Apply a { [productId]: { [weightLabel]: price } } map onto the catalogue in place.
 * Matches variants by exact label or normalized weight key (e.g., "250 Gram" <-> "250 Grams").
 * Strictly mutates ONLY price fields — never alters names, images, descriptions, or categories.
 */
export function applyPriceOverridesToCatalogue(catalogue, overridesMap) {
  if (!Array.isArray(catalogue) || !overridesMap || typeof overridesMap !== 'object') return;
  for (const prod of catalogue) {
    const po = overridesMap[prod.id];
    if (!po || typeof po !== 'object' || !Array.isArray(prod.weightOptions)) continue;

    // Build normalized lookup for this product's override weights
    const normalizedPo = new Map();
    for (const [wKey, wVal] of Object.entries(po)) {
      const num = Number(wVal);
      if (wVal !== null && wVal !== undefined && Number.isFinite(num) && num > 0) {
        normalizedPo.set(normalizeWeightKey(wKey), num);
      }
    }

    let minPrice = null;
    for (const opt of prod.weightOptions) {
      if (Object.prototype.hasOwnProperty.call(po, opt.weight)) {
        const raw = po[opt.weight];
        const num = Number(raw);
        opt.price = raw !== null && raw !== undefined && Number.isFinite(num) && num > 0 ? num : null;
      } else {
        const normKey = normalizeWeightKey(opt.weight);
        if (normalizedPo.has(normKey)) {
          opt.price = normalizedPo.get(normKey);
        }
      }
      if (opt.price !== null && opt.price !== undefined && opt.price > 0) {
        if (minPrice === null || opt.price < minPrice) {
          minPrice = opt.price;
        }
      }
    }
    prod.price = minPrice;
  }
}

// Immediately hydrate catalogue from the authoritative bundled priceDatabase.json on startup
// so stale localStorage from earlier builds can never leave priced products stuck as null.
applyPriceOverridesToCatalogue(products, initialPriceDatabase);

/**
 * Compute a strict deterministic fingerprint of all NON-PRICE fields across the entire
 * 123-product catalogue. Used by the transaction manager to guarantee that a bulk price
 * import NEVER alters product names, descriptions, images, categories, IDs, stock, or variants.
 */
export function computeNonPriceCatalogueFingerprint(catalogue) {
  return JSON.stringify(
    catalogue.map((p) => ({
      id: p.id,
      slug: p.slug,
      name: p.name,
      brand: p.brand,
      collection: p.collection,
      collectionName: p.collectionName,
      brandAttribution: p.brandAttribution,
      category: p.category,
      categorySlug: p.categorySlug,
      subcategory: p.subcategory,
      subcategorySlug: p.subcategorySlug,
      badge: p.badge,
      shortDescription: p.shortDescription,
      description: p.description,
      images: p.images,
      origin: p.origin,
      shelfLife: p.shelfLife,
      storage: p.storage,
      variants: (p.weightOptions || []).map((w) => ({
        weight: w.weight,
        stock: w.stock
      }))
    }))
  );
}

/**
 * Snapshot all current prices across the catalogue for transaction rollback
 */
function snapshotCurrentPrices(catalogue) {
  const snap = {};
  for (const p of catalogue) {
    snap[p.id] = {
      basePrice: p.price,
      variants: {}
    };
    for (const opt of p.weightOptions || []) {
      snap[p.id].variants[opt.weight] = opt.price;
    }
  }
  return snap;
}

/**
 * Restore all prices from a transaction snapshot (ROLLBACK)
 */
function restorePricesFromSnapshot(catalogue, snap) {
  for (const p of catalogue) {
    const pSnap = snap[p.id];
    if (!pSnap) continue;
    p.price = pSnap.basePrice;
    for (const opt of p.weightOptions || []) {
      if (Object.prototype.hasOwnProperty.call(pSnap.variants, opt.weight)) {
        opt.price = pSnap.variants[opt.weight];
      }
    }
  }
}

/**
 * Build the compact overrides map { [productId]: { [weightLabel]: price } } for persistence
 */
function buildPriceOverridesMap(catalogue) {
  const map = {};
  for (const p of catalogue) {
    const prodPrices = {};
    let hasAny = false;
    for (const opt of p.weightOptions || []) {
      if (opt.price !== null && opt.price !== undefined) {
        prodPrices[opt.weight] = opt.price;
        hasAny = true;
      }
    }
    if (hasAny) {
      map[p.id] = prodPrices;
    }
  }
  return map;
}

function getInitialImportHistory() {
  if (typeof window === 'undefined' || !window.localStorage) {
    return Array.isArray(initialHistoryData) ? initialHistoryData : [];
  }
  try {
    const raw = window.localStorage.getItem(PRICE_HISTORY_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch (e) {
    console.error('Failed to read price import history from localStorage', e);
  }
  return Array.isArray(initialHistoryData) ? initialHistoryData : [];
}

export const useProductStore = create((set, get) => ({
  priceVersion: 1,
  importHistory: getInitialImportHistory(),

  applyAdminProducts: (updatedProducts) => {
    if (!syncCatalogueFromServer(products, updatedProducts)) return;
    syncCategoryCatalogue();
    useCartStore.getState().syncCartPricesWithCatalogue(products);
    set((state) => ({ priceVersion: state.priceVersion + 1 }));
  },

  markAdminProductDeleted: (productId) => {
    const product = products.find((entry) => entry.id === productId);
    if (product) {
      product.isActive = false;
      product.isDeleted = true;
      syncCategoryCatalogue();
      useCartStore.getState().syncCartPricesWithCatalogue(products);
      set((state) => ({ priceVersion: state.priceVersion + 1 }));
    }
  },

  /**
   * Fetch public server-side price overrides if the Vite API is running
   */
  syncFromServer: async () => {
    if (typeof window === 'undefined') return;
    let stockSynced = false;
    try {
      const stockResponse = await fetch(`${apiBaseUrl}/products?limit=200`);
      if (!stockResponse.ok) {
        throw new Error(`Product stock service returned HTTP ${stockResponse.status}.`);
      }
      const stockPayload = await stockResponse.json();
      stockSynced = syncCatalogueFromServer(
        products,
        stockPayload?.data,
        stockPayload?.hiddenProductIds
      );
      if (stockSynced) syncCategoryCatalogue();
    } catch (error) {
      console.error('Unable to synchronize live product stock; catalogue quantities may be stale.', error);
    }
    useCartStore.getState().syncCartPricesWithCatalogue(products, stockSynced);
    if (stockSynced) set({ priceVersion: get().priceVersion + 1 });
    try {
      const res = await fetch('/api/catalog/prices');
      if (!res.ok) return;
      const data = await res.json();
      if (data && data.overrides && typeof data.overrides === 'object' && Object.keys(data.overrides).length > 0) {
        applyPriceOverridesToCatalogue(products, data.overrides);
        try {
          window.localStorage.setItem(PRICE_OVERRIDES_STORAGE_KEY, JSON.stringify(data.overrides));
        } catch {
          // Ignore storage quota errors
        }
        useCartStore.getState().syncCartPricesWithCatalogue(products, stockSynced);
      }
      if (data && Array.isArray(data.history) && data.history.length > 0) {
        const currentHistory = get().importHistory;
        if (currentHistory.length === 0) {
          window.localStorage.setItem(PRICE_HISTORY_STORAGE_KEY, JSON.stringify(data.history));
          set({ importHistory: data.history, priceVersion: get().priceVersion + 1 });
          return;
        }
      }
      set({ priceVersion: get().priceVersion + 1 });
    } catch (error) {
      console.error('Unable to synchronize saved price overrides; keeping current catalogue prices.', error);
      useCartStore.getState().syncCartPricesWithCatalogue(products, stockSynced);
      set({ priceVersion: get().priceVersion + 1 });
    }
  },

  /**
   * Execute a safe, transactional Price-Only Bulk Import.
   * Updates ONLY matched product weight variant prices.
   * Rolls back automatically if any error or non-price mutation is detected.
   */
  executeBulkPriceImport: async ({ fileName, previewRows, summary }) => {
    // 1. BEGIN TRANSACTION: Snapshot current prices & non-price integrity fingerprint
    const preTransactionSnap = snapshotCurrentPrices(products);
    const preFingerprint = computeNonPriceCatalogueFingerprint(products);

    const appliedChanges = [];
    const seenVariantKeys = new Set();
    let updatedCount = 0;
    let skippedCount = 0;
    let failedCount = 0;

    try {
      for (const row of previewRows) {
        if (row.status === 'INVALID_PRICE') {
          failedCount++;
          continue;
        }
        if (row.status !== 'MATCHED_UPDATE' || !row.willUpdate) {
          skippedCount++;
          continue;
        }

        const newPrice = Number(row.newPrice);
        if (!Number.isFinite(newPrice) || newPrice <= 0) {
          failedCount++;
          continue;
        }

        const targetProduct = products.find((p) => p.id === row.productId);
        if (!targetProduct || !Array.isArray(targetProduct.weightOptions)) {
          skippedCount++;
          continue;
        }

        const targetWeightKey = normalizeWeightKey(row.weight);
        const targetVariant = targetProduct.weightOptions.find(
          (w) => normalizeWeightKey(w.weight) === targetWeightKey
        );

        if (!targetVariant) {
          skippedCount++;
          continue;
        }

        const uniqueKey = `${targetProduct.id}__${targetWeightKey}`;
        if (seenVariantKeys.has(uniqueKey)) {
          // Prevent duplicate updates within the same transaction
          skippedCount++;
          continue;
        }
        seenVariantKeys.add(uniqueKey);

        const oldPrice = targetVariant.price;
        // STRICT RULE: Mutate ONLY the variant's price field
        targetVariant.price = newPrice;

        // Recompute product-level minimum active variant price for display consistency
        let minPrice = null;
        for (const opt of targetProduct.weightOptions) {
          if (opt.price !== null && opt.price !== undefined && opt.price > 0) {
            if (minPrice === null || opt.price < minPrice) {
              minPrice = opt.price;
            }
          }
        }
        targetProduct.price = minPrice;

        updatedCount++;
        appliedChanges.push({
          productId: targetProduct.id,
          productName: targetProduct.name,
          category: targetProduct.category,
          weight: targetVariant.weight,
          oldPrice,
          newPrice,
          priceDiff: oldPrice !== null ? Math.round((newPrice - oldPrice) * 100) / 100 : newPrice,
          currency: 'INR'
        });
      }

      // 2. VERIFY TRANSACTION INTEGRITY: Ensure 0 non-price fields were modified
      const postFingerprint = computeNonPriceCatalogueFingerprint(products);
      if (preFingerprint !== postFingerprint) {
        throw new Error(
          'CRITICAL SAFETY VIOLATION: Non-price product data was altered. Rolling back transaction.'
        );
      }

      // 3. COMMIT TRANSACTION
      const now = new Date();
      const historyEntry = {
        id: `IMP-${now.getTime()}`,
        timestamp: now.toISOString(),
        formattedDate: now.toLocaleString('en-IN', {
          day: '2-digit',
          month: 'short',
          year: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
          hour12: true
        }),
        fileName: fileName || 'Excel Bulk Upload',
        currency: 'INR',
        integrityVerified: true,
        counts: {
          totalRows: previewRows.length,
          successful: updatedCount,
          skipped: skippedCount,
          failed: failedCount,
          duplicates: summary?.duplicates || 0,
          unmatched: summary?.unmatched || 0
        },
        changes: appliedChanges
      };

      const overridesMap = buildPriceOverridesMap(products);
      const updatedHistory = [historyEntry, ...get().importHistory];

      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(PRICE_OVERRIDES_STORAGE_KEY, JSON.stringify(overridesMap));
        window.localStorage.setItem(PRICE_HISTORY_STORAGE_KEY, JSON.stringify(updatedHistory));
      }

      // Synchronize active shopping cart items with the newly updated catalogue prices
      useCartStore.getState().syncCartPricesWithCatalogue(products);

      // Persist to backend API if dev server is running
      try {
        await fetch('/api/admin/price-bulk-import', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            overrides: overridesMap,
            historyEntry
          })
        });
      } catch {
        // Ignore network error in static preview mode
      }

      set((state) => ({
        priceVersion: state.priceVersion + 1,
        importHistory: updatedHistory
      }));

      return {
        success: true,
        historyEntry
      };
    } catch (err) {
      // ROLLBACK TRANSACTION ON ANY ERROR
      restorePricesFromSnapshot(products, preTransactionSnap);
      return {
        success: false,
        error: err.message || 'Database transaction failed and was safely rolled back.'
      };
    }
  },

  /**
   * Revert a specific import history entry's price changes in a transaction
   */
  revertImportHistoryEntry: async (historyId) => {
    const entry = get().importHistory.find((h) => h.id === historyId);
    if (!entry || !Array.isArray(entry.changes)) {
      return { success: false, error: 'Import history entry not found.' };
    }

    const preSnap = snapshotCurrentPrices(products);
    const preFingerprint = computeNonPriceCatalogueFingerprint(products);

    try {
      for (const chg of entry.changes) {
        const prod = products.find((p) => p.id === chg.productId);
        if (!prod || !Array.isArray(prod.weightOptions)) continue;
        const variant = prod.weightOptions.find((w) => w.weight === chg.weight);
        if (variant) {
          variant.price = chg.oldPrice !== undefined ? chg.oldPrice : null;
        }
        let minPrice = null;
        for (const opt of prod.weightOptions) {
          if (opt.price !== null && opt.price !== undefined && opt.price > 0) {
            if (minPrice === null || opt.price < minPrice) minPrice = opt.price;
          }
        }
        prod.price = minPrice;
      }

      const postFingerprint = computeNonPriceCatalogueFingerprint(products);
      if (preFingerprint !== postFingerprint) {
        throw new Error('Integrity check failed during rollback.');
      }

      const overridesMap = buildPriceOverridesMap(products);
      const updatedHistory = get().importHistory.map((h) =>
        h.id === historyId ? { ...h, reverted: true, revertedAt: new Date().toISOString() } : h
      );

      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(PRICE_OVERRIDES_STORAGE_KEY, JSON.stringify(overridesMap));
        window.localStorage.setItem(PRICE_HISTORY_STORAGE_KEY, JSON.stringify(updatedHistory));
      }

      useCartStore.getState().syncCartPricesWithCatalogue(products);

      try {
        await fetch('/api/admin/price-bulk-import', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            overrides: overridesMap,
            replaceHistory: updatedHistory
          })
        });
      } catch {
        // Static build fallback
      }

      set((state) => ({
        priceVersion: state.priceVersion + 1,
        importHistory: updatedHistory
      }));

      return { success: true };
    } catch (err) {
      restorePricesFromSnapshot(products, preSnap);
      return { success: false, error: err.message };
    }
  }
}));

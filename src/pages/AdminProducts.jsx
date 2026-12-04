import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ImagePlus, PackagePlus, Pencil, Search, Trash2, X } from 'lucide-react';
import { products as sourceProducts } from '../data/products';
import { getProductImage, mergeProductImages, PRODUCT_PLACEHOLDER_IMAGE, resolveProductImage } from '../data/productImageMap';
import {
  createAdminProduct,
  deleteAdminProduct,
  listAdminProductCategories,
  listAdminProducts,
  removeAdminProductCategory,
  renameAdminProductCategory,
  updateAdminProduct
} from '../services/adminProducts';
import { useProductStore } from '../store/productStore';
import '../styles/admin.css';

const pageSize = 15;
const slugify = (value) => value
  .normalize('NFKD')
  .replace(/[^\w\s-]/g, '')
  .trim()
  .toLowerCase()
  .replace(/[\s_-]+/g, '-')
  .replace(/^-+|-+$/g, '');
const money = (value) => value === null || value === undefined || value === ''
  ? 'Not priced'
  : `₹${Number(value).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
const collectionLabel = (product) => product.collectionName || (product.collection === 'masala' ? 'Masala Products' : 'Farm Products');

function fromSourceAndServer(serverProducts, deletedIds = []) {
  const deleted = new Set(deletedIds);
  const serverById = new Map((serverProducts || []).map((product) => [product.id, product]));
  const merged = sourceProducts
    .filter((product) => !deleted.has(product.id))
    .map((product) => {
      const serverProduct = serverById.get(product.id);
      return {
        ...product,
        ...serverProduct,
        images: mergeProductImages(serverProduct?.images, product.images)
      };
    });
  const knownIds = new Set(merged.map((product) => product.id));
  for (const product of serverProducts || []) {
    if (!knownIds.has(product.id) && !deleted.has(product.id)) {
      merged.push({ ...product, images: mergeProductImages(product.images) });
    }
  }
  return merged;
}

function emptyDraft() {
  return {
    name: '',
    slug: '',
    collection: 'masala',
    collectionName: 'Masala Products',
    category: '',
    description: '',
    shortDescription: '',
    weightOptions: [{ weight: '', price: '', stock: '' }],
    origin: 'Kundapura, Udupi District, Karnataka',
    shelfLife: 'Refer to product pack',
    storage: 'Store in a cool, dry, airtight container away from direct sunlight.'
  };
}

function draftFromProduct(product) {
  return {
    ...product,
    weightOptions: (product.weightOptions || []).map((option) => ({
      ...option,
      price: option.price ?? '',
      stock: option.stock ?? ''
    }))
  };
}

async function optimizeImage(file) {
  if (!file.type.startsWith('image/')) throw new Error('Choose an image file.');
  if (file.size > 12 * 1024 * 1024) throw new Error('Choose an image smaller than 12 MB.');
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const image = canvas.toDataURL('image/webp', 0.82);
  if (image.length > 5_000_000) throw new Error('The optimized image is too large. Choose a smaller image.');
  return image;
}

function ProductEditor({ product, categories, onClose, onSave }) {
  const [draft, setDraft] = useState(() => product ? draftFromProduct(product) : emptyDraft());
  const originalImages = product?.images || [];
  const [imagePaths, setImagePaths] = useState(() => originalImages.join('\n'));
  const [imageError, setImageError] = useState('');
  const [uploadingImages, setUploadingImages] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const isEditing = Boolean(product);
  const listedImages = imagePaths.split(/\r?\n/).map((image) => image.trim()).filter(Boolean);
  const resolvedImages = listedImages.map(resolveProductImage);
  const imagePreviews = resolvedImages.filter(Boolean);

  const update = (key, value) => setDraft((current) => ({ ...current, [key]: value }));
  const updateWeight = (index, key, value) => setDraft((current) => ({
    ...current,
    weightOptions: current.weightOptions.map((option, optionIndex) =>
      optionIndex === index ? { ...option, [key]: value } : option)
  }));
  const addWeight = () => update('weightOptions', [
    ...draft.weightOptions,
    { weight: '', price: '', stock: '' }
  ]);
  const removeWeight = (index) => update('weightOptions', draft.weightOptions.filter((_, optionIndex) => optionIndex !== index));

  async function addImages(files) {
    setImageError('');
    setUploadingImages(true);
    try {
      const images = await Promise.all(Array.from(files).map(optimizeImage));
      const nextImages = [...listedImages, ...images];
      if (nextImages.length > 8) throw new Error('A product can have up to 8 images.');
      if (nextImages.reduce((total, image) => total + image.length, 0) > 9_000_000) {
        throw new Error('The combined optimized images are too large. Upload fewer or smaller images.');
      }
      setImagePaths(nextImages.join('\n'));
    } catch (uploadError) {
      setImageError(uploadError.message || 'Unable to process the selected image.');
    } finally {
      setUploadingImages(false);
    }
  }

  async function submit(event) {
    event.preventDefault();
    if (uploadingImages || saving) return;
    const imagesChanged = listedImages.length > 0 && (
      listedImages.length !== originalImages.length ||
      listedImages.some((image, index) => image !== originalImages[index])
    );
    if (imagesChanged && resolvedImages.includes(undefined)) {
      setImageError('Check the image paths. Use an existing file such as /images/products/example.jpg.');
      return;
    }
    setSaving(true);
    setError('');
    const category = draft.category.trim();
    const variants = draft.weightOptions
      .filter((option) => option.weight.trim())
      .map((option) => ({
        ...option,
        weight: option.weight.trim(),
        price: option.price === '' ? null : Number(option.price),
        ...(option.stock === '' ? { stock: undefined } : { stock: Number(option.stock) })
      }));
    const prices = variants.map((option) => option.price).filter((value) => value !== null);
    const { images: _existingImages, ...existingProduct } = product || {};
    const payload = {
      ...existingProduct,
      name: draft.name.trim(),
      slug: (draft.slug || slugify(draft.name)).trim(),
      collection: draft.collection,
      collectionName: draft.collectionName || (draft.collection === 'masala' ? 'Masala Products' : 'Farm Products'),
      category,
      categorySlug: slugify(category),
      subcategory: draft.subcategory || category,
      subcategorySlug: draft.subcategorySlug || slugify(draft.subcategory || category),
      description: draft.description.trim(),
      shortDescription: draft.shortDescription.trim() || draft.description.trim().slice(0, 250),
      ...(imagesChanged ? { images: resolvedImages } : {}),
      weightOptions: variants,
      price: prices.length ? Math.min(...prices) : null,
      origin: draft.origin,
      shelfLife: draft.shelfLife,
      storage: draft.storage,
      isActive: draft.isActive ?? true
    };

    try {
      await onSave(payload, isEditing);
      onClose();
    } catch (saveError) {
      setError(saveError.message || 'Unable to save product changes.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="admin-product-overlay" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section className="admin-product-dialog" role="dialog" aria-modal="true" aria-labelledby="product-editor-title">
        <header className="admin-product-dialog-heading">
          <div>
            <span className="admin-eyebrow">{isEditing ? 'PRODUCT DETAILS' : 'NEW CATALOGUE ITEM'}</span>
            <h2 id="product-editor-title">{isEditing ? 'Edit product' : 'Add product'}</h2>
          </div>
          <button type="button" className="admin-product-icon-button" onClick={onClose} aria-label="Close product editor"><X /></button>
        </header>
        <form className="admin-product-form" onSubmit={submit}>
          <div className="admin-product-form-grid">
            <label>Product name<input required maxLength="200" value={draft.name} onChange={(event) => update('name', event.target.value)} /></label>
            <label>URL slug<input value={draft.slug || slugify(draft.name)} onChange={(event) => update('slug', event.target.value)} required pattern="[a-z0-9]+(?:-[a-z0-9]+)*" /></label>
            <label>Collection<select value={draft.collection} onChange={(event) => update('collection', event.target.value)}><option value="masala">Masala Products</option><option value="organic">Farm Products</option></select></label>
            <label>Category<input required list="admin-product-categories" value={draft.category} onChange={(event) => update('category', event.target.value)} /><datalist id="admin-product-categories">{categories.map((category) => <option key={category} value={category} />)}</datalist></label>
            <label>Subcategory<input value={draft.subcategory || ''} onChange={(event) => update('subcategory', event.target.value)} /></label>
            <label>Collection display name<input value={draft.collectionName || ''} onChange={(event) => update('collectionName', event.target.value)} /></label>
          </div>
          <label>Full product description<textarea required rows="5" maxLength="12000" value={draft.description} onChange={(event) => update('description', event.target.value)} /></label>
          <label>Short description<textarea rows="2" maxLength="500" value={draft.shortDescription || ''} onChange={(event) => update('shortDescription', event.target.value)} /></label>
          <div className="admin-product-form-grid">
            <label>Origin<input value={draft.origin || ''} onChange={(event) => update('origin', event.target.value)} /></label>
            <label>Shelf life<input value={draft.shelfLife || ''} onChange={(event) => update('shelfLife', event.target.value)} /></label>
            <label className="admin-product-wide">Storage instructions<input value={draft.storage || ''} onChange={(event) => update('storage', event.target.value)} /></label>
          </div>
          <fieldset className="admin-product-fieldset">
            <legend>Product images</legend>
            <label>Image paths (one per line)<textarea rows="3" placeholder="/images/products/example.jpg" title="The first image appears in the shop. Leave blank to keep saved images." value={imagePaths} disabled={uploadingImages} onChange={(event) => { setImagePaths(event.target.value); setImageError(''); }} /></label>
            <label className="admin-product-upload"><ImagePlus size={18} /> Upload image files<input type="file" accept="image/*" multiple disabled={uploadingImages} onChange={(event) => event.target.files?.length && addImages(event.target.files)} /></label>
            {imageError && <p className="admin-product-error" role="alert">{imageError}</p>}
            {!!imagePreviews.length && <div className="admin-product-image-previews">{imagePreviews.map((image, index) => <img key={`${image.slice(0, 48)}-${index}`} src={image} alt={`Product image ${index + 1}`} />)}</div>}
          </fieldset>
          <fieldset className="admin-product-fieldset">
            <legend>Weight options, prices & stock</legend>
            <div className="admin-product-variant-labels"><span>Pack / weight</span><span>Price (₹)</span><span>Stock quantity</span><span /></div>
            {draft.weightOptions.map((option, index) => (
              <div className="admin-product-variant-row" key={`variant-${index}`}>
                <input aria-label={`Weight option ${index + 1}`} required value={option.weight} placeholder="e.g. 250 Grams" onChange={(event) => updateWeight(index, 'weight', event.target.value)} />
                <input aria-label={`Price for weight option ${index + 1}`} type="number" min="0" step="0.01" value={option.price} placeholder="Unpriced" onChange={(event) => updateWeight(index, 'price', event.target.value)} />
                <input aria-label={`Stock for weight option ${index + 1}`} type="number" min="0" step="1" value={option.stock} placeholder="Not tracked" onChange={(event) => updateWeight(index, 'stock', event.target.value)} />
                <button type="button" className="admin-product-icon-button admin-product-remove-weight" onClick={() => removeWeight(index)} aria-label={`Remove ${option.weight || 'weight option'}`}><X size={17} /></button>
              </div>
            ))}
            <button type="button" className="admin-product-secondary-button" onClick={addWeight}>+ Add weight option</button>
          </fieldset>
          {error && <p className="admin-product-error" role="alert">{error}</p>}
          <footer className="admin-product-dialog-actions">
            <button type="button" className="admin-product-secondary-button" onClick={onClose} disabled={saving}>Cancel</button>
            <button type="submit" className="admin-product-primary-button" disabled={saving || uploadingImages}>{saving ? 'Saving…' : isEditing ? 'Save changes' : 'Create product'}</button>
          </footer>
        </form>
      </section>
    </div>
  );
}

function CategoryManager({ categories, onClose, onRename, onRemove }) {
  const [selected, setSelected] = useState(categories[0] || '');
  const [name, setName] = useState(categories[0] || '');
  const [replacement, setReplacement] = useState(categories.find((category) => category !== categories[0]) || '');
  const [error, setError] = useState('');
  const [working, setWorking] = useState(false);
  const selectCategory = (value) => {
    setSelected(value);
    setName(value);
    setReplacement(categories.find((category) => category !== value) || '');
  };
  async function run(operation) {
    setWorking(true);
    setError('');
    try {
      await operation();
      onClose();
    } catch (requestError) {
      setError(requestError.message || 'Unable to update category.');
    } finally {
      setWorking(false);
    }
  }

  return (
    <div className="admin-product-overlay" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section className="admin-product-dialog admin-category-dialog" role="dialog" aria-modal="true" aria-labelledby="category-manager-title">
        <header className="admin-product-dialog-heading">
          <div><span className="admin-eyebrow">CATALOGUE ORGANIZATION</span><h2 id="category-manager-title">Manage categories</h2></div>
          <button type="button" className="admin-product-icon-button" onClick={onClose} aria-label="Close category manager"><X /></button>
        </header>
        <label>Existing category<select value={selected} onChange={(event) => selectCategory(event.target.value)}>{categories.map((category) => <option key={category}>{category}</option>)}</select></label>
        <label>Rename category<input value={name} onChange={(event) => setName(event.target.value)} /></label>
        <button type="button" className="admin-product-primary-button" disabled={!selected || !name.trim() || working || name.trim() === selected} onClick={() => run(() => onRename(selected, name.trim()))}>Rename category</button>
        <div className="admin-category-divider" />
        <p>Remove a category by moving its products into another category.</p>
        <label>Move products to<select value={replacement} onChange={(event) => setReplacement(event.target.value)}>{categories.filter((category) => category !== selected).map((category) => <option key={category}>{category}</option>)}</select></label>
        <button type="button" className="admin-product-danger-button" disabled={!selected || !replacement || working} onClick={() => window.confirm(`Move every product in “${selected}” to “${replacement}” and remove this category?`) && run(() => onRemove(selected, replacement))}>Remove category</button>
        {error && <p role="alert" className="admin-product-error">{error}</p>}
      </section>
    </div>
  );
}

export default function AdminProducts() {
  const [catalogue, setCatalogue] = useState(() => sourceProducts.map((product) => ({ ...product })));
  const [categories, setCategories] = useState(() => [...new Set(sourceProducts.map((product) => product.category))].sort());
  const [loading, setLoading] = useState(true);
  const [backendError, setBackendError] = useState('');
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [filterCategory, setFilterCategory] = useState('');
  const [filterCollection, setFilterCollection] = useState('');
  const [filterStatus, setFilterStatus] = useState('all');
  const [sortBy, setSortBy] = useState('name');
  const [page, setPage] = useState(1);
  const [editorProduct, setEditorProduct] = useState(null);
  const [editorOpen, setEditorOpen] = useState(false);
  const [deleteCandidate, setDeleteCandidate] = useState(null);
  const [categoryManagerOpen, setCategoryManagerOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const loadCatalogue = useCallback(async () => {
    setLoading(true);
    setBackendError('');
    const [productsResult, categoriesResult] = await Promise.allSettled([
      listAdminProducts(),
      listAdminProductCategories()
    ]);
    if (productsResult.status === 'fulfilled') {
      const { products: serverProducts = [], deletedProductIds = [] } = productsResult.value || {};
      setCatalogue(fromSourceAndServer(serverProducts, deletedProductIds));
    } else {
      setBackendError(`Showing the existing bundled catalogue. Changes require the product backend: ${productsResult.reason?.message || 'backend unavailable'}`);
    }
    if (categoriesResult.status === 'fulfilled' && Array.isArray(categoriesResult.value)) {
      setCategories([...new Set([
        ...sourceProducts.map((product) => product.category),
        ...categoriesResult.value
      ])].sort());
    }
    setLoading(false);
  }, []);

  useEffect(() => { loadCatalogue(); }, [loadCatalogue]);

  const visibleProducts = useMemo(() => {
    const query = search.trim().toLocaleLowerCase();
    const matched = catalogue.filter((product) => {
      const active = product.isActive !== false && product.isDeleted !== true;
      if (filterCategory && product.category !== filterCategory) return false;
      if (filterCollection && product.collection !== filterCollection) return false;
      if (filterStatus === 'active' && !active) return false;
      if (filterStatus === 'inactive' && active) return false;
      if (!query) return true;
      const searchable = [
        product.name, product.category, product.collectionName, product.description, product.shortDescription,
        ...(product.weightOptions || []).map((option) => option.weight)
      ].join(' ').toLocaleLowerCase();
      return searchable.includes(query);
    });
    return matched.sort((left, right) => {
      if (sortBy === 'name-desc') return right.name.localeCompare(left.name);
      if (sortBy === 'price-low') return Number(left.price ?? Infinity) - Number(right.price ?? Infinity);
      if (sortBy === 'price-high') return Number(right.price ?? -Infinity) - Number(left.price ?? -Infinity);
      return left.name.localeCompare(right.name);
    });
  }, [catalogue, filterCategory, filterCollection, filterStatus, search, sortBy]);

  useEffect(() => { setPage(1); }, [filterCategory, filterCollection, filterStatus, search, sortBy]);

  const pageCount = Math.max(1, Math.ceil(visibleProducts.length / pageSize));
  const pageProducts = visibleProducts.slice((page - 1) * pageSize, page * pageSize);
  const activeCount = catalogue.filter((product) => product.isActive !== false && product.isDeleted !== true).length;
  const inactiveCount = catalogue.filter((product) => product.isActive === false && product.isDeleted !== true).length;

  function upsertProduct(product) {
    setCatalogue((current) => {
      const index = current.findIndex((entry) => entry.id === product.id);
      const images = mergeProductImages(product.images, current[index]?.images);
      if (index < 0) return [...current, { ...product, images }];
      return current.map((entry) => entry.id === product.id ? { ...entry, ...product, images } : entry);
    });
    setCategories((current) => [...new Set([...current, product.category])].sort());
  }

  async function saveProduct(payload, isEditing) {
    setSaving(true);
    setError('');
    try {
      const saved = isEditing
        ? await updateAdminProduct(payload.id, Object.fromEntries(Object.entries(payload).filter(([key]) => !['id', 'isPurchasable', 'isDeleted'].includes(key))))
        : await createAdminProduct(payload);
      upsertProduct(saved);
      useProductStore.getState().applyAdminProducts([saved]);
    } finally {
      setSaving(false);
    }
  }

  async function changeStatus(product) {
    setError('');
    try {
      const details = { ...product };
      delete details.id;
      delete details.isPurchasable;
      delete details.isDeleted;
      delete details.images;
      const updated = await updateAdminProduct(product.id, { ...details, isActive: product.isActive === false });
      upsertProduct(updated);
      useProductStore.getState().applyAdminProducts([updated]);
    } catch (requestError) {
      setError(requestError.message || 'Unable to update product status.');
    }
  }

  async function confirmDelete() {
    if (!deleteCandidate) return;
    setSaving(true);
    setError('');
    try {
      const details = { ...deleteCandidate };
      delete details.id;
      delete details.isPurchasable;
      delete details.isDeleted;
      await deleteAdminProduct(deleteCandidate.id, details);
      setCatalogue((current) => current.filter((product) => product.id !== deleteCandidate.id));
      useProductStore.getState().markAdminProductDeleted(deleteCandidate.id);
      setDeleteCandidate(null);
    } catch (requestError) {
      setError(requestError.message || 'Unable to delete product.');
    } finally {
      setSaving(false);
    }
  }

  async function renameCategory(currentName, nextName) {
    await renameAdminProductCategory(currentName, nextName);
    const updatedProducts = catalogue
      .filter((product) => product.category === currentName)
      .map((product) => ({
        ...product,
        category: nextName,
        categorySlug: slugify(nextName),
        ...(product.subcategory === currentName ? { subcategory: nextName, subcategorySlug: slugify(nextName) } : {})
      }));
    setCatalogue((current) => current.map((product) =>
      product.category === currentName ? updatedProducts.find((updated) => updated.id === product.id) || product : product
    ));
    setCategories((current) => [...new Set(current.map((category) => category === currentName ? nextName : category))].sort());
    useProductStore.getState().applyAdminProducts(updatedProducts);
  }

  async function removeCategory(name, replacement) {
    await removeAdminProductCategory(name, replacement);
    const updatedProducts = catalogue
      .filter((product) => product.category === name)
      .map((product) => ({
        ...product,
        category: replacement,
        categorySlug: slugify(replacement),
        ...(product.subcategory === name ? { subcategory: replacement, subcategorySlug: slugify(replacement) } : {})
      }));
    setCatalogue((current) => current.map((product) =>
      product.category === name ? updatedProducts.find((updated) => updated.id === product.id) || product : product
    ));
    setCategories((current) => current.filter((category) => category !== name));
    useProductStore.getState().applyAdminProducts(updatedProducts);
  }

  return (
    <section className="admin-content-wrap admin-products-page">
      <header className="admin-page-heading admin-products-heading">
        <div>
          <span className="admin-eyebrow">CATALOGUE MANAGEMENT</span>
          <h1>Product Catalogue</h1>
          <p>Manage the existing Masala and Farm product catalogue, variants, pricing and stock.</p>
        </div>
        <div className="admin-products-actions">
          <button type="button" className="admin-product-secondary-button" onClick={() => setCategoryManagerOpen(true)}>Manage categories</button>
          <button type="button" className="admin-product-primary-button" onClick={() => { setEditorProduct(null); setEditorOpen(true); }}><PackagePlus size={18} /> Add product</button>
        </div>
      </header>

      {backendError && <p role="alert" className="admin-alert admin-alert-error">{backendError}</p>}
      {error && <p role="alert" className="admin-alert admin-alert-error">{error}</p>}

      <div className="admin-products-summary">
        <div><span>Products</span><strong>{catalogue.length}</strong></div>
        <div><span>Active</span><strong>{activeCount}</strong></div>
        <div><span>Inactive</span><strong>{inactiveCount}</strong></div>
        <div><span>Masala</span><strong>{catalogue.filter((product) => product.collection === 'masala').length}</strong></div>
        <div><span>Farm</span><strong>{catalogue.filter((product) => product.collection === 'organic').length}</strong></div>
      </div>

      <div className="admin-products-toolbar">
        <label className="admin-products-search"><Search size={18} /><input type="search" aria-label="Search products" placeholder="Search products, descriptions or weights…" value={search} onChange={(event) => setSearch(event.target.value)} /></label>
        <label><span className="sr-only">Filter by collection</span><select value={filterCollection} onChange={(event) => setFilterCollection(event.target.value)}><option value="">All collections</option><option value="masala">Masala</option><option value="organic">Farm</option></select></label>
        <label><span className="sr-only">Filter by category</span><select value={filterCategory} onChange={(event) => setFilterCategory(event.target.value)}><option value="">All categories</option>{categories.map((category) => <option key={category}>{category}</option>)}</select></label>
        <label><span className="sr-only">Filter by status</span><select value={filterStatus} onChange={(event) => setFilterStatus(event.target.value)}><option value="all">All statuses</option><option value="active">Active</option><option value="inactive">Inactive</option></select></label>
        <label><span className="sr-only">Sort products</span><select value={sortBy} onChange={(event) => setSortBy(event.target.value)}><option value="name">Name A–Z</option><option value="name-desc">Name Z–A</option><option value="price-low">Price low–high</option><option value="price-high">Price high–low</option></select></label>
      </div>

      <div className="admin-products-results">
        <span>{loading ? 'Loading saved catalogue…' : `Showing ${pageProducts.length ? (page - 1) * pageSize + 1 : 0}–${Math.min(page * pageSize, visibleProducts.length)} of ${visibleProducts.length} products`}</span>
        {pageCount > 1 && <div className="admin-products-pagination"><button type="button" disabled={page === 1} onClick={() => setPage((value) => value - 1)}>Previous</button><span>Page {page} of {pageCount}</span><button type="button" disabled={page === pageCount} onClick={() => setPage((value) => value + 1)}>Next</button></div>}
      </div>

      <div className="admin-products-list">
        {!loading && pageProducts.length === 0 && <p className="admin-products-empty">No products match these filters.</p>}
        {pageProducts.map((product) => {
          const active = product.isActive !== false && product.isDeleted !== true;
          return (
            <article className="admin-product-card" key={product.id}>
              <div className="admin-product-card-top">
                <img
                  src={getProductImage(product)}
                  alt={product.name}
                  className="admin-product-thumbnail"
                  onError={(event) => {
                    if (event.currentTarget.getAttribute('src') !== PRODUCT_PLACEHOLDER_IMAGE) {
                      event.currentTarget.src = PRODUCT_PLACEHOLDER_IMAGE;
                    }
                  }}
                />
                <div className="admin-product-info">
                  <div className="admin-product-name-line">
                    <h2>{product.name}</h2>
                    <span className={`admin-product-status${active ? ' is-active' : ' is-inactive'}`}>{active ? 'Active' : 'Inactive'}</span>
                  </div>
                  <p className="admin-product-category">{product.category} <span>·</span> {collectionLabel(product)}</p>
                  <p className="admin-product-description">{product.description || product.shortDescription || 'No description supplied.'}</p>
                  <div className="admin-product-variants">
                    {(product.weightOptions || []).length === 0 && <span className="admin-product-no-variants">No pack options</span>}
                    {(product.weightOptions || []).map((option) => (
                      <span className="admin-product-variant" key={option.weight}>
                        <strong>{option.weight}</strong><span>{money(option.price)}</span>
                        <small>Stock: {Number.isInteger(option.stock) ? option.stock : 'Not tracked'}</small>
                      </span>
                    ))}
                  </div>
                </div>
                <div className="admin-product-actions">
                  <button type="button" className="admin-product-action" onClick={() => { setEditorProduct(product); setEditorOpen(true); }}><Pencil size={16} /> Edit</button>
                  <button type="button" className="admin-product-action" onClick={() => changeStatus(product)}>{active ? 'Deactivate' : 'Activate'}</button>
                  <button type="button" className="admin-product-action admin-product-delete" onClick={() => setDeleteCandidate(product)}><Trash2 size={16} /> Delete</button>
                </div>
              </div>
            </article>
          );
        })}
      </div>

      {pageCount > 1 && <div className="admin-products-bottom-pagination"><button type="button" disabled={page === 1} onClick={() => setPage((value) => value - 1)}>Previous</button><span>Page {page} of {pageCount}</span><button type="button" disabled={page === pageCount} onClick={() => setPage((value) => value + 1)}>Next</button></div>}

      {editorOpen && <ProductEditor product={editorProduct} categories={categories} onClose={() => setEditorOpen(false)} onSave={saveProduct} />}
      {categoryManagerOpen && <CategoryManager categories={categories} onClose={() => setCategoryManagerOpen(false)} onRename={renameCategory} onRemove={removeCategory} />}
      {deleteCandidate && (
        <div className="admin-product-overlay" role="presentation">
          <section className="admin-product-dialog admin-product-confirm" role="alertdialog" aria-modal="true" aria-labelledby="delete-product-title">
            <span className="admin-eyebrow">CONFIRM PRODUCT REMOVAL</span>
            <h2 id="delete-product-title">Delete {deleteCandidate.name}?</h2>
            <p>This product will be removed from the catalogue and storefront. This action cannot be undone from this page.</p>
            <footer className="admin-product-dialog-actions">
              <button type="button" className="admin-product-secondary-button" onClick={() => setDeleteCandidate(null)} disabled={saving}>Keep product</button>
              <button type="button" className="admin-product-danger-button" onClick={confirmDelete} disabled={saving}>{saving ? 'Deleting…' : 'Delete product'}</button>
            </footer>
          </section>
        </div>
      )}
    </section>
  );
}

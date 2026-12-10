'use strict';

// Configuración de la tienda. Sustituye este número ficticio por el de tu negocio.
const WA = '34600000000';
const CART_KEY = 'tienda-ejemplo-carrito';
const PAGE_SIZE = 8;
const SIZES = ['S', 'M', 'L', 'XL'];
const COLORS = ['#435261', '#b6a897', '#d2d7cd'];
const FORMATS = ['Formato A', 'Formato B', 'Formato C'];
const FORMAT_EXTRAS = [0, 500, 1000]; // Suplementos en céntimos.
const CATEGORIES = Array.from({ length: 4 }, (_, i) => ({
  name: `Categoría ${i + 1}`,
  image: `img/producto-${i + 1}.svg`,
  clothing: i < 2
}));
const PRODUCTS = Array.from({ length: 36 }, (_, i) => ({
  id: i + 1,
  name: `Producto ${i + 1}`,
  description: 'Descripción del producto',
  category: Math.floor(i / 9),
  cents: 990 + 250 * i,
  badge: i % 7 === 0 ? 'Novedad' : i % 5 === 0 ? 'Oferta' : ''
}));

const byId = id => document.getElementById(id);
const categoryOf = p => CATEGORIES[p.category];
const money = new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR' });
const euros = cents => money.format(cents / 100);
const normalize = value => value.trim().toLocaleLowerCase('es').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const icon = name => `<svg class="ico" width="18" height="18" aria-hidden="true"><use href="#i-${name}"></use></svg>`;
const waLink = message => `https://wa.me/${WA}?text=${encodeURIComponent(message)}`;

const selections = new Map(PRODUCTS.map(p => [p.id, { size: 0, color: 0, format: 0 }]));
let category = -1;
let limit = PAGE_SIZE;
let detailQuantity = 1;
let cart = readCart();
let toastTimer;

function price(p, variant) {
  return p.cents + (categoryOf(p).clothing ? 0 : FORMAT_EXTRAS[variant.format]);
}

function variantText(p, variant) {
  return categoryOf(p).clothing
    ? `Talla ${SIZES[variant.size]} · Color ${variant.color + 1}`
    : FORMATS[variant.format];
}

function priceMarkup(p, variant) {
  const cents = price(p, variant);
  return `<strong>${euros(cents)}</strong>${p.badge === 'Oferta' ? ` <del aria-label="Precio anterior">${euros(cents + 500)}</del>` : ''}`;
}

function variantSelect(label, key, values, active, p) {
  const options = values.map((value, i) =>
    `<option value="${i}" ${i === active ? 'selected' : ''}>${value}</option>`).join('');
  return `<label class="variant-select"><span>${label}</span>
    <select data-variant="${key}" aria-label="${label} de ${p.name}">${options}</select></label>`;
}

function variants(p) {
  const variant = selections.get(p.id);
  if (!categoryOf(p).clothing) {
    return variantSelect('Formato', 'format', FORMATS, variant.format, p);
  }
  const swatches = COLORS.map((color, i) => `<button type="button" class="swatch" data-color="${i}"
    style="--swatch:${color}" aria-label="Color ${i + 1} de ${p.name}" title="Color ${i + 1}"
    aria-pressed="${variant.color === i}"></button>`).join('');
  return `${variantSelect('Talla', 'size', SIZES, variant.size, p)}
    <div class="swatches" role="group" aria-label="Color"><span class="variant-label">Color</span>${swatches}</div>`;
}

function card(p) {
  const group = categoryOf(p);
  const badge = p.badge ? `<span class="badge ${p.badge === 'Oferta' ? 'sale' : 'new'}">${p.badge}</span>` : '';
  return `<article class="product-card" data-product="${p.id}">
    <button class="product-photo" type="button" data-details aria-label="Ver ficha de ${p.name}">
      <img src="${group.image}" alt="" loading="lazy" width="800" height="800">${badge}
    </button>
    <div class="product-body">
      <span class="product-category">${group.name}</span>
      <h3><button type="button" class="product-name" data-details>${p.name}</button></h3>
      <p class="product-description">${p.description}</p>
      <div class="variants">${variants(p)}</div>
      <div class="product-bottom"><span class="price">${priceMarkup(p, selections.get(p.id))}</span>
        <button type="button" class="add-button" data-add aria-label="Añadir ${p.name}">${icon('plus')} Añadir</button>
      </div>
    </div>
  </article>`;
}

// En relevancia, cada fila ofrece una muestra de las distintas categorías.
function renderCatalog() {
  const query = normalize(byId('search').value);
  const products = PRODUCTS.filter(p => (category < 0 || p.category === category) &&
    normalize(`${p.name} ${categoryOf(p).name} ${p.description} ${p.badge}`).includes(query));
  const order = byId('sort').value;
  products.sort((a, b) => {
    if (order === 'asc' || order === 'desc') {
      const difference = price(a, selections.get(a.id)) - price(b, selections.get(b.id));
      return difference * (order === 'asc' ? 1 : -1) || a.id - b.id;
    }
    return ((a.id - 1) % 9) - ((b.id - 1) % 9) || a.id - b.id;
  });
  const visible = query ? products : products.slice(0, limit);
  byId('grid').innerHTML = visible.map(card).join('');
  byId('results').textContent = `${products.length} producto${products.length === 1 ? '' : 's'}`;
  byId('empty').hidden = products.length > 0;
  byId('more').hidden = visible.length >= products.length;
  byId('more').textContent = `Ver más productos (${products.length - visible.length})`;
}

function quantityControls(n, label, cartIndex) {
  const inCart = cartIndex !== undefined;
  return `<div class="quantity" ${inCart ? `data-line="${cartIndex}"` : ''}>
    <button type="button" data-step="-1" aria-label="Quitar una unidad de ${label}" ${!inCart && n <= 1 ? 'disabled' : ''}>−</button>
    <output aria-label="Cantidad">${n}</output>
    <button type="button" data-step="1" aria-label="Añadir una unidad de ${label}" ${n >= 999 ? 'disabled' : ''}>+</button>
  </div>`;
}

function openDetail(p) {
  detailQuantity = 1;
  const content = byId('productContent');
  content.dataset.product = p.id;
  content.innerHTML = `<img class="detail-photo" src="${categoryOf(p).image}" alt="Ilustración de ${p.name}">
    <div class="detail-body">
      <span class="product-category">${categoryOf(p).name}</span><h2 id="detailTitle">${p.name}</h2>
      <div class="price">${priceMarkup(p, selections.get(p.id))}</div>
      <p>Aquí iría la descripción completa del producto: materiales, medidas, cuidados…</p>
      <ul class="features"><li>Característica 1</li><li>Característica 2</li><li>Característica 3</li></ul>
      <div class="variants">${variants(p)}</div>
      <div class="detail-actions">${quantityControls(1, p.name)}
        <button type="button" class="primary-button" data-add>${icon('bag')} Añadir al carrito</button></div>
    </div>`;
  byId('productDialog').showModal();
}

function syncVariant(p) {
  const current = selections.get(p.id);
  document.querySelectorAll(`[data-product="${p.id}"]`).forEach(container => {
    container.querySelectorAll('[data-variant]').forEach(select => {
      select.value = String(current[select.dataset.variant]);
    });
    container.querySelectorAll('[data-color]').forEach(button => {
      button.setAttribute('aria-pressed', Number(button.dataset.color) === current.color);
    });
    container.querySelector('.price').innerHTML = priceMarkup(p, current);
  });
}

// El almacenamiento solo conserva identificadores, variantes y cantidades.
// Al cargar, comprobamos sus valores y calculamos los importes desde el catálogo.
function readCart() {
  try {
    const data = JSON.parse(localStorage.getItem(CART_KEY));
    if (!Array.isArray(data)) return [];
    return data.filter(item => {
      if (!item || !Number.isInteger(item.id) || !PRODUCTS[item.id - 1] ||
          !Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > 999) return false;
      return [['size', SIZES], ['color', COLORS], ['format', FORMATS]].every(([key, options]) =>
        Number.isInteger(item[key]) && item[key] >= 0 && item[key] < options.length);
    });
  } catch {
    return [];
  }
}

function saveCart() {
  try { localStorage.setItem(CART_KEY, JSON.stringify(cart)); } catch {
    // Con el almacenamiento bloqueado, el carrito sigue funcionando en esta visita.
  }
  renderCart();
}

function renderCart() {
  let total = 0;
  let count = 0;
  const order = [];
  const lines = cart.map((line, index) => {
    const p = PRODUCTS[line.id - 1];
    const variant = variantText(p, line);
    const subtotal = price(p, line) * line.quantity;
    total += subtotal;
    count += line.quantity;
    order.push(`• ${line.quantity} × ${p.name} (${variant}) — ${euros(subtotal)}`);
    return `<li class="cart-line"><img src="${categoryOf(p).image}" alt="" width="80" height="80">
      <div class="line-body"><strong>${p.name}</strong><p>${variant}</p>
      ${quantityControls(line.quantity, p.name, index)}</div><strong class="line-total">${euros(subtotal)}</strong></li>`;
  });
  byId('cartItems').innerHTML = lines.join('') || '<li class="cart-empty">Tu carrito está vacío.</li>';
  byId('cartCount').textContent = count;
  byId('cartButton').setAttribute('aria-label', `Abrir carrito, ${count} producto${count === 1 ? '' : 's'}`);
  byId('cartTotal').textContent = euros(total);
  const link = byId('checkout');
  link.setAttribute('aria-disabled', String(!count));
  if (count) link.href = waLink(`¡Hola! Me gustaría pedir:\n${order.join('\n')}\n\nTotal: ${euros(total)}`);
  else link.removeAttribute('href');
}

function addProduct(p, quantity) {
  const variant = selections.get(p.id);
  const line = cart.find(item => item.id === p.id && variantText(p, item) === variantText(p, variant));
  if (line) line.quantity = Math.min(999, line.quantity + quantity);
  else cart.push({ id: p.id, ...variant, quantity });
  saveCart();
  const button = byId('cartButton');
  button.classList.remove('bump');
  void button.offsetWidth;
  button.classList.add('bump');
  const toast = byId('toast');
  toast.textContent = `${p.name} añadido al carrito`;
  toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('show'), 2200);
}

byId('categories').innerHTML = ['Todas', ...CATEGORIES.map(c => c.name)].map((name, i) =>
  `<button type="button" class="chip" data-category="${i - 1}" aria-pressed="${i === 0}">${name}</button>`).join('');
byId('categories').addEventListener('click', event => {
  const chip = event.target.closest('[data-category]');
  if (!chip) return;
  category = Number(chip.dataset.category);
  byId('categories').querySelectorAll('.chip').forEach(b => b.setAttribute('aria-pressed', b === chip));
  limit = PAGE_SIZE;
  renderCatalog();
});
for (const [id, type] of [['search', 'input'], ['sort', 'change']]) {
  byId(id).addEventListener(type, () => { limit = PAGE_SIZE; renderCatalog(); });
}
byId('more').addEventListener('click', () => {
  const previous = byId('grid').children.length;
  limit += PAGE_SIZE;
  renderCatalog();
  byId('grid').children[previous]?.querySelector('[data-details]').focus({ preventScroll: true });
});

document.addEventListener('change', event => {
  const select = event.target.closest('[data-variant]');
  if (!select) return;
  const p = PRODUCTS[Number(select.closest('[data-product]').dataset.product) - 1];
  selections.get(p.id)[select.dataset.variant] = Number(select.value);
  syncVariant(p);
  if (select.dataset.variant === 'format' && byId('sort').value !== 'relevancia') {
    const fromCard = byId('grid').contains(select);
    renderCatalog();
    if (fromCard) {
      const updated = byId('grid').querySelector(`[data-product="${p.id}"] select`);
      (updated || byId('sort')).focus({ preventScroll: true });
    }
  }
});

document.addEventListener('click', event => {
  const button = event.target.closest('button');
  if (!button) return;
  if (button.hasAttribute('data-close')) {
    button.closest('dialog').close();
    return;
  }
  if (button.hasAttribute('data-step')) {
    const controls = button.closest('.quantity');
    const step = Number(button.dataset.step);
    if (controls.hasAttribute('data-line')) {
      const index = Number(controls.dataset.line);
      const item = cart[index];
      item.quantity += step;
      if (item.quantity <= 0) cart.splice(index, 1);
      saveCart();
      const next = byId('cartItems').querySelector(`[data-line="${Math.min(index, cart.length - 1)}"] [data-step="${step}"]:enabled`);
      (next || byId('cartDialog').querySelector('[data-close]')).focus();
    } else {
      detailQuantity = Math.min(999, Math.max(1, detailQuantity + step));
      controls.querySelector('output').textContent = detailQuantity;
      controls.querySelector('[data-step="-1"]').disabled = detailQuantity === 1;
      controls.querySelector('[data-step="1"]').disabled = detailQuantity === 999;
    }
    return;
  }
  const container = button.closest('[data-product]');
  if (!container) return;
  const p = PRODUCTS[Number(container.dataset.product) - 1];
  if (button.hasAttribute('data-details')) openDetail(p);
  if (button.hasAttribute('data-color')) {
    selections.get(p.id).color = Number(button.dataset.color);
    syncVariant(p);
  }
  if (button.hasAttribute('data-add')) {
    const fromDetail = container === byId('productContent');
    if (fromDetail) byId('productDialog').close();
    addProduct(p, fromDetail ? detailQuantity : 1);
  }
});

byId('cartButton').addEventListener('click', () => { toggleMenu(false); byId('cartDialog').showModal(); });
for (const dialog of [byId('cartDialog'), byId('productDialog')]) {
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return;
    const rect = dialog.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right ||
        event.clientY < rect.top || event.clientY > rect.bottom) dialog.close();
  });
}
byId('waContact').href = waLink('¡Hola! Quería hacer una consulta sobre la tienda.');
window.addEventListener('storage', event => {
  if (event.key === CART_KEY || event.key === null) { cart = readCart(); renderCart(); }
});

function toggleMenu(open) {
  byId('menuButton').setAttribute('aria-expanded', open);
  byId('menuButton').setAttribute('aria-label', open ? 'Cerrar menú' : 'Abrir menú');
  byId('nav').classList.toggle('open', open);
}
byId('menuButton').addEventListener('click', () => toggleMenu(byId('menuButton').getAttribute('aria-expanded') !== 'true'));
document.addEventListener('click', event => {
  if (!byId('menuButton').contains(event.target) && byId('nav').classList.contains('open')) toggleMenu(false);
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && byId('nav').classList.contains('open')) {
    toggleMenu(false);
    byId('menuButton').focus();
  }
});

// El script del head resuelve la preferencia de movimiento antes del primer pintado.
function startIntro() {
  const intro = byId('intro');
  if (!intro) return;
  const root = document.documentElement;
  if (root.classList.contains('no-intro')) { intro.remove(); return; }
  const timer = setTimeout(finish, 2300);
  function finish(event) {
    if (event?.type === 'keydown') event.preventDefault();
    clearTimeout(timer);
    intro.removeEventListener('click', finish);
    document.removeEventListener('keydown', finish, true);
    intro.classList.add('up');
    setTimeout(() => { intro.remove(); root.classList.remove('intro-on'); }, 500);
  }
  intro.addEventListener('click', finish);
  document.addEventListener('keydown', finish, true);
}

function revealSections() {
  const nodes = document.querySelectorAll('.reveal');
  if (!('IntersectionObserver' in window) || matchMedia('(prefers-reduced-motion: reduce)').matches) {
    nodes.forEach(node => node.classList.add('in'));
    return;
  }
  const observer = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('in');
        observer.unobserve(entry.target);
      }
    });
  });
  nodes.forEach(node => observer.observe(node));
}

renderCatalog();
renderCart();
startIntro();
revealSections();

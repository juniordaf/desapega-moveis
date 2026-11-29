const WHATSAPP_NUMBER = "5585991233333";
const STORE_LOCATION = "Barro Duro, Maceió/AL";
const CART_KEY = "desapega-moveis-cart";

const grid = document.getElementById("product-grid");
const emptyCatalog = document.getElementById("empty-catalog");
const cartDrawer = document.getElementById("cart-drawer");
const overlay = document.getElementById("overlay");
const cartItemsEl = document.getElementById("cart-items");
const cartEmpty = document.getElementById("cart-empty");
const cartSummary = document.getElementById("cart-summary");
const toast = document.getElementById("toast");

function readCart() {
  try {
    const value = JSON.parse(localStorage.getItem(CART_KEY) || "[]");
    return Array.isArray(value) ? value.filter(item => item && item.id != null && Number(item.quantidade) > 0) : [];
  } catch { return []; }
}
let cart = readCart();
let activeCategory = "Todos";
let searchTerm = "";
let lightboxProduct = null;
let lightboxIndex = 0;

const money = value => Number(value || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const safe = value => String(value ?? "").replace(/[&<>"']/g, c => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[c]));
const photosOf = product => Array.isArray(product.imagens) && product.imagens.length ? product.imagens : (product.imagem ? [{ src: product.imagem, legenda: "Foto do produto" }] : []);
const isAvailable = product => Boolean(product) && product.disponivel !== false;

function saveCart() {
  localStorage.setItem(CART_KEY, JSON.stringify(cart));
  renderCart();
}
function showToast(message) {
  toast.textContent = message;
  toast.classList.add("show");
  setTimeout(() => toast.classList.remove("show"), 2300);
}

function renderCategories() {
  const categories = ["Todos", ...new Set(produtos.map(product => product.categoria).filter(Boolean))];
  document.getElementById("categories").innerHTML = categories.map(category =>
    `<button class="category-chip ${activeCategory === category ? "active" : ""}" data-category="${safe(category)}" type="button">${safe(category)}</button>`
  ).join("");
  document.querySelectorAll(".category-chip").forEach(button => button.addEventListener("click", () => {
    activeCategory = button.dataset.category;
    renderCategories();
    renderProducts();
  }));
}

function renderProducts() {
  const filtered = produtos.filter(product =>
    (activeCategory === "Todos" || product.categoria === activeCategory) &&
    (`${product.nome || ""} ${product.descricao || ""} ${product.categoria || ""}`).toLowerCase().includes(searchTerm)
  );
  emptyCatalog.hidden = filtered.length > 0;
  grid.innerHTML = filtered.map(product => {
    const photos = photosOf(product);
    const firstPhoto = photos[0];
    const sold = !isAvailable(product);
    return `
      <article class="product-card ${sold ? "product-sold" : ""}" data-product-id="${safe(product.id)}">
        <div class="gallery">
          ${firstPhoto ? `<img class="product-photo" src="${safe(firstPhoto.src)}" alt="${safe(product.nome)}" loading="lazy">` : `<div class="photo-placeholder">⌂</div>`}
          ${sold ? `<span class="sold-ribbon">VENDIDO</span>` : ""}
          <div class="gallery-caption">${safe(firstPhoto?.legenda || "Foto do produto")}</div>
          ${photos.length > 1 ? `<div class="gallery-thumbs">${photos.map((photo, index) =>
            `<button class="gallery-thumb ${index === 0 ? "active" : ""}" type="button" data-gallery="${safe(product.id)}" data-index="${index}" aria-label="Ver foto ${index + 1}"><img src="${safe(photo.src)}" alt=""></button>`
          ).join("")}</div>` : ""}
        </div>
        <div class="product-info">
          <span class="product-category">${safe(product.categoria || "Móvel")}</span>
          <h3>${safe(product.nome)}</h3>
          <p class="product-description">${safe(product.descricao || "Consulte mais informações pelo WhatsApp.")}</p>
          ${product.dimensoes ? `<div class="product-dimensions"><span>DIMENSÕES DO MÓVEL</span><strong>${safe(product.dimensoes)}</strong></div>` : ""}
          <div class="product-bottom">
            <strong class="price">${money(product.preco)}</strong>
            ${sold ? `<button class="sold-button" type="button" disabled>VENDIDO</button>` : `<button class="add-button" type="button" data-add="${safe(product.id)}">Adicionar +</button>`}
          </div>
        </div>
      </article>`;
  }).join("");

  grid.querySelectorAll("[data-add]").forEach(button => button.addEventListener("click", () => addToCart(button.dataset.add)));
  grid.querySelectorAll("[data-gallery]").forEach(button => button.addEventListener("click", () => {
    const product = produtos.find(item => String(item.id) === button.dataset.gallery);
    const photo = product && photosOf(product)[Number(button.dataset.index)];
    if (!product || !photo) return;
    const card = button.closest(".product-card");
    const image = card.querySelector(".product-photo");
    if (image) { image.src = photo.src; image.alt = photo.legenda || product.nome; }
    card.querySelector(".gallery-caption").textContent = photo.legenda || "Foto do produto";
    card.querySelectorAll(".gallery-thumb").forEach(item => item.classList.toggle("active", item === button));
  }));
  grid.querySelectorAll(".product-photo").forEach(image => image.addEventListener("click", () => {
    const product = produtos.find(item => String(item.id) === image.closest(".product-card")?.dataset.productId);
    if (!product) return;
    const active = image.closest(".product-card").querySelector(".gallery-thumb.active");
    lightboxProduct = product;
    lightboxIndex = active ? Number(active.dataset.index) : 0;
    showLightbox();
  }));
}

function addToCart(id) {
  const product = produtos.find(item => String(item.id) === String(id));
  if (!product || !isAvailable(product)) { showToast("Este móvel já foi vendido."); return; }
  const existing = cart.find(item => String(item.id) === String(id));
  if (existing) existing.quantidade += 1;
  else cart.push({ id: product.id, quantidade: 1 });
  saveCart();
  showToast("Móvel adicionado ao carrinho.");
}

function renderCart() {
  const valid = cart.map(item => ({ ...item, produto: produtos.find(product => String(product.id) === String(item.id)) }))
    .filter(item => item.produto && isAvailable(item.produto));
  cart = valid.map(item => ({ id: item.id, quantidade: item.quantidade }));
  localStorage.setItem(CART_KEY, JSON.stringify(cart));
  document.getElementById("cart-count").textContent = cart.reduce((sum, item) => sum + item.quantidade, 0);
  cartEmpty.hidden = valid.length > 0;
  cartSummary.hidden = valid.length === 0;
  cartItemsEl.innerHTML = valid.map(({ produto, quantidade }) => `
    <div class="cart-row">
      ${produto.imagem ? `<img class="cart-thumb" src="${safe(produto.imagem)}" alt="">` : `<div class="cart-thumb"></div>`}
      <div><h4>${safe(produto.nome)}</h4><small>${quantidade} × ${money(produto.preco)} = <strong>${money(produto.preco * quantidade)}</strong></small></div>
      <button class="remove-item" type="button" data-remove="${safe(produto.id)}">Remover</button>
    </div>`
  ).join("");
  cartItemsEl.querySelectorAll("[data-remove]").forEach(button => button.addEventListener("click", () => {
    cart = cart.filter(item => String(item.id) !== button.dataset.remove);
    saveCart();
  }));
  document.getElementById("cart-total").textContent = money(valid.reduce((sum, item) => sum + item.produto.preco * item.quantidade, 0));
}

function openCart() {
  renderCart();
  cartDrawer.classList.add("open");
  cartDrawer.setAttribute("aria-hidden", "false");
  overlay.hidden = false;
  document.body.style.overflow = "hidden";
}
function closeCart() {
  cartDrawer.classList.remove("open");
  cartDrawer.setAttribute("aria-hidden", "true");
  overlay.hidden = true;
  document.body.style.overflow = "";
}
function sendWhatsApp() {
  renderCart();
  const lines = cart.map(item => {
    const product = produtos.find(p => String(p.id) === String(item.id));
    return product && isAvailable(product) ? `• ${product.nome} — ${item.quantidade} x ${money(product.preco)} = ${money(product.preco * item.quantidade)}` : null;
  }).filter(Boolean);
  if (!lines.length) return;
  const total = cart.reduce((sum, item) => {
    const product = produtos.find(p => String(p.id) === String(item.id));
    return sum + (product && isAvailable(product) ? product.preco * item.quantidade : 0);
  }, 0);
  const message = `Olá! Tenho interesse nestes móveis da Desapega Móveis:\n\n${lines.join("\n")}\n\n*Total da seleção: ${money(total)}*\n\nLocalização dos móveis: ${STORE_LOCATION}\n\nGostaria de confirmar a disponibilidade e combinar a negociação.`;
  window.open(`https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`, "_blank", "noopener");
}

document.getElementById("open-cart").addEventListener("click", openCart);
document.getElementById("close-cart").addEventListener("click", closeCart);
overlay.addEventListener("click", closeCart);
document.getElementById("send-whatsapp").addEventListener("click", sendWhatsApp);
document.getElementById("search").addEventListener("input", event => {
  searchTerm = event.target.value.trim().toLowerCase();
  renderProducts();
});
document.getElementById("footer-whatsapp").href = `https://wa.me/${WHATSAPP_NUMBER}`;
document.getElementById("year").textContent = new Date().getFullYear();

const lightbox = document.getElementById("lightbox");
const lightboxImage = document.getElementById("lightbox-image");
const lightboxCaption = document.getElementById("lightbox-caption");
function showLightbox() {
  if (!lightboxProduct) return;
  const photos = photosOf(lightboxProduct);
  const photo = photos[lightboxIndex];
  if (!photo) return;
  lightboxImage.src = photo.src;
  lightboxImage.alt = photo.legenda || lightboxProduct.nome;
  lightboxCaption.textContent = `${lightboxProduct.nome} — ${photo.legenda || "Foto do produto"} (${lightboxIndex + 1}/${photos.length})`;
  lightbox.hidden = false;
  document.body.style.overflow = "hidden";
}
function closeLightbox() { lightbox.hidden = true; document.body.style.overflow = ""; }
function moveLightbox(step) {
  if (!lightboxProduct) return;
  const count = photosOf(lightboxProduct).length;
  if (!count) return;
  lightboxIndex = (lightboxIndex + step + count) % count;
  showLightbox();
}
document.getElementById("lightbox-close").addEventListener("click", closeLightbox);
document.getElementById("lightbox-prev").addEventListener("click", () => moveLightbox(-1));
document.getElementById("lightbox-next").addEventListener("click", () => moveLightbox(1));
lightbox.addEventListener("click", event => { if (event.target === lightbox) closeLightbox(); });
document.addEventListener("keydown", event => {
  if (event.key === "Escape" && !lightbox.hidden) closeLightbox();
  if (!lightbox.hidden && event.key === "ArrowRight") moveLightbox(1);
  if (!lightbox.hidden && event.key === "ArrowLeft") moveLightbox(-1);
});

renderCategories();
renderProducts();
renderCart();

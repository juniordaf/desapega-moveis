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
let cart = JSON.parse(localStorage.getItem(CART_KEY) || "[]");
let activeCategory = "Todos";
let searchTerm = "";
let lightboxProduct = null;
let lightboxIndex = 0;

const money = value => Number(value).toLocaleString("pt-BR", {style:"currency",currency:"BRL"});
const safe = value => String(value ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function saveCart(){localStorage.setItem(CART_KEY,JSON.stringify(cart));renderCart();}
function showToast(message){toast.textContent=message;toast.classList.add("show");setTimeout(()=>toast.classList.remove("show"),2100);}

function renderCategories(){
  const categories = ["Todos", ...new Set(produtos.filter(p=>p.disponivel!==false).map(p=>p.categoria).filter(Boolean))];
  document.getElementById("categories").innerHTML = categories.map(c=>`<button class="category-chip ${activeCategory===c?"active":""}" data-category="${safe(c)}">${safe(c)}</button>`).join("");
  document.querySelectorAll(".category-chip").forEach(btn=>btn.addEventListener("click",()=>{activeCategory=btn.dataset.category;renderCategories();renderProducts();}));
}
function renderProducts(){
  const available = produtos.filter(p=>p.disponivel!==false);
  const filtered = available.filter(p=>(activeCategory==="Todos"||p.categoria===activeCategory)&&(`${p.nome} ${p.descricao||""} ${p.categoria||""}`).toLowerCase().includes(searchTerm));
  emptyCatalog.hidden = filtered.length>0;
  grid.innerHTML = filtered.map(p=>`
    <article class="product-card">
      <div class="gallery">
        <img class="product-photo" src="${safe((p.imagens&&p.imagens[0]?.src)||p.imagem||"")}" alt="${safe(p.nome)}" loading="lazy">
        <div class="gallery-caption">${safe((p.imagens&&p.imagens[0]?.legenda)||"Foto do produto")}</div>
        ${p.imagens&&p.imagens.length>1?`<div class="gallery-thumbs">${p.imagens.map((img,index)=>`<button class="gallery-thumb ${index===0?"active":""}" type="button" data-gallery="${safe(p.id)}" data-index="${index}" aria-label="Ver foto ${index+1}"><img src="${safe(img.src)}" alt=""></button>`).join("")}</div>`:""}
      </div>
      <div class="product-info">
        <span class="product-category">${safe(p.categoria||"Móvel")}</span>
        <h3>${safe(p.nome)}</h3>
        <p class="product-description">${safe(p.descricao||"Consulte mais informações pelo WhatsApp.")}</p>
        ${p.dimensoes?`<div class="product-dimensions"><span>DIMENSÕES DO MÓVEL</span><strong>${safe(p.dimensoes)}</strong></div>`:""}
        <div class="product-bottom"><strong class="price">${money(p.preco)}</strong><button class="add-button" data-add="${safe(p.id)}">Adicionar +</button></div>
      </div>
    </article>`).join("");
  grid.querySelectorAll("[data-add]").forEach(btn=>btn.addEventListener("click",()=>addToCart(btn.dataset.add)));
  grid.querySelectorAll("[data-gallery]").forEach(btn=>btn.addEventListener("click",()=>{
    const product=produtos.find(p=>String(p.id)===btn.dataset.gallery);
    const photo=product?.imagens?.[Number(btn.dataset.index)];
    if(!photo)return;
    const card=btn.closest(".product-card");
    card.querySelector(".product-photo").src=photo.src;
    card.querySelector(".product-photo").alt=photo.legenda||product.nome;
    card.querySelector(".gallery-caption").textContent=photo.legenda||"Foto do produto";
    card.querySelectorAll(".gallery-thumb").forEach(t=>t.classList.toggle("active",t===btn));
  }));
  grid.querySelectorAll(".product-photo").forEach(img=>img.addEventListener("click",()=>{
    const card=img.closest(".product-card");
    const id=card.querySelector("[data-add]")?.dataset.add;
    const product=produtos.find(p=>String(p.id)===String(id));
    if(!product)return;
    const active=card.querySelector(".gallery-thumb.active");
    lightboxProduct=product;
    lightboxIndex=active?Number(active.dataset.index):0;
    showLightbox();
  }));
}
function addToCart(id){
  const product=produtos.find(p=>String(p.id)===String(id));
  if(!product)return;
  const existing=cart.find(i=>String(i.id)===String(id));
  if(existing) existing.quantidade+=1; else cart.push({id:product.id,quantidade:1});
  saveCart();showToast("Móvel adicionado ao carrinho.");
}
function renderCart(){
  const count=cart.reduce((sum,i)=>sum+i.quantidade,0);
  document.getElementById("cart-count").textContent=count;
  const valid=cart.map(i=>({...i,produto:produtos.find(p=>String(p.id)===String(i.id))})).filter(i=>i.produto&&i.produto.disponivel!==false);
  cart=valid.map(i=>({id:i.id,quantidade:i.quantidade}));
  localStorage.setItem(CART_KEY,JSON.stringify(cart));
  cartEmpty.hidden=valid.length>0;
  cartSummary.hidden=valid.length===0;
  cartItemsEl.innerHTML=valid.map(({produto:p,quantidade:q})=>`
    <div class="cart-row">
      ${p.imagem?`<img class="cart-thumb" src="${safe(p.imagem)}" alt="">`:`<div class="cart-thumb"></div>`}
      <div><h4>${safe(p.nome)}</h4><small>${q} × ${money(p.preco)} = <strong>${money(p.preco*q)}</strong></small></div>
      <button class="remove-item" data-remove="${safe(p.id)}">Remover</button>
    </div>`).join("");
  cartItemsEl.querySelectorAll("[data-remove]").forEach(btn=>btn.addEventListener("click",()=>{cart=cart.filter(i=>String(i.id)!==btn.dataset.remove);saveCart();}));
  const total=valid.reduce((sum,i)=>sum+i.produto.preco*i.quantidade,0);
  document.getElementById("cart-total").textContent=money(total);
}
function openCart(){cartDrawer.classList.add("open");cartDrawer.setAttribute("aria-hidden","false");overlay.hidden=false;document.body.style.overflow="hidden";}
function closeCart(){cartDrawer.classList.remove("open");cartDrawer.setAttribute("aria-hidden","true");overlay.hidden=true;document.body.style.overflow="";}
function sendWhatsApp(){
  const lines=cart.map(i=>{const p=produtos.find(x=>String(x.id)===String(i.id));return p?`• ${p.nome} — ${i.quantidade} x ${money(p.preco)} = ${money(p.preco*i.quantidade)}`:null;}).filter(Boolean);
  if(!lines.length)return;
  const total=cart.reduce((sum,i)=>{const p=produtos.find(x=>String(x.id)===String(i.id));return sum+(p?p.preco*i.quantidade:0);},0);
  const message=`Olá! Tenho interesse nestes móveis da Desapega Móveis:\n\n${lines.join("\n")}\n\n*Total da seleção: ${money(total)}*\n\nLocalização dos móveis: ${STORE_LOCATION}\n\nGostaria de confirmar a disponibilidade e combinar a negociação.`;
  window.open(`https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`,"_blank","noopener");
}
document.getElementById("open-cart").addEventListener("click",openCart);
document.getElementById("close-cart").addEventListener("click",closeCart);
overlay.addEventListener("click",closeCart);
document.getElementById("send-whatsapp").addEventListener("click",sendWhatsApp);
document.getElementById("search").addEventListener("input",e=>{searchTerm=e.target.value.trim().toLowerCase();renderProducts();});
document.getElementById("footer-whatsapp").href=`https://wa.me/${WHATSAPP_NUMBER}`;
document.getElementById("year").textContent=new Date().getFullYear();

const lightbox=document.getElementById("lightbox");
const lightboxImage=document.getElementById("lightbox-image");
const lightboxCaption=document.getElementById("lightbox-caption");
function showLightbox(){
  if(!lightboxProduct)return;
  const photos=lightboxProduct.imagens||[{src:lightboxProduct.imagem,legenda:lightboxProduct.nome}];
  const photo=photos[lightboxIndex];
  if(!photo)return;
  lightboxImage.src=photo.src;
  lightboxImage.alt=photo.legenda||lightboxProduct.nome;
  lightboxCaption.textContent=`${lightboxProduct.nome} — ${photo.legenda||"Foto do produto"} (${lightboxIndex+1}/${photos.length})`;
  lightbox.hidden=false;
  document.body.style.overflow="hidden";
}
function closeLightbox(){lightbox.hidden=true;document.body.style.overflow="";}
function moveLightbox(step){
  if(!lightboxProduct)return;
  const count=(lightboxProduct.imagens||[]).length;
  if(!count)return;
  lightboxIndex=(lightboxIndex+step+count)%count;
  showLightbox();
}
document.getElementById("lightbox-close").addEventListener("click",closeLightbox);
document.getElementById("lightbox-prev").addEventListener("click",()=>moveLightbox(-1));
document.getElementById("lightbox-next").addEventListener("click",()=>moveLightbox(1));
lightbox.addEventListener("click",e=>{if(e.target===lightbox)closeLightbox();});
document.addEventListener("keydown",e=>{
  if(e.key==="Escape"&&!lightbox.hidden)closeLightbox();
  if(!lightbox.hidden&&e.key==="ArrowRight")moveLightbox(1);
  if(!lightbox.hidden&&e.key==="ArrowLeft")moveLightbox(-1);
});
renderCategories();renderProducts();renderCart();

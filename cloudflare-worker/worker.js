/**
 * Desapega Móveis — publicador do catálogo para GitHub Pages.
 * Configure GITHUB_TOKEN e ADMIN_KEY como Secrets no Cloudflare.
 * Configure GITHUB_OWNER, GITHUB_REPO, GITHUB_BRANCH e ALLOWED_ORIGIN como Variables.
 */
const DEFAULT_ORIGIN = "https://juniordaf.github.io";

function json(data, status, origin) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Access-Control-Allow-Origin": origin,
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type, X-Admin-Key",
      "Access-Control-Max-Age": "86400",
      "Vary": "Origin",
      "Cache-Control": "no-store"
    }
  });
}
function base64Utf8(value) {
  const bytes = new TextEncoder().encode(value);
  let binary = "";
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(binary);
}
function decodeBase64Utf8(value) {
  const binary = atob(String(value || "").replace(/\\s/g, ""));
  const bytes = Uint8Array.from(binary, char => char.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}
function referencedImagePaths(products) {
  const paths = new Set();
  for (const product of products || []) {
    const candidates = [product?.imagem, ...(Array.isArray(product?.imagens) ? product.imagens.map(photo => photo?.src) : [])];
    for (const candidate of candidates) {
      const path = String(candidate || "").replace(/^\\.\\//, "");
      if (/^imagens\\/[a-zA-Z0-9._-]+$/.test(path)) paths.add(path);
    }
  }
  return paths;
}
async function deleteImageFile(env, path) {
  const encoded = path.split("/").map(encodeURIComponent).join("/");
  const url = `https://api.github.com/repos/${env.GITHUB_OWNER}/${env.GITHUB_REPO}/contents/${encoded}`;
  const headers = {
    "Authorization": `Bearer ${env.GITHUB_TOKEN}`,
    "Accept": "application/vnd.github+json",
    "X-GitHub-Api-Version": "2022-11-28",
    "User-Agent": "desapega-moveis-publisher"
  };
  const existing = await fetch(url, { headers });
  if (existing.status === 404) return false;
  const file = await existing.json().catch(() => ({}));
  if (!existing.ok || !file.sha) throw new Error(file?.message || `Não foi possível verificar a foto ${path} antes da remoção.`);
  const removed = await fetch(url, {
    method: "DELETE",
    headers: { ...headers, "Content-Type": "application/json" },
    body: JSON.stringify({
      message: `Remove foto não utilizada do catálogo: ${path}`,
      sha: file.sha,
      branch: env.GITHUB_BRANCH || "main"
    })
  });
  if (!removed.ok) {
    const error = await removed.json().catch(() => ({}));
    throw new Error(error?.message || `GitHub não conseguiu remover ${path}.`);
  }
  return true;
}

function safeId(value) {
  return String(value ?? "item").replace(/[^a-zA-Z0-9_-]/g, "-").slice(0, 48) || "item";
}
function parseImage(source) {
  const match = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(String(source || ""));
  if (!match) throw new Error("Uma das fotos está inválida. Use JPG, PNG ou WebP.");
  if (match[2].length > 5_600_000) throw new Error("Uma foto ficou muito grande após a otimização. Reduza o tamanho e tente novamente.");
  return { base64: match[2], ext: match[1] === "image/png" ? "png" : match[1] === "image/webp" ? "webp" : "jpg" };
}
function existingImagePath(source) {
  const path = String(source || "").replace(/^\.\//, "");
  if (!path) return "";
  if (!/^imagens\/[a-zA-Z0-9._-]+$/.test(path)) throw new Error("As fotos existentes precisam estar na pasta imagens/ do site.");
  return path;
}
async function github(env, path, options = {}) {
  const encoded = path.split("/").map(encodeURIComponent).join("/");
  const response = await fetch(`https://api.github.com/repos/${env.GITHUB_OWNER}/${env.GITHUB_REPO}/contents/${encoded}`, {
    ...options,
    headers: {
      "Authorization": `Bearer ${env.GITHUB_TOKEN}`,
      "Accept": "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
      "User-Agent": "desapega-moveis-publisher",
      ...(options.headers || {})
    }
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok && response.status !== 404) throw new Error(body?.message || `GitHub respondeu HTTP ${response.status}.`);
  return { response, body };
}
async function putFile(env, path, content, message, isBase64 = false) {
  const current = await github(env, path);
  const payload = {
    message,
    branch: env.GITHUB_BRANCH || "main",
    content: isBase64 ? content : base64Utf8(content)
  };
  if (current.response.ok && current.body?.sha) payload.sha = current.body.sha;
  const saved = await github(env, path, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload)
  });
  if (!saved.response.ok) throw new Error(saved.body?.message || `Falha ao gravar ${path}.`);
  return saved.body;
}
async function publish(request, env, origin) {
  if (!env.GITHUB_TOKEN || !env.ADMIN_KEY || !env.GITHUB_OWNER || !env.GITHUB_REPO) {
    return json({ ok: false, error: "Configuração incompleta no Cloudflare Worker. Confira os secrets e as variáveis." }, 500, origin);
  }
  if (request.headers.get("X-Admin-Key") !== env.ADMIN_KEY) {
    return json({ ok: false, error: "Código administrativo incorreto." }, 401, origin);
  }
  let body;
  try { body = await request.json(); }
  catch { return json({ ok: false, error: "O conteúdo enviado não é um JSON válido." }, 400, origin); }
  if (!Array.isArray(body.products) || body.products.length > 200) {
    return json({ ok: false, error: "Lista de anúncios inválida. O limite é de 200 móveis." }, 400, origin);
  }
  try {
    // Lê o catálogo anterior para identificar fotos que deixarão de ser usadas.
    const previousCatalog = await github(env, "produtos.js");
    let previousProducts = [];
    if (previousCatalog.response.ok && previousCatalog.body?.content) {
      const oldSource = decodeBase64Utf8(previousCatalog.body.content);
      const oldMatch = oldSource.match(/const\\s+produtos\\s*=\\s*(\\[[\\s\\S]*\\])\\s*;?/);
      if (!oldMatch) throw new Error("Não foi possível interpretar o catálogo atual. Nenhuma publicação foi feita.");
      previousProducts = JSON.parse(oldMatch[1]);
      if (!Array.isArray(previousProducts)) throw new Error("O catálogo publicado possui formato inválido.");
    }
    const previousImagePaths = referencedImagePaths(previousProducts);

    const products = [];
    const ids = new Set();
    for (const original of body.products) {
      if (!original || original.id == null || !String(original.nome || "").trim() || !String(original.categoria || "").trim() || !Number.isFinite(Number(original.preco)) || Number(original.preco) < 0) {
        throw new Error("Há um anúncio com ID, nome, categoria ou preço inválido.");
      }
      if (ids.has(String(original.id))) throw new Error("Há anúncios com o mesmo identificador. Os IDs precisam ser únicos.");
      ids.add(String(original.id));
      const photos = Array.isArray(original.imagens) && original.imagens.length
        ? original.imagens
        : (original.imagem ? [{ src: original.imagem, legenda: "Foto do produto" }] : []);
      if (photos.length > 4) throw new Error(`O móvel “${original.nome}” possui mais de quatro fotos.`);
      const savedPhotos = [];
      for (let i = 0; i < photos.length; i++) {
        const photo = photos[i];
        const src = String(photo?.src || "");
        if (!src) continue;
        if (src.startsWith("data:")) {
          const parsed = parseImage(src);
          const path = `imagens/produto-${safeId(original.id)}-${i + 1}.${parsed.ext}`;
          await putFile(env, path, parsed.base64, `Atualiza foto do anúncio ${String(original.nome).slice(0, 60)}`, true);
          savedPhotos.push({ src: path, legenda: String(photo.legenda || `Foto ${i + 1}`).slice(0, 120) });
        } else {
          savedPhotos.push({ src: existingImagePath(src), legenda: String(photo.legenda || `Foto ${i + 1}`).slice(0, 120) });
        }
      }
      products.push({
        id: original.id,
        nome: String(original.nome).trim().slice(0, 100),
        categoria: String(original.categoria).trim().slice(0, 50),
        preco: Number(original.preco),
        descricao: String(original.descricao || "").trim().slice(0, 1000),
        dimensoes: String(original.dimensoes || "").trim().slice(0, 180),
        imagem: savedPhotos[0]?.src || "",
        imagens: savedPhotos,
        disponivel: original.disponivel !== false
      });
    }
    const source = "/* Catálogo publicado pelo painel administrativo Desapega Móveis. */\nconst produtos = " + JSON.stringify(products, null, 2) + ";\n";
    const commit = await putFile(env, "produtos.js", source, "Publica catálogo pelo painel Desapega Móveis");

    // Remove do repositório fotos que não são mais referenciadas por nenhum anúncio.
    // Isso acontece somente depois de produtos.js apontar para o novo catálogo.
    const currentImagePaths = referencedImagePaths(products);
    const cleanupWarnings = [];
    let deletedImages = 0;
    for (const path of previousImagePaths) {
      if (!currentImagePaths.has(path)) {
        try {
          if (await deleteImageFile(env, path)) deletedImages++;
        } catch (cleanupError) {
          cleanupWarnings.push(`${path}: ${cleanupError.message}`);
        }
      }
    }
    return json({
      ok: true,
      message: "Catálogo publicado no GitHub com sucesso.",
      products,
      deletedImages,
      cleanupWarnings,
      commit: commit?.commit?.sha || null,
      commitUrl: commit?.commit?.html_url || null
    }, 200, origin);
  } catch (error) {
    return json({ ok: false, error: error?.message || "Erro inesperado durante a publicação." }, 500, origin);
  }
}
export default {
  async fetch(request, env) {
    const allowedOrigin = env.ALLOWED_ORIGIN || DEFAULT_ORIGIN;
    const origin = request.headers.get("Origin") || "";
    const url = new URL(request.url);
    const healthFromAddressBar = url.pathname === "/health" && request.method === "GET" && !origin;
    if (origin !== allowedOrigin && !healthFromAddressBar) return new Response("Origem não autorizada", { status: 403 });
    if (request.method === "OPTIONS") return new Response(null, {
      status: 204,
      headers: {
        "Access-Control-Allow-Origin": allowedOrigin,
        "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
        "Access-Control-Allow-Headers": "Content-Type, X-Admin-Key",
        "Access-Control-Max-Age": "86400",
        "Vary": "Origin"
      }
    });
    if (url.pathname === "/health" && request.method === "GET") {
      return json({ ok: true, service: "desapega-moveis-publisher", configured: Boolean(env.GITHUB_TOKEN && env.ADMIN_KEY && env.GITHUB_OWNER && env.GITHUB_REPO) }, 200, allowedOrigin);
    }
    if (url.pathname === "/publish" && request.method === "POST") return publish(request, env, allowedOrigin);
    return json({ ok: false, error: "Rota não encontrada." }, 404, allowedOrigin);
  }
};

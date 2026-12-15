// Gera o app HTML de arquivo único: dist-html/integra-logistica.html
// Uso: npm run html
import { build } from "esbuild";
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { createHash } from "node:crypto";
import { copyFileSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";

const raiz = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const ler = (p) => readFileSync(resolve(raiz, p), "utf8");

// 1) Temas: os mesmos da versão Next.js (src/app/globals.css)
const globais = ler("src/app/globals.css");
const ini = globais.indexOf(":root,");
const fimTemas = globais.indexOf("@media (prefers-color-scheme: dark)");
const blocoAuto = /@media \(prefers-color-scheme: dark\) \{[\s\S]*?\n\}\n/.exec(globais.slice(fimTemas));
if (ini < 0 || fimTemas < 0 || !blocoAuto) throw new Error("Não encontrei os temas em globals.css");
const temas = globais.slice(ini, fimTemas) + blocoAuto[0];

// 2) Ícones Lucide usados (somente os necessários, embutidos como SVG)
const kebab = (n) => n.replace(/([a-z0-9])([A-Z])/g, "$1-$2").replace(/([a-zA-Z])(\d)/g, "$1-$2").toLowerCase();
const fontes = readdirSync(resolve(raiz, "html-app")).filter((f) => f.endsWith(".ts") && !f.includes(".gerado")).map((f) => ler(`html-app/${f}`)).join("\n") + ler("src/lib/navegacao.ts");
const nomes = new Set(["Circle", ...[...fontes.matchAll(/"([A-Z][A-Za-z0-9]+)"/g)].map((m) => m[1])]);
const icones = {};
for (const nome of [...nomes].sort()) {
  const arq = resolve(raiz, "node_modules/lucide-react/dist/esm/icons", `${kebab(nome)}.mjs`);
  if (!existsSync(arq)) continue;
  // Alguns nomes antigos são apelidos: "export { default } from './outro.mjs'"
  const apelido = /from '\.\/(.+?\.mjs)'/.exec(readFileSync(arq, "utf8"));
  const real = apelido && !readFileSync(arq, "utf8").includes("__iconData") ? resolve(dirname(arq), apelido[1]) : arq;
  const mod = await import(pathToFileURL(real).href);
  const __iconData = mod.__iconData;
  if (!__iconData) continue; // não é ícone (ex.: palavra que coincide com nome de arquivo)
  icones[nome] = __iconData.node
    .map(([tag, attrs]) => `<${tag} ${Object.entries(attrs).filter(([k]) => k !== "key").map(([k, v]) => `${k}="${v}"`).join(" ")}/>`)
    .join("");
}
writeFileSync(resolve(raiz, "html-app/icones.gerado.ts"), `// Gerado por scripts/gerar-html.mjs. Não editar.\nexport const ICONES: Record<string, string> = ${JSON.stringify(icones, null, 0)};\n`);

// 3) Script: motor de cálculo + app num único IIFE
const saida = await build({
  entryPoints: [resolve(raiz, "html-app/app.ts")],
  bundle: true,
  write: false,
  format: "iife",
  target: "es2020",
  minify: true,
  legalComments: "none",
  alias: { "@": resolve(raiz, "src") },
  logLevel: "warning",
});
const script = saida.outputFiles[0].text.replace(/<\/script/gi, "<\\/script");

// 4) Monta o HTML
const html = ler("html-app/modelo.html")
  .replace("/*__TEMAS__*/", () => temas)
  .replace("/*__ESTILO__*/", () => ler("html-app/estilo.css"))
  .replace("/*__SCRIPT__*/", () => script);
mkdirSync(resolve(raiz, "dist-html"), { recursive: true });
const destino = resolve(raiz, "dist-html/integra-logistica.html");
writeFileSync(destino, html);
console.log(`Gerado ${destino} (${(html.length / 1024).toFixed(0)} KB, ${Object.keys(icones).length} ícones)`);

// 5) Versão instalável (PWA), para hospedar em HTTPS: mesmo app + manifesto + service worker.
const pwa = resolve(raiz, "dist-pwa");
mkdirSync(pwa, { recursive: true });
const versao = createHash("sha256").update(html).digest("hex").slice(0, 12);
const htmlPwa = html
  .replace("default-src 'none';", "default-src 'none'; manifest-src 'self'; worker-src 'self';")
  .replace("img-src data: blob:;", "img-src 'self' data: blob:;")
  .replace('<meta name="theme-color" content="#0b2545">', '<meta name="theme-color" content="#0b2545">\n<link rel="manifest" href="manifest.webmanifest">\n<link rel="apple-touch-icon" href="icone-192.png">')
  .replace("</body>", `<script>if ("serviceWorker" in navigator && location.protocol !== "file:") navigator.serviceWorker.register("sw.js").catch(() => {});</script>\n</body>`);
if (!htmlPwa.includes("manifest-src") || !htmlPwa.includes('rel="manifest"')) throw new Error("Não consegui preparar o HTML da PWA");
writeFileSync(resolve(pwa, "index.html"), htmlPwa);
writeFileSync(resolve(pwa, "sw.js"), ler("html-app/pwa/sw.js").replace("__VERSAO__", versao));
writeFileSync(
  resolve(pwa, "manifest.webmanifest"),
  JSON.stringify(
    {
      name: "Integra Logística",
      short_name: "Integra",
      description: "Plataforma integrada de logística: gestão, ferramentas técnicas e aprendizagem.",
      lang: "pt-BR",
      start_url: "./",
      scope: "./",
      display: "standalone",
      background_color: "#0b2545",
      theme_color: "#0b2545",
      icons: [
        { src: "icone-192.png", sizes: "192x192", type: "image/png", purpose: "any maskable" },
        { src: "icone-512.png", sizes: "512x512", type: "image/png", purpose: "any maskable" },
        { src: "icone.svg", sizes: "any", type: "image/svg+xml" },
      ],
    },
    null,
    2,
  ),
);
for (const f of ["icone.svg", "icone-192.png", "icone-512.png"]) copyFileSync(resolve(raiz, "html-app/pwa", f), resolve(pwa, f));
console.log(`Gerado ${pwa} (PWA, versão ${versao})`);

// Gera o app HTML de arquivo único: dist-html/integra-logistica.html
// Uso: npm run html
import { build } from "esbuild";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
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
const fontes = ler("html-app/app.ts") + ler("src/lib/navegacao.ts");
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

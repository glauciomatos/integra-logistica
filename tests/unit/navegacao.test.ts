import { describe, expect, it } from "vitest";
import * as Icones from "lucide-react";
import { MENU, TODOS_ITENS, itemPorHref, menuPermitido, permissaoDaRota } from "@/lib/navegacao";
import { PAPEIS_PADRAO, PERMISSOES } from "@/lib/acesso/permissoes";
import { resumoAmbiente } from "@/lib/ambientes";

describe("catálogo de navegação", () => {
  it("segue a estrutura de menu das instruções do projeto", () => {
    expect(MENU.map((s) => s.titulo)).toEqual(["Início", "Gestão logística", "Ferramentas", "Aprendizagem", "Relatórios", "Administração"]);
  });

  it("hrefs e chaves são únicos", () => {
    expect(new Set(TODOS_ITENS.map((i) => i.href)).size).toBe(TODOS_ITENS.length);
    expect(new Set(TODOS_ITENS.map((i) => i.chave)).size).toBe(TODOS_ITENS.length);
  });

  it("todo ícone existe na biblioteca Lucide", () => {
    for (const i of TODOS_ITENS) expect(Icones, i.icone).toHaveProperty(i.icone);
  });

  it("toda permissão exigida existe no catálogo", () => {
    for (const i of TODOS_ITENS) {
      const lista = i.permissao ? (Array.isArray(i.permissao) ? i.permissao : [i.permissao]) : [];
      for (const p of lista) expect(PERMISSOES).toHaveProperty(p);
    }
  });

  it("módulos em breve informam etapa e fase", () => {
    for (const i of TODOS_ITENS) if (i.disponibilidade.tipo === "em-breve") expect(i.disponibilidade.etapa).toBeGreaterThan(1);
  });
});

describe("menuPermitido", () => {
  it("estudante não vê Gestão logística, Relatórios nem Administração", () => {
    const titulos = menuPermitido(PAPEIS_PADRAO.estudante.permissoes).map((s) => s.titulo);
    expect(titulos).toEqual(["Início", "Ferramentas", "Aprendizagem"]);
  });

  it("administrador vê todas as seções", () => {
    expect(menuPermitido(PAPEIS_PADRAO.administrador.permissoes)).toHaveLength(MENU.length);
  });

  it("profissional vê relatórios operacionais mas não gerenciais", () => {
    const rel = menuPermitido(PAPEIS_PADRAO.profissional.permissoes).find((s) => s.chave === "relatorios")!;
    expect(rel.itens.map((i) => i.chave)).toEqual(["rel-operacionais", "rel-indicadores"]);
  });

  it("sem permissões, só o Início", () => {
    expect(menuPermitido([]).map((s) => s.chave)).toEqual(["inicio"]);
  });
});

describe("rotas", () => {
  it("encontra o item pelo endereço", () => {
    expect(itemPorHref("/gestao/estoques")?.titulo).toBe("Estoques");
    expect(itemPorHref("/nao-existe")).toBeUndefined();
  });
  it("subrotas herdam a permissão do módulo", () => {
    expect(permissaoDaRota("/admin/usuarios/123")?.chave).toBe("usuarios");
    expect(permissaoDaRota("/")).toBeUndefined();
  });
});

describe("resumo dos ambientes", () => {
  it("conta módulos e aponta a próxima etapa", () => {
    const f = resumoAmbiente("ferramentas");
    expect(f.total).toBe(5);
    expect(f.disponiveis).toBe(0);
    expect(f.proximaEtapa).toBe(2);
  });
  it("ambiente fora das permissões fica inacessível", () => {
    expect(resumoAmbiente("gestao", menuPermitido(PAPEIS_PADRAO.estudante.permissoes)).acessivel).toBe(false);
  });
});

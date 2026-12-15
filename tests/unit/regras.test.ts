import { describe, expect, it } from "vitest";
import { calcularBloqueio, estaBloqueado, MAX_TENTATIVAS, MINUTOS_BLOQUEIO } from "@/lib/auth/bloqueio";
import { filtrarBusca, normalizar } from "@/lib/busca";
import { descreverAcao } from "@/lib/atividades";
import { saudacao, primeiroNome, iniciaisDoNome } from "@/lib/utils";

describe("bloqueio de login", () => {
  const agora = new Date("2026-12-15T12:00:00Z");
  it("não bloqueia antes do limite", () => {
    const r = calcularBloqueio(MAX_TENTATIVAS - 2, agora);
    expect(r.bloqueadoAte).toBeNull();
    expect(r.tentativas).toBe(MAX_TENTATIVAS - 1);
  });
  it(`bloqueia por ${MINUTOS_BLOQUEIO} minutos na ${MAX_TENTATIVAS}ª falha e zera o contador`, () => {
    const r = calcularBloqueio(MAX_TENTATIVAS - 1, agora);
    expect(r.tentativas).toBe(0);
    expect(r.bloqueadoAte!.getTime() - agora.getTime()).toBe(MINUTOS_BLOQUEIO * 60_000);
  });
  it("bloqueio expira", () => {
    expect(estaBloqueado(new Date(agora.getTime() + 1000), agora)).toBe(true);
    expect(estaBloqueado(new Date(agora.getTime() - 1000), agora)).toBe(false);
    expect(estaBloqueado(null, agora)).toBe(false);
  });
});

describe("busca", () => {
  const itens = [
    { titulo: "Recebimento", descricao: "Agenda de docas e conferência cega" },
    { titulo: "Expedição", descricao: "Romaneio e etiqueta" },
    { titulo: "Calculadoras", descricao: "Fórmulas logísticas" },
  ];
  it("ignora acentos e maiúsculas", () => {
    expect(normalizar("Expedição")).toBe("expedicao");
    expect(filtrarBusca(itens, "EXPEDICAO")[0]?.titulo).toBe("Expedição");
  });
  it("procura também na descrição", () => expect(filtrarBusca(itens, "conferencia")[0]?.titulo).toBe("Recebimento"));
  it("termo vazio não retorna nada", () => expect(filtrarBusca(itens, "  ")).toEqual([]));
  it("todas as palavras precisam aparecer", () => expect(filtrarBusca(itens, "romaneio docas")).toEqual([]));
});

describe("utilitários", () => {
  it("saudação pelo horário de Brasília", () => {
    expect(saudacao(new Date("2026-12-15T11:00:00Z"))).toBe("Bom dia"); // 8h
    expect(saudacao(new Date("2026-12-15T17:00:00Z"))).toBe("Boa tarde"); // 14h
    expect(saudacao(new Date("2026-12-15T23:00:00Z"))).toBe("Boa noite"); // 20h
  });
  it("primeiro nome", () => expect(primeiroNome("Maria da Silva")).toBe("Maria"));
  it("iniciais ignoram parênteses", () => {
    expect(iniciaisDoNome("Administrador (demonstração)")).toBe("A");
    expect(iniciaisDoNome("Ana  Souza Lima")).toBe("AS");
  });
  it("ações desconhecidas viram 'Registro'", () => {
    expect(descreverAcao("login.falha").tom).toBe("critico");
    expect(descreverAcao("xyz").rotulo).toBe("Registro");
  });
});

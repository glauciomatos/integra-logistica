import { formatarDataHora } from "@/lib/utils";
import { Selo } from "@/components/ui/selo";
import { EstadoVazio } from "@/components/ui/estado-vazio";
import { descreverAcao } from "@/lib/atividades";

export type Atividade = { id: string; acao: string; descricao: string; criadoEm: Date; usuario: string | null };

export function ListaAtividades({ atividades }: { atividades: Atividade[] }) {
  if (atividades.length === 0) {
    return <EstadoVazio titulo="Nenhuma atividade ainda" descricao="As operações feitas na plataforma aparecem aqui." />;
  }
  return (
    <ul className="space-y-2">
      {atividades.map((a) => {
        const info = descreverAcao(a.acao);
        return (
          <li key={a.id} className="flex items-center gap-3 rounded-xl border-l-4 border-l-destaque bg-superficie-2 px-3 py-2.5" style={{ borderLeftColor: `var(--${info.tom === "neutro" ? "borda" : info.tom})` }}>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold">{a.descricao}</p>
              <p className="truncate text-xs text-texto-suave">
                {a.usuario ?? "Sistema"} · {formatarDataHora(a.criadoEm)}
              </p>
            </div>
            <Selo tom={info.tom}>{info.rotulo}</Selo>
          </li>
        );
      })}
    </ul>
  );
}

"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import {
    acaoRemoverDaBiblioteca,
    acaoSalvarNaBiblioteca,
} from "@/infraestrutura/biblioteca/acoesBiblioteca";
import type {
    ItemBibliotecaResumo,
    StatusBiblioteca,
} from "@/infraestrutura/biblioteca/bibliotecaApi";

const OPCOES_STATUS: { valor: StatusBiblioteca; rotulo: string }[] = [
    { valor: "LENDO", rotulo: "Lendo" },
    { valor: "PLANEJO_LER", rotulo: "Planejo ler" },
    { valor: "CONCLUIDO", rotulo: "Concluído" },
    { valor: "PAUSADO", rotulo: "Pausado" },
    { valor: "ABANDONADO", rotulo: "Abandonado" },
];

const ROTULO_STATUS: Record<StatusBiblioteca, string> = {
    LENDO: "Lendo",
    PLANEJO_LER: "Planejo ler",
    CONCLUIDO: "Concluído",
    PAUSADO: "Pausado",
    ABANDONADO: "Abandonado",
};

interface PropriedadesAcoesBibliotecaObra {
    obraId: string;
    autenticado: boolean;
    itemInicial: ItemBibliotecaResumo | null;
}

export function AcoesBibliotecaObra({
    obraId,
    autenticado,
    itemInicial,
}: PropriedadesAcoesBibliotecaObra) {
    const [item, setItem] = useState<ItemBibliotecaResumo | null>(itemInicial);
    const [menuAberto, setMenuAberto] = useState(false);
    const [erro, setErro] = useState<string | null>(null);
    const [pendente, iniciarTransicao] = useTransition();
    const containerRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (!menuAberto) return;

        function aoClicarFora(evento: MouseEvent) {
            if (
                containerRef.current &&
                !containerRef.current.contains(evento.target as Node)
            ) {
                setMenuAberto(false);
            }
        }

        function aoPressionarTecla(evento: KeyboardEvent) {
            if (evento.key === "Escape") {
                setMenuAberto(false);
            }
        }

        document.addEventListener("mousedown", aoClicarFora);
        document.addEventListener("keydown", aoPressionarTecla);
        return () => {
            document.removeEventListener("mousedown", aoClicarFora);
            document.removeEventListener("keydown", aoPressionarTecla);
        };
    }, [menuAberto]);

    const acompanhando =
        item?.status === "LENDO" || item?.status === "PLANEJO_LER";

    function salvar(status: StatusBiblioteca, favorito: boolean) {
        setErro(null);
        iniciarTransicao(async () => {
            const resultado = await acaoSalvarNaBiblioteca(
                obraId,
                status,
                favorito,
            );
            if (!resultado.ok) {
                setErro(resultado.erro ?? "Erro ao atualizar biblioteca.");
                return;
            }
            setItem(resultado.item ?? null);
        });
    }

    function remover() {
        setErro(null);
        iniciarTransicao(async () => {
            const resultado = await acaoRemoverDaBiblioteca(obraId);
            if (!resultado.ok) {
                setErro(resultado.erro ?? "Erro ao remover da biblioteca.");
                return;
            }
            setItem(null);
            setMenuAberto(false);
        });
    }

    function alternarAcompanhar() {
        if (!autenticado || pendente) return;
        if (acompanhando) {
            salvar("PAUSADO", item?.favorito ?? false);
        } else {
            salvar("LENDO", item?.favorito ?? false);
        }
    }

    return (
        <div ref={containerRef} className="relative flex flex-wrap items-center gap-3">
            {/* Botão Biblioteca com Popover */}
            <div className="relative">
                <button
                    type="button"
                    disabled={!autenticado || pendente}
                    onClick={() => setMenuAberto((atual) => !atual)}
                    title={
                        autenticado
                            ? "Gerenciar status na sua biblioteca"
                            : "Faça login para adicionar à biblioteca"
                    }
                    className={`inline-flex cursor-pointer items-center gap-2 rounded-xl border px-5 py-3 text-sm font-medium transition disabled:cursor-not-allowed disabled:opacity-50 ${item
                            ? "border-marca/60 bg-marca-suave/60 text-texto-principal hover:bg-marca-suave"
                            : "border-borda bg-superficie/80 text-texto-principal hover:border-marca/60 hover:bg-superficie-elevada"
                        }`}
                >
                    <span aria-hidden="true">{item ? "✓" : "+"}</span>
                    <span>
                        {item
                            ? ROTULO_STATUS[item.status]
                            : "Adicionar à biblioteca"}
                    </span>
                    {item?.favorito && (
                        <span className="text-alerta" aria-label="Favorita">
                            ★
                        </span>
                    )}
                </button>

                {menuAberto && (
                    <div className="absolute left-0 z-30 mt-2 w-60 overflow-hidden rounded-2xl border border-borda bg-superficie p-2 shadow-2xl shadow-black/70">
                        <p className="px-3 py-1.5 text-xs font-semibold uppercase tracking-wider text-texto-suave">
                            Status na biblioteca
                        </p>

                        <div className="space-y-0.5">
                            {OPCOES_STATUS.map((opcao) => {
                                const selecionado = item?.status === opcao.valor;
                                return (
                                    <button
                                        key={opcao.valor}
                                        type="button"
                                        disabled={pendente}
                                        onClick={() => {
                                            salvar(
                                                opcao.valor,
                                                item?.favorito ?? false,
                                            );
                                            setMenuAberto(false);
                                        }}
                                        className={`flex w-full cursor-pointer items-center justify-between rounded-xl px-3 py-2 text-left text-sm transition ${selecionado
                                                ? "bg-marca-suave text-marca-hover font-medium"
                                                : "text-texto-secundario hover:bg-superficie-elevada hover:text-texto-principal"
                                            }`}
                                    >
                                        <span>{opcao.rotulo}</span>
                                        {selecionado && (
                                            <span aria-hidden="true">●</span>
                                        )}
                                    </button>
                                );
                            })}
                        </div>

                        <div className="my-2 border-t border-borda-sutil" />

                        <button
                            type="button"
                            disabled={pendente}
                            onClick={() =>
                                salvar(
                                    item?.status ?? "LENDO",
                                    !(item?.favorito ?? false),
                                )
                            }
                            className="flex w-full cursor-pointer items-center justify-between rounded-xl px-3 py-2 text-sm text-texto-secundario transition hover:bg-superficie-elevada hover:text-texto-principal"
                        >
                            <span>★ Favorito</span>
                            <span
                                className={`text-xs font-semibold ${item?.favorito
                                        ? "text-alerta"
                                        : "text-texto-suave"
                                    }`}
                            >
                                {item?.favorito ? "Ativo" : "Não"}
                            </span>
                        </button>

                        {item && (
                            <>
                                <div className="my-2 border-t border-borda-sutil" />
                                <button
                                    type="button"
                                    disabled={pendente}
                                    onClick={remover}
                                    className="flex w-full cursor-pointer items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium text-perigo transition hover:bg-perigo/10"
                                >
                                    <span>Remover da biblioteca</span>
                                </button>
                            </>
                        )}
                    </div>
                )}
            </div>

            {/* Botão Acompanhar (Sino) */}
            <button
                type="button"
                disabled={!autenticado || pendente}
                onClick={alternarAcompanhar}
                title={
                    !autenticado
                        ? "Faça login para acompanhar esta obra"
                        : acompanhando
                            ? "Acompanhando novos capítulos (clique para pausar)"
                            : "Receber notificação quando sair novo capítulo"
                }
                className={`inline-flex cursor-pointer items-center gap-2 rounded-xl border px-5 py-3 text-sm font-medium transition disabled:cursor-not-allowed disabled:opacity-50 ${acompanhando
                        ? "border-acento-ciano/60 bg-acento-ciano/15 text-acento-ciano hover:bg-acento-ciano/20"
                        : "border-borda bg-superficie/80 text-texto-principal hover:border-acento-ciano/60 hover:bg-superficie-elevada"
                    }`}
            >
                <svg
                    xmlns="http://www.w3.org/2000/svg"
                    viewBox="0 0 24 24"
                    fill={acompanhando ? "currentColor" : "none"}
                    stroke="currentColor"
                    strokeWidth={1.8}
                    className="h-4 w-4 text-acento-ciano"
                    aria-hidden="true"
                >
                    <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="M14.857 17.082a23.848 23.848 0 0 0 5.454-1.31A8.967 8.967 0 0 1 18 9.75V9A6 6 0 0 0 6 9v.75a8.967 8.967 0 0 1-2.312 6.022c1.733.64 3.56 1.085 5.455 1.31m5.714 0a24.255 24.255 0 0 1-5.714 0m5.714 0a3 3 0 1 1-5.714 0"
                    />
                </svg>
                <span>{acompanhando ? "Acompanhando" : "Acompanhar"}</span>
            </button>

            {erro && (
                <p className="w-full text-xs text-perigo" role="alert">
                    {erro}
                </p>
            )}
        </div>
    );
}
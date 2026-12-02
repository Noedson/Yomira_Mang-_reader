"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { salvarProgressoLeituraAcao } from "@/infraestrutura/leitura/acoesLeitura";
import type { CapituloResumo } from "@/infraestrutura/catalogo/catalogoApi";
import { PaginaCanvas } from "./PaginaCanvas";

interface PropriedadesLeitorCapitulo {
    obraId: string;
    tituloObra: string;
    capituloId: string;
    numeroCapitulo: number;
    tituloCapitulo: string | null;
    ordensPaginas: number[];
    capitulosDaObra: CapituloResumo[];
    capituloAnteriorId: string | null;
    proximoCapituloId: string | null;
    paginaInicial: number;
}

export function LeitorCapitulo({
    obraId,
    tituloObra,
    capituloId,
    numeroCapitulo,
    tituloCapitulo,
    ordensPaginas,
    capitulosDaObra,
    capituloAnteriorId,
    proximoCapituloId,
    paginaInicial,
}: PropriedadesLeitorCapitulo) {
    const router = useRouter();
    const totalPaginas = ordensPaginas.length;

    const [paginaAtual, setPaginaAtual] = useState(() =>
        Math.min(Math.max(1, paginaInicial), Math.max(1, totalPaginas)),
    );

    const ultimaPaginaSalvaRef = useRef<number>(0);
    const jaRolouParaInicialRef = useRef(false);

    // 1. Retoma na página salva anteriormente (quando > 1)
    useEffect(() => {
        if (jaRolouParaInicialRef.current) return;
        jaRolouParaInicialRef.current = true;

        if (paginaInicial > 1 && paginaInicial <= totalPaginas) {
            const alvo = document.getElementById(`pagina-${paginaInicial}`);
            alvo?.scrollIntoView({ behavior: "instant", block: "start" });
        }
    }, [paginaInicial, totalPaginas]);

    // 2. Salva progresso com debounce de 800ms para proteger o backend e o Rate Limit
    useEffect(() => {
        if (totalPaginas === 0) return;
        if (ultimaPaginaSalvaRef.current === paginaAtual) return;

        const temporizador = window.setTimeout(() => {
            ultimaPaginaSalvaRef.current = paginaAtual;
            void salvarProgressoLeituraAcao(capituloId, paginaAtual);
        }, 800);

        return () => window.clearTimeout(temporizador);
    }, [capituloId, paginaAtual, totalPaginas]);

    const aoEntrarEmFoco = useCallback((ordem: number) => {
        setPaginaAtual(ordem);
    }, []);

    function trocarCapituloPeloSeletor(novoCapituloId: string) {
        if (novoCapituloId && novoCapituloId !== capituloId) {
            router.push(`/ler/${novoCapituloId}`);
        }
    }

    const percentualLeitura =
        totalPaginas > 0 ? Math.round((paginaAtual / totalPaginas) * 100) : 0;

    return (
        <div className="min-h-screen bg-leitor-fundo text-texto-principal">
            {/* Barra de Controle Editorial do Leitor */}
            <header className="sticky top-0 z-40 border-b border-borda-sutil/80 bg-fundo/90 backdrop-blur-md">
                <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-3">
                    <div className="min-w-0">
                        <Link
                            href={`/obras/${obraId}`}
                            className="inline-block truncate text-xs font-medium text-texto-secundario transition hover:text-marca-hover"
                        >
                            ← {tituloObra}
                        </Link>
                        <h1 className="truncate font-editorial text-base font-semibold text-texto-principal sm:text-lg">
                            Cap. {numeroCapitulo}
                            {tituloCapitulo ? ` — ${tituloCapitulo}` : ""}
                        </h1>
                    </div>

                    <div className="flex items-center gap-2">
                        {capituloAnteriorId ? (
                            <Link
                                href={`/ler/${capituloAnteriorId}`}
                                className="rounded-lg border border-borda bg-superficie px-3 py-1.5 text-xs font-semibold text-texto-secundario transition hover:border-marca hover:text-texto-principal"
                                title="Capítulo anterior"
                            >
                                ← Ant.
                            </Link>
                        ) : (
                            <span className="cursor-not-allowed rounded-lg border border-borda-sutil bg-superficie/40 px-3 py-1.5 text-xs text-texto-suave">
                                ← Ant.
                            </span>
                        )}

                        <select
                            aria-label="Selecionar capítulo"
                            value={capituloId}
                            onChange={(e) => trocarCapituloPeloSeletor(e.target.value)}
                            className="max-w-44 rounded-lg border border-borda bg-superficie px-2.5 py-1.5 text-xs font-medium text-texto-principal outline-none focus:border-marca"
                        >
                            {capitulosDaObra.map((cap) => (
                                <option key={cap.id} value={cap.id}>
                                    Cap. {cap.numero}
                                    {cap.titulo ? ` — ${cap.titulo}` : ""}
                                </option>
                            ))}
                        </select>

                        {proximoCapituloId ? (
                            <Link
                                href={`/ler/${proximoCapituloId}`}
                                className="rounded-lg border border-borda bg-superficie px-3 py-1.5 text-xs font-semibold text-texto-secundario transition hover:border-marca hover:text-texto-principal"
                                title="Próximo capítulo"
                            >
                                Próx. →
                            </Link>
                        ) : (
                            <span className="cursor-not-allowed rounded-lg border border-borda-sutil bg-superficie/40 px-3 py-1.5 text-xs text-texto-suave">
                                Próx. →
                            </span>
                        )}

                        <span className="ml-1 rounded-full bg-superficie-elevada px-3 py-1 text-xs font-semibold tabular-nums text-acento-ciano">
                            Pág. {paginaAtual}/{totalPaginas}
                        </span>
                    </div>
                </div>

                {/* Barra fina de progresso de leitura */}
                <div className="h-0.5 w-full bg-borda-sutil">
                    <div
                        className="h-full bg-marca transition-all duration-300"
                        style={{ width: `${percentualLeitura}%` }}
                    />
                </div>
            </header>

            {/* Cascata Vertical de Páginas em <canvas> */}
            <main className="mx-auto max-w-3xl">
                {ordensPaginas.map((ordem) => (
                    <PaginaCanvas
                        key={`${capituloId}-${ordem}`}
                        capituloId={capituloId}
                        ordem={ordem}
                        aoEntrarEmFoco={aoEntrarEmFoco}
                    />
                ))}
            </main>

            {/* Rodapé de Transição entre Capítulos */}
            <footer className="mx-auto max-w-3xl px-4 py-14">
                <div className="rounded-2xl border border-borda bg-superficie p-8 text-center">
                    <p className="text-xs font-semibold uppercase tracking-[0.2em] text-texto-suave">
                        Fim do Capítulo {numeroCapitulo}
                    </p>
                    <h2 className="mt-2 font-editorial text-2xl font-semibold text-texto-principal">
                        {tituloObra}
                    </h2>

                    <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                        {capituloAnteriorId && (
                            <Link
                                href={`/ler/${capituloAnteriorId}`}
                                className="rounded-full border border-borda bg-superficie-elevada px-5 py-2.5 text-sm font-semibold text-texto-secundario transition hover:border-marca hover:text-texto-principal"
                            >
                                ← Capítulo anterior
                            </Link>
                        )}

                        {proximoCapituloId ? (
                            <Link
                                href={`/ler/${proximoCapituloId}`}
                                className="rounded-full bg-marca px-6 py-2.5 text-sm font-semibold text-texto-principal shadow-lg shadow-marca/25 transition hover:bg-marca-hover"
                            >
                                Ler próximo capítulo →
                            </Link>
                        ) : (
                            <Link
                                href={`/obras/${obraId}`}
                                className="rounded-full bg-marca px-6 py-2.5 text-sm font-semibold text-texto-principal transition hover:bg-marca-hover"
                            >
                                Voltar para a página da obra
                            </Link>
                        )}
                    </div>
                </div>
            </footer>
        </div>
    );
}
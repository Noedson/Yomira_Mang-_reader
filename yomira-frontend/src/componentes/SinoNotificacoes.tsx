"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import {
    acaoMarcarNotificacaoComoLida,
    acaoMarcarTodasNotificacoesComoLidas,
} from "@/infraestrutura/notificacoes/acoesNotificacoes";
import type { NotificacaoResumo } from "@/infraestrutura/notificacoes/notificacoesApi";

interface PropriedadesSinoNotificacoes {
    notificacoesIniciais: NotificacaoResumo[];
    naoLidasInicial: number;
}

function formatarDataCurta(dataIso: string): string {
    return new Intl.DateTimeFormat("pt-BR", {
        day: "2-digit",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
    }).format(new Date(dataIso));
}

function limparPrefixoTitulo(
    mensagem: string,
    tituloObra: string | null,
): string {
    if (!tituloObra) return mensagem;
    const prefixos = [`[${tituloObra}]`, `[ ${tituloObra} ]`];
    for (const prefixo of prefixos) {
        if (mensagem.startsWith(prefixo)) {
            return mensagem.slice(prefixo.length).trimStart();
        }
    }
    return mensagem;
}

export function SinoNotificacoes({
    notificacoesIniciais,
    naoLidasInicial,
}: PropriedadesSinoNotificacoes) {
    const [aberto, setAberto] = useState(false);
    const [notificacoes, setNotificacoes] =
        useState<NotificacaoResumo[]>(notificacoesIniciais);
    const [naoLidas, setNaoLidas] = useState(naoLidasInicial);
    const [pendente, iniciarTransicao] = useTransition();
    const containerRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        setNotificacoes(notificacoesIniciais);
        setNaoLidas(naoLidasInicial);
    }, [notificacoesIniciais, naoLidasInicial]);

    useEffect(() => {
        if (!aberto) return;

        function aoClicarFora(evento: MouseEvent) {
            if (
                containerRef.current &&
                !containerRef.current.contains(evento.target as Node)
            ) {
                setAberto(false);
            }
        }

        function aoPressionarTecla(evento: KeyboardEvent) {
            if (evento.key === "Escape") {
                setAberto(false);
            }
        }

        document.addEventListener("mousedown", aoClicarFora);
        document.addEventListener("keydown", aoPressionarTecla);
        return () => {
            document.removeEventListener("mousedown", aoClicarFora);
            document.removeEventListener("keydown", aoPressionarTecla);
        };
    }, [aberto]);

    function marcarUmaComoLida(id: string) {
        setNotificacoes((atual) =>
            atual.map((n) => (n.id === id ? { ...n, lida: true } : n)),
        );
        setNaoLidas((atual) => Math.max(0, atual - 1));
        iniciarTransicao(async () => {
            await acaoMarcarNotificacaoComoLida(id);
        });
    }

    function marcarTodasComoLidas() {
        setNotificacoes((atual) => atual.map((n) => ({ ...n, lida: true })));
        setNaoLidas(0);
        iniciarTransicao(async () => {
            await acaoMarcarTodasNotificacoesComoLidas();
        });
    }

    return (
        <div ref={containerRef} className="relative">
            {/* Botão Sino */}
            <button
                type="button"
                onClick={() => setAberto((atual) => !atual)}
                aria-expanded={aberto}
                aria-haspopup="menu"
                title="Notificações"
                className="relative flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border border-borda-sutil bg-superficie text-texto-secundario transition hover:border-marca/60 hover:bg-superficie-elevada hover:text-texto-principal"
            >
                <svg
                    xmlns="http://www.w3.org/2000/svg"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={1.8}
                    className="h-5 w-5"
                    aria-hidden="true"
                >
                    <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="M14.857 17.082a23.848 23.848 0 0 0 5.454-1.31A8.967 8.967 0 0 1 18 9.75V9A6 6 0 0 0 6 9v.75a8.967 8.967 0 0 1-2.312 6.022c1.733.64 3.56 1.085 5.455 1.31m5.714 0a24.255 24.255 0 0 1-5.714 0m5.714 0a3 3 0 1 1-5.714 0"
                    />
                </svg>

                {naoLidas > 0 && (
                    <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-marca px-1 text-[10px] font-bold text-texto-principal shadow-md shadow-marca/40">
                        {naoLidas > 99 ? "99+" : naoLidas}
                    </span>
                )}
            </button>

            {/* Dropdown de Notificações */}
            {aberto && (
                <div
                    role="menu"
                    className="absolute right-0 z-50 mt-2.5 w-80 overflow-hidden rounded-2xl border border-borda bg-superficie shadow-2xl shadow-black/70 sm:w-96"
                >
                    <div className="flex items-center justify-between border-b border-borda-sutil px-4 py-3">
                        <p className="text-sm font-semibold text-texto-principal">
                            Notificações
                        </p>
                        {naoLidas > 0 && (
                            <button
                                type="button"
                                disabled={pendente}
                                onClick={marcarTodasComoLidas}
                                className="cursor-pointer text-xs font-medium text-marca-hover transition hover:underline disabled:opacity-50"
                            >
                                Marcar todas como lidas
                            </button>
                        )}
                    </div>

                    {notificacoes.length === 0 ? (
                        <div className="px-4 py-8 text-center text-sm text-texto-suave">
                            Nenhuma notificação por enquanto.
                        </div>
                    ) : (
                        <ul className="scroll-yomira max-h-96 divide-y divide-borda-sutil overflow-y-auto">
                            {notificacoes.map((notificacao) => (
                                <li key={notificacao.id}>
                                    <Link
                                        href={
                                            notificacao.capituloId
                                                ? `/ler/${notificacao.capituloId}`
                                                : `/obras/${notificacao.obraId}`
                                        }
                                        onClick={() => {
                                            if (!notificacao.lida) {
                                                marcarUmaComoLida(
                                                    notificacao.id,
                                                );
                                            }
                                            setAberto(false);
                                        }}
                                        className={`flex items-start gap-3 px-4 py-3 transition hover:bg-superficie-elevada ${notificacao.lida
                                            ? "opacity-70"
                                            : "bg-marca-suave/20"
                                            }`}
                                    >
                                        {notificacao.urlCapa ? (
                                            // eslint-disable-next-line @next/next/no-img-element
                                            <img
                                                src={notificacao.urlCapa}
                                                alt=""
                                                className="h-12 w-9 shrink-0 rounded-md object-cover"
                                            />
                                        ) : (
                                            <div className="flex h-12 w-9 shrink-0 items-center justify-center rounded-md bg-marca-suave text-xs text-marca-hover">
                                                ✦
                                            </div>
                                        )}

                                        <div className="min-w-0 flex-1">
                                            <div className="flex items-center gap-2">
                                                {!notificacao.lida && (
                                                    <span
                                                        className="h-2 w-2 shrink-0 rounded-full bg-marca"
                                                        aria-label="Não lida"
                                                    />
                                                )}
                                                <p className="truncate text-xs font-semibold text-texto-principal">
                                                    {notificacao.tituloObra ??
                                                        "Novo capítulo"}
                                                </p>
                                            </div>
                                            <p className="mt-0.5 line-clamp-2 text-xs text-texto-secundario">
                                                {limparPrefixoTitulo(
                                                    notificacao.mensagem,
                                                    notificacao.tituloObra,
                                                )}
                                            </p>
                                            <p className="mt-1 text-[11px] text-texto-suave">
                                                {formatarDataCurta(
                                                    notificacao.criadoEm,
                                                )}
                                            </p>
                                        </div>
                                    </Link>
                                </li>
                            ))}
                        </ul>
                    )}
                </div>
            )}
        </div>
    );
}
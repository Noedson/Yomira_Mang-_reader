"use client";

import Link from "next/link";
import { useState } from "react";
import type { CapituloResumo } from "@/infraestrutura/catalogo/catalogoApi";

export function ListaCapitulosObra({
    capitulos,
}: {
    capitulos: CapituloResumo[];
}) {
    const [busca, setBusca] = useState("");
    const [ordemCrescente, setOrdemCrescente] = useState(false);

    const termo = busca.trim().toLowerCase();
    const filtrados = capitulos
        .filter((cap) => {
            if (!termo) return true;
            return (
                String(cap.numero).toLowerCase().includes(termo) ||
                (cap.titulo?.toLowerCase().includes(termo) ?? false)
            );
        })
        .sort((a, b) =>
            ordemCrescente ? a.numero - b.numero : b.numero - a.numero,
        );

    return (
        <div className="mt-5 space-y-4">
            {/* Barra de busca + ordenação */}
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <input
                    type="search"
                    value={busca}
                    onChange={(e) => setBusca(e.target.value)}
                    placeholder="Pesquisar capítulo por número ou título..."
                    className="w-full rounded-xl border border-borda-sutil bg-superficie px-4 py-2.5 text-sm text-texto-principal placeholder:text-texto-suave focus:border-marca focus:outline-none sm:max-w-sm"
                />

                <button
                    type="button"
                    onClick={() => setOrdemCrescente((v) => !v)}
                    className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-borda-sutil bg-superficie px-4 py-2.5 text-xs font-medium text-texto-secundario transition hover:border-marca/60 hover:bg-superficie-elevada hover:text-texto-principal"
                >
                    <span aria-hidden="true">
                        {ordemCrescente ? "↑↓" : "↓↑"}
                    </span>
                    <span>
                        {ordemCrescente ? "Mais antigos" : "Mais recentes"}
                    </span>
                </button>
            </div>

            {/* Tabela editorial rolável */}
            {filtrados.length === 0 ? (
                <div className="rounded-2xl border border-borda-sutil bg-superficie p-6 text-center text-sm text-texto-suave">
                    Nenhum capítulo encontrado para &quot;{busca}&quot;.
                </div>
            ) : (
                <div className="overflow-hidden rounded-2xl border border-borda-sutil bg-superficie">
                    {/* Cabeçalho das colunas */}
                    <div className="grid grid-cols-12 items-center border-b border-borda-sutil bg-superficie-elevada/50 px-5 py-3 text-xs font-medium text-texto-suave">
                        <span className="col-span-2 sm:col-span-1">Nº</span>
                        <span className="col-span-7 sm:col-span-9">Título</span>
                        <span className="col-span-3 text-right sm:col-span-2">
                            Ação
                        </span>
                    </div>

                    <div className="scroll-yomira max-h-[540px] overflow-y-auto">
                        <ul className="divide-y divide-borda-sutil">
                            {filtrados.map((cap) => (
                                <li key={cap.id}>
                                    <Link
                                        href={`/ler/${cap.id}`}
                                        className="group grid grid-cols-12 items-center gap-2 px-5 py-3.5 transition hover:bg-superficie-elevada/70"
                                    >
                                        <span className="col-span-2 font-mono text-sm text-texto-secundario sm:col-span-1">
                                            {String(cap.numero).padStart(3, "0")}
                                        </span>

                                        <span className="col-span-7 truncate text-sm font-medium text-texto-principal sm:col-span-9">
                                            {cap.titulo
                                                ? cap.titulo
                                                : `Capítulo ${cap.numero}`}
                                        </span>

                                        <span className="col-span-3 flex justify-end sm:col-span-2">
                                            <span className="rounded-lg border border-borda bg-fundo/40 px-5 py-1.5 text-xs font-medium text-texto-principal transition group-hover:border-marca group-hover:bg-marca/15 group-hover:text-marca-hover">
                                                Ler
                                            </span>
                                        </span>
                                    </Link>
                                </li>
                            ))}
                        </ul>
                    </div>
                </div>
            )}
        </div>
    );
}
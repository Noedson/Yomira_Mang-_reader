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
        <div className="mt-5 space-y-3">
            {/* Barra de busca + ordenação */}
            <div className="flex items-center gap-2">
                <input
                    type="search"
                    value={busca}
                    onChange={(e) => setBusca(e.target.value)}
                    placeholder="Pesquisar capítulo..."
                    className="w-full rounded-full border border-borda-sutil bg-superficie px-4 py-2 text-sm text-texto-principal placeholder:text-texto-suave focus:border-marca focus:outline-none"
                />
                <button
                    type="button"
                    onClick={() => setOrdemCrescente((v) => !v)}
                    title={
                        ordemCrescente
                            ? "Ordem crescente (clique para inverter)"
                            : "Ordem decrescente (clique para inverter)"
                    }
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-borda-sutil bg-superficie text-sm text-texto-principal transition hover:border-marca hover:bg-superficie-elevada"
                >
                    {ordemCrescente ? "↑↓" : "↓↑"}
                </button>
            </div>

            {/* Lista rolável com scroll nas cores do Yomira */}
            {filtrados.length === 0 ? (
                <div className="rounded-2xl border border-borda-sutil bg-superficie p-6 text-center text-sm text-texto-suave">
                    Nenhum capítulo encontrado para &quot;{busca}&quot;.
                </div>
            ) : (
                <div className="scroll-yomira max-h-[540px] overflow-y-auto pr-1">
                    <ul className="divide-y divide-borda-sutil overflow-hidden rounded-2xl border border-borda-sutil bg-superficie">
                        {filtrados.map((cap) => (
                            <li key={cap.id}>
                                <Link
                                    href={`/ler/${cap.id}`}
                                    className="flex items-center justify-between gap-4 px-5 py-4 transition hover:bg-superficie-elevada"
                                >
                                    <div>
                                        <span className="font-semibold text-texto-principal">
                                            Capítulo {cap.numero}
                                        </span>
                                        {cap.titulo && (
                                            <span className="ml-2 text-sm text-texto-secundario">
                                                — {cap.titulo}
                                            </span>
                                        )}
                                    </div>
                                    <span className="text-xs font-medium text-marca-hover">
                                        Ler agora →
                                    </span>
                                </Link>
                            </li>
                        ))}
                    </ul>
                </div>
            )}
        </div>
    );
}
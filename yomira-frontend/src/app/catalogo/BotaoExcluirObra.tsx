"use client";

import { useState, useTransition } from "react";
import { acaoExcluirObraDefinitivamente } from "@/infraestrutura/catalogo/acoesUploader";

interface PropriedadesBotaoExcluir {
    obraId: string;
    tituloObra: string;
}

export function BotaoExcluirObra({
    obraId,
    tituloObra,
}: PropriedadesBotaoExcluir) {
    const [aberto, setAberto] = useState(false);
    const [motivo, setMotivo] = useState("");
    const [erro, setErro] = useState<string | null>(null);
    const [pendente, iniciarTransicao] = useTransition();

    function confirmarExclusao() {
        setErro(null);
        iniciarTransicao(async () => {
            const resultado = await acaoExcluirObraDefinitivamente({
                obraId,
                motivo,
            });

            if (resultado.erro) {
                setErro(resultado.erro);
                return;
            }

            setMotivo("");
            setAberto(false);
        });
    }

    return (
        <>
            <button
                type="button"
                disabled={pendente}
                onClick={() => {
                    setErro(null);
                    setAberto(true);
                }}
                title={`Excluir definitivamente "${tituloObra}"`}
                aria-label={`Excluir definitivamente a obra ${tituloObra}`}
                className="absolute bottom-2 right-2 z-20 flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-perigo/70 bg-fundo/90 text-perigo shadow-md backdrop-blur-sm transition hover:scale-105 hover:border-perigo hover:bg-perigo hover:text-texto-principal disabled:opacity-60"
            >
                <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="h-4 w-4"
                    aria-hidden="true"
                >
                    <polyline points="3 6 5 6 21 6" />
                    <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
                    <path d="M10 11v6" />
                    <path d="M14 11v6" />
                    <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" />
                </svg>
            </button>

            {aberto && (
                <div
                    role="dialog"
                    aria-modal="true"
                    className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs"
                >
                    <div className="w-full max-w-md rounded-2xl border border-perigo/50 bg-superficie p-6 shadow-2xl">
                        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-perigo">
                            ⚠ Ação irreversível
                        </p>
                        <h3 className="mt-2 font-editorial text-xl font-semibold text-texto-principal">
                            Excluir obra definitivamente?
                        </h3>
                        <p className="mt-2 text-sm text-texto-secundario">
                            A obra{" "}
                            <strong className="text-texto-principal">
                                {tituloObra}
                            </strong>
                            , todos os seus capítulos, páginas, comentários e
                            arquivos de mídia serão removidos permanentemente.
                        </p>

                        <label className="mt-4 block text-xs font-medium text-texto-suave">
                            Motivo para auditoria (opcional para Administrador)
                        </label>
                        <textarea
                            rows={2}
                            maxLength={500}
                            value={motivo}
                            onChange={(e) => setMotivo(e.target.value)}
                            placeholder="Ex: Obra duplicada ou remoção definitiva solicitada..."
                            className="mt-1.5 w-full rounded-xl border border-borda bg-fundo px-3 py-2 text-xs text-texto-principal placeholder:text-texto-suave focus:border-perigo focus:outline-none"
                        />

                        {erro && (
                            <p className="mt-2 text-xs text-perigo">{erro}</p>
                        )}

                        <div className="mt-5 flex items-center justify-end gap-2.5">
                            <button
                                type="button"
                                disabled={pendente}
                                onClick={() => setAberto(false)}
                                className="cursor-pointer rounded-full border border-borda px-4 py-2 text-xs font-medium text-texto-secundario transition hover:text-texto-principal disabled:opacity-60"
                            >
                                Cancelar
                            </button>
                            <button
                                type="button"
                                disabled={pendente}
                                onClick={confirmarExclusao}
                                className="cursor-pointer rounded-full bg-perigo px-4 py-2 text-xs font-semibold text-texto-principal transition hover:opacity-90 disabled:opacity-60"
                            >
                                {pendente
                                    ? "Excluindo..."
                                    : "Excluir definitivamente"}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </>
    );
}
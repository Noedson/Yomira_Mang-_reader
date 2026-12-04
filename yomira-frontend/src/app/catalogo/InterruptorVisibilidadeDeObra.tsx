"use client";

import { useState, useTransition } from "react";
import { acaoAlternarVisibilidadeDeObra } from "@/infraestrutura/catalogo/acoesUploader";

interface PropriedadesInterruptor {
    obraId: string;
    tituloObra: string;
    ativaInicial: boolean;
    exigeMotivo: boolean;
}

export function InterruptorVisibilidadeObra({
    obraId,
    tituloObra,
    ativaInicial,
    exigeMotivo,
}: PropriedadesInterruptor) {
    const [ativa, setAtiva] = useState(ativaInicial);
    const [abertoMotivo, setAbertoMotivo] = useState(false);
    const [motivo, setMotivo] = useState("");
    const [erro, setErro] = useState<string | null>(null);
    const [pendente, iniciarTransicao] = useTransition();

    const desejaAtivar = !ativa;

    function dispararAlteracao(motivoInformado?: string) {
        setErro(null);
        iniciarTransicao(async () => {
            const resultado = await acaoAlternarVisibilidadeDeObra({
                obraId,
                desejaAtivar,
                motivo: motivoInformado,
            });

            if (resultado.erro) {
                setErro(resultado.erro);
                return;
            }

            if (resultado.ativa !== undefined) {
                setAtiva(resultado.ativa);
            }
            setMotivo("");
            setAbertoMotivo(false);
        });
    }

    function aoClicarInterruptor() {
        if (exigeMotivo) {
            setErro(null);
            setAbertoMotivo((atual) => !atual);
            return;
        }
        dispararAlteracao();
    }

    return (
        <div className="absolute top-2.5 left-2.5 z-20">

            <button
                type="button"
                disabled={pendente}
                onClick={aoClicarInterruptor}
                aria-label={
                    ativa
                        ? `Obra ativa. Clique para desativar "${tituloObra}"`
                        : `Obra desativada. Clique para reativar "${tituloObra}"`
                }
                title={
                    ativa
                        ? `Ativa — clique para desativar "${tituloObra}"`
                        : `Desativada — clique para reativar "${tituloObra}"`
                }
                className={`flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border shadow-lg backdrop-blur-md transition hover:scale-105 disabled:opacity-60 ${pendente ? "animate-pulse" : ""
                    } ${ativa
                        ? "border-sucesso/60 bg-fundo/85 text-sucesso hover:border-sucesso hover:bg-sucesso/20"
                        : "border-perigo/70 bg-fundo/90 text-perigo hover:border-perigo hover:bg-perigo/25"
                    }`}
            >
                <svg
                    xmlns="http://www.w3.org/2000/svg"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={2.5}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                    className="h-4 w-4"
                >
                    <path d="M12 2v10" />
                    <path d="M18.4 6.6a9 9 0 1 1-12.77.04" />
                </svg>
            </button>

            {abertoMotivo && (
                <div className="mt-2 w-56 rounded-xl border border-borda bg-superficie p-3 shadow-2xl shadow-black/70">
                    <p className="text-xs font-semibold text-texto-principal">
                        {desejaAtivar ? "Reativar obra" : "Desativar obra"}
                    </p>
                    <p className="mt-0.5 text-[11px] text-texto-suave">
                        Motivo obrigatório para a auditoria:
                    </p>

                    <textarea
                        rows={2}
                        maxLength={500}
                        value={motivo}
                        onChange={(e) => setMotivo(e.target.value)}
                        placeholder="Ex: Revisão de direitos ou capa..."
                        className="mt-2 w-full rounded-lg border border-borda bg-fundo px-2.5 py-1.5 text-xs text-texto-principal placeholder:text-texto-suave focus:border-marca focus:outline-none"
                    />

                    {erro && (
                        <p className="mt-1.5 text-[11px] text-perigo">{erro}</p>
                    )}

                    <div className="mt-2.5 flex items-center justify-end gap-2">
                        <button
                            type="button"
                            onClick={() => {
                                setAbertoMotivo(false);
                                setErro(null);
                            }}
                            className="cursor-pointer rounded-lg px-2.5 py-1 text-xs text-texto-secundario hover:text-texto-principal"
                        >
                            Cancelar
                        </button>
                        <button
                            type="button"
                            disabled={pendente}
                            onClick={() => dispararAlteracao(motivo)}
                            className="cursor-pointer rounded-lg bg-marca px-3 py-1 text-xs font-semibold text-texto-principal transition hover:bg-marca-hover disabled:opacity-60"
                        >
                            Confirmar
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
}
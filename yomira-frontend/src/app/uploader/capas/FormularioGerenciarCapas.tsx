"use client";

import { useActionState, useRef, useState } from "react";
import Link from "next/link";
import {
    acaoAtualizarCapaObraExistente,
    type EstadoAtualizacaoCapa,
} from "@/infraestrutura/catalogo/acoesUploader";
import type { ObraResumo } from "@/infraestrutura/catalogo/catalogoApi";

interface PropriedadesGerenciarCapa {
    obrasDisponiveis: ObraResumo[];
    ehModeracaoOuAcima: boolean;
}

const estadoInicial: EstadoAtualizacaoCapa = {};

export function FormularioGerenciarCapa({
    obrasDisponiveis,
    ehModeracaoOuAcima,
}: PropriedadesGerenciarCapa) {
    const [estado, executar, carregando] = useActionState(
        acaoAtualizarCapaObraExistente,
        estadoInicial,
    );

    const [obraId, setObraId] = useState(obrasDisponiveis[0]?.id ?? "");
    const [previewNovaCapa, setPreviewNovaCapa] = useState<string | null>(null);
    const inputCapaRef = useRef<HTMLInputElement>(null);

    const obraSelecionada =
        obrasDisponiveis.find((o) => o.id === obraId) ?? obrasDisponiveis[0];

    function aoSelecionarCapa(e: React.ChangeEvent<HTMLInputElement>) {
        const arquivo = e.target.files?.[0];
        if (!arquivo) {
            setPreviewNovaCapa(null);
            return;
        }
        setPreviewNovaCapa(URL.createObjectURL(arquivo));
    }

    if (obrasDisponiveis.length === 0) {
        return (
            <div className="rounded-2xl border border-borda bg-superficie p-8 text-center">
                <p className="font-editorial text-lg text-texto-principal">
                    Nenhuma obra pendente de capa
                </p>
                <p className="mt-2 text-sm text-texto-secundario">
                    {ehModeracaoOuAcima
                        ? "Ainda não há obras cadastradas no catálogo."
                        : "Todas as obras atuais já possuem capa definida. Apenas Moderadores e Administradores podem substituir capas já publicadas."}
                </p>
                <Link
                    href="/"
                    className="mt-5 inline-block rounded-lg bg-marca px-5 py-2.5 text-sm font-semibold text-texto-principal transition hover:bg-marca-hover"
                >
                    ← Voltar ao catálogo
                </Link>
            </div>
        );
    }

    return (
        <form action={executar} className="grid gap-6 lg:grid-cols-12">
            <div className="space-y-6 rounded-2xl border border-borda bg-superficie p-6 lg:col-span-7">
                <div>
                    <h2 className="font-editorial text-xl font-semibold text-texto-principal">
                        {ehModeracaoOuAcima
                            ? "Definir ou substituir capa (Moderação)"
                            : "Enviar capa faltante"}
                    </h2>
                    <p className="mt-1 text-sm text-texto-secundario">
                        {ehModeracaoOuAcima
                            ? "Como membro da moderação, você pode definir capas vazias ou substituir capas existentes."
                            : "Você pode enviar a capa de obras que ficaram sem imagem no momento do cadastro."}
                    </p>
                </div>

                <div className="space-y-4">
                    <div>
                        <label className="block text-xs font-medium text-texto-secundario">
                            Selecione a obra *
                        </label>
                        <select
                            name="obraId"
                            required
                            value={obraSelecionada?.id ?? ""}
                            onChange={(e) => setObraId(e.target.value)}
                            className="mt-1.5 w-full rounded-lg border border-borda bg-fundo px-3.5 py-2.5 text-sm text-texto-principal focus:border-marca focus:outline-none"
                        >
                            {obrasDisponiveis.map((obra) => (
                                <option key={obra.id} value={obra.id}>
                                    {obra.titulo} — {obra.urlCapa ? "Já possui capa" : "Sem capa"}
                                </option>
                            ))}
                        </select>
                    </div>

                    <div>
                        <label className="block text-xs font-medium text-texto-secundario">
                            Arquivo da capa (PNG, JPEG ou WebP — máx. 5 MB) *
                        </label>
                        <input
                            ref={inputCapaRef}
                            name="capa"
                            type="file"
                            required
                            accept="image/png,image/jpeg,image/webp"
                            onChange={aoSelecionarCapa}
                            className="mt-1.5 block w-full cursor-pointer rounded-lg border border-dashed border-borda bg-fundo p-3 text-sm text-texto-secundario file:mr-4 file:rounded-full file:border-0 file:bg-marca-suave file:px-4 file:py-1.5 file:text-xs file:font-semibold file:text-marca-hover hover:border-marca"
                        />
                    </div>
                </div>

                {estado.erro && (
                    <p className="rounded-lg border border-perigo/40 bg-perigo/10 px-4 py-2.5 text-sm text-perigo">
                        {estado.erro}
                    </p>
                )}

                {estado.sucesso && (
                    <div className="flex items-center justify-between rounded-lg border border-sucesso/40 bg-sucesso/10 px-4 py-2.5 text-sm text-sucesso">
                        <span>{estado.sucesso}</span>
                        <Link href="/" className="font-semibold underline">
                            Ver na Home →
                        </Link>
                    </div>
                )}

                <button
                    type="submit"
                    disabled={carregando}
                    className="w-full rounded-lg bg-marca px-5 py-3 text-sm font-semibold text-texto-principal transition hover:bg-marca-hover disabled:opacity-60"
                >
                    {carregando ? "Salvando capa no MinIO..." : "Salvar capa da obra"}
                </button>
            </div>

            {/* Coluna Direita: Comparação Capa Atual vs Nova Capa */}
            <aside className="rounded-2xl border border-borda bg-superficie p-6 lg:col-span-5">
                <h2 className="font-editorial text-xl font-semibold text-texto-principal">
                    Pré-visualização
                </h2>
                <p className="mt-1 text-sm text-texto-secundario">
                    {obraSelecionada?.titulo}
                </p>

                <div className="mt-6 grid grid-cols-2 gap-4">
                    <div>
                        <p className="mb-2 text-xs font-medium text-texto-suave">
                            Capa atual
                        </p>
                        <div className="aspect-[2/3] overflow-hidden rounded-lg border border-borda bg-superficie-elevada">
                            {obraSelecionada?.urlCapa ? (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img
                                    src={obraSelecionada.urlCapa}
                                    alt="Capa atual"
                                    className="h-full w-full object-cover"
                                />
                            ) : (
                                <div className="flex h-full items-center justify-center p-3 text-center text-xs text-texto-suave">
                                    Sem capa no banco
                                </div>
                            )}
                        </div>
                    </div>

                    <div>
                        <p className="mb-2 text-xs font-medium text-acento">
                            Nova capa
                        </p>
                        <button
                            type="button"
                            onClick={() => inputCapaRef.current?.click()}
                            className="aspect-[2/3] w-full cursor-pointer overflow-hidden rounded-lg border border-dashed border-borda bg-superficie-elevada transition hover:border-marca"
                        >
                            {previewNovaCapa ? (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img
                                    src={previewNovaCapa}
                                    alt="Nova capa"
                                    className="h-full w-full object-cover"
                                />
                            ) : (
                                <div className="flex h-full flex-col items-center justify-center gap-1 p-3 text-center text-xs text-texto-suave">
                                    <span className="text-lg text-marca">＋</span>
                                    <span>Escolher imagem</span>
                                </div>
                            )}
                        </button>
                    </div>
                </div>
            </aside>
        </form>
    );
}
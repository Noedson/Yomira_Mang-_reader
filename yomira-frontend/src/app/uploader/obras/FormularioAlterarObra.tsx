"use client";

import { useActionState, useRef, useState } from "react";
import Link from "next/link";
import {
    acaoAlterarObra,
    type EstadoAlteracaoObra,
} from "@/infraestrutura/catalogo/acoesUploader";
import type {
    GeneroResumo,
    ObraResumo,
} from "@/infraestrutura/catalogo/catalogoApi";

interface PropriedadesAlterarObra {
    obras: ObraResumo[];
    obraInicialId?: string,
    generosCatalogo: GeneroResumo[];
    ehModeracaoOuAcima: boolean;
}

const estadoInicial: EstadoAlteracaoObra = {};

export function FormularioAlterarObra({
    obras,
    obraInicialId,
    generosCatalogo,
    ehModeracaoOuAcima,
}: PropriedadesAlterarObra) {
    const [estado, executar, carregando] = useActionState(
        acaoAlterarObra,
        estadoInicial,
    );

    const primeira = obras.find((o) => o.id === obraInicialId) ?? obras[0];
    const [obraId, setObraId] = useState(primeira?.id ?? "");
    const [titulo, setTitulo] = useState(primeira?.titulo ?? "");
    const [autor, setAutor] = useState(primeira?.autor ?? "");
    const [artista, setArtista] = useState(primeira?.artista ?? "");
    const [tipo, setTipo] = useState<ObraResumo["tipo"]>(
        primeira?.tipo ?? "MANGA",
    );
    const [status, setStatus] = useState<ObraResumo["status"]>(
        primeira?.status ?? "EM_LANCAMENTO",
    );
    const [sinopse, setSinopse] = useState(primeira?.sinopse ?? "");
    const [generosSelecionados, setGenerosSelecionados] = useState<string[]>(
        primeira?.generos.map((g) => g.id) ?? [],
    );
    const [previewNovaCapa, setPreviewNovaCapa] = useState<string | null>(null);
    const inputCapaRef = useRef<HTMLInputElement>(null);

    function aoSelecionarObra(novoId: string) {
        setObraId(novoId);
        setPreviewNovaCapa(null);
        if (inputCapaRef.current) inputCapaRef.current.value = "";

        const alvo = obras.find((o) => o.id === novoId);
        if (!alvo) return;

        setTitulo(alvo.titulo);
        setAutor(alvo.autor ?? "");
        setArtista(alvo.artista ?? "");
        setTipo(alvo.tipo);
        setStatus(alvo.status);
        setSinopse(alvo.sinopse ?? "");
        setGenerosSelecionados(alvo.generos.map((g) => g.id));
    }

    function aoSelecionarNovaCapa(e: React.ChangeEvent<HTMLInputElement>) {
        const arquivo = e.target.files?.[0];
        if (!arquivo) {
            setPreviewNovaCapa(null);
            return;
        }
        setPreviewNovaCapa(URL.createObjectURL(arquivo));
    }

    function alternarGenero(idGenero: string) {
        setGenerosSelecionados((atual) =>
            atual.includes(idGenero)
                ? atual.filter((id) => id !== idGenero)
                : [...atual, idGenero],
        );
    }

    if (obras.length === 0) {
        return (
            <div className="rounded-2xl border border-borda bg-superficie p-8 text-center text-sm text-texto-secundario">
                Nenhuma obra cadastrada no catálogo no momento.
            </div>
        );
    }

    const obraAtual = obras.find((o) => o.id === obraId) ?? primeira;

    return (
        <form action={executar} className="grid gap-6 lg:grid-cols-12">
            {/* Coluna Esquerda: Seleção + Campos + Input de Capa */}
            <div className="space-y-5 rounded-2xl border border-borda bg-superficie p-6 lg:col-span-7">
                <div>
                    <label className="block text-xs font-medium text-texto-secundario">
                        Selecione a obra *
                    </label>
                    <select
                        name="obraId"
                        required
                        value={obraId}
                        onChange={(e) => aoSelecionarObra(e.target.value)}
                        className="mt-1.5 w-full rounded-lg border border-borda bg-fundo px-3.5 py-2.5 text-sm text-texto-principal focus:border-marca focus:outline-none"
                    >
                        {obras.map((obra) => (
                            <option key={obra.id} value={obra.id}>
                                {obra.titulo} — {!obra.ativa ? "Desativada" : obra.urlCapa ? "Com capa" : "Sem capa"}
                            </option>
                        ))}
                    </select>
                </div>

                {ehModeracaoOuAcima && (
                    <>
                        <div>
                            <label className="block text-xs font-medium text-texto-secundario">
                                Título *
                            </label>
                            <input
                                name="titulo"
                                type="text"
                                required
                                maxLength={150}
                                value={titulo}
                                onChange={(e) => setTitulo(e.target.value)}
                                className="mt-1.5 w-full rounded-lg border border-borda bg-fundo px-3.5 py-2.5 text-sm text-texto-principal focus:border-marca focus:outline-none"
                            />
                        </div>

                        <div className="grid gap-4 sm:grid-cols-2">
                            <div>
                                <label className="block text-xs font-medium text-texto-secundario">
                                    Autor
                                </label>
                                <input
                                    name="autor"
                                    type="text"
                                    maxLength={100}
                                    value={autor}
                                    onChange={(e) => setAutor(e.target.value)}
                                    className="mt-1.5 w-full rounded-lg border border-borda bg-fundo px-3.5 py-2.5 text-sm text-texto-principal focus:border-marca focus:outline-none"
                                />
                            </div>

                            <div>
                                <label className="block text-xs font-medium text-texto-secundario">
                                    Artista
                                </label>
                                <input
                                    name="artista"
                                    type="text"
                                    maxLength={100}
                                    value={artista}
                                    onChange={(e) => setArtista(e.target.value)}
                                    className="mt-1.5 w-full rounded-lg border border-borda bg-fundo px-3.5 py-2.5 text-sm text-texto-principal focus:border-marca focus:outline-none"
                                />
                            </div>
                        </div>

                        <div className="grid gap-4 sm:grid-cols-2">
                            <div>
                                <label className="block text-xs font-medium text-texto-secundario">
                                    Tipo
                                </label>
                                <select
                                    name="tipo"
                                    value={tipo}
                                    onChange={(e) =>
                                        setTipo(e.target.value as ObraResumo["tipo"])
                                    }
                                    className="mt-1.5 w-full rounded-lg border border-borda bg-fundo px-3.5 py-2.5 text-sm text-texto-principal focus:border-marca focus:outline-none"
                                >
                                    <option value="MANGA">Mangá</option>
                                    <option value="MANHWA">Manhwa</option>
                                    <option value="MANHUA">Manhua</option>
                                    <option value="WEBTOON">Webtoon</option>
                                </select>
                            </div>

                            <div>
                                <label className="block text-xs font-medium text-texto-secundario">
                                    Status de publicação
                                </label>
                                <select
                                    name="status"
                                    value={status}
                                    onChange={(e) =>
                                        setStatus(e.target.value as ObraResumo["status"])
                                    }
                                    className="mt-1.5 w-full rounded-lg border border-borda bg-fundo px-3.5 py-2.5 text-sm text-texto-principal focus:border-marca focus:outline-none"
                                >
                                    <option value="EM_LANCAMENTO">Em lançamento</option>
                                    <option value="HIATO">Em hiato</option>
                                    <option value="FINALIZADA">Finalizada</option>
                                    <option value="CANCELADA">Cancelada</option>
                                </select>
                            </div>
                        </div>

                        <div>
                            <label className="block text-xs font-medium text-texto-secundario">
                                Sinopse
                            </label>
                            <textarea
                                name="sinopse"
                                rows={4}
                                maxLength={2000}
                                value={sinopse}
                                onChange={(e) => setSinopse(e.target.value)}
                                className="mt-1.5 w-full rounded-lg border border-borda bg-fundo px-3.5 py-2.5 text-sm text-texto-principal focus:border-marca focus:outline-none"
                            />
                            <p className="mt-1 text-right text-[11px] text-texto-suave">
                                {sinopse.length}/2000
                            </p>
                        </div>

                        {generosCatalogo.length > 0 && (
                            <div>
                                <p className="block text-xs font-medium text-texto-secundario">
                                    Gêneros vinculados
                                </p>
                                <div className="mt-2 flex flex-wrap gap-2">
                                    {generosCatalogo.map((g) => {
                                        const marcado = generosSelecionados.includes(g.id);
                                        return (
                                            <label
                                                key={g.id}
                                                className={`cursor-pointer rounded-full border px-3 py-1 text-xs font-medium transition ${marcado
                                                    ? "border-marca bg-marca-suave text-texto-principal"
                                                    : "border-borda bg-fundo text-texto-secundario hover:border-marca/60"
                                                    }`}
                                            >
                                                <input
                                                    type="checkbox"
                                                    name="generosIds"
                                                    value={g.id}
                                                    checked={marcado}
                                                    onChange={() => alternarGenero(g.id)}
                                                    className="sr-only"
                                                />
                                                {g.nome}
                                            </label>
                                        );
                                    })}
                                </div>
                            </div>
                        )}
                    </>
                )}

                <div>
                    <label className="block text-xs font-medium text-texto-secundario">
                        {ehModeracaoOuAcima
                            ? "Nova imagem da capa (PNG, JPEG ou WebP — opcional)"
                            : "Arquivo da capa (PNG, JPEG ou WebP — máx. 5 MB) *"}
                    </label>
                    <input
                        ref={inputCapaRef}
                        name="capa"
                        type="file"
                        required={!ehModeracaoOuAcima}
                        accept="image/png,image/jpeg,image/webp"
                        onChange={aoSelecionarNovaCapa}
                        className="mt-1.5 block w-full cursor-pointer rounded-lg border border-dashed border-borda bg-fundo p-3 text-sm text-texto-secundario file:mr-4 file:rounded-full file:border-0 file:bg-marca-suave file:px-4 file:py-1.5 file:text-xs file:font-semibold file:text-marca-hover hover:border-marca"
                    />
                </div>

                {estado.erro && (
                    <p className="rounded-lg border border-perigo/40 bg-perigo/10 px-4 py-2.5 text-sm text-perigo">
                        {estado.erro}
                    </p>
                )}

                {estado.sucesso && (
                    <div className="flex items-center justify-between rounded-lg border border-sucesso/40 bg-sucesso/10 px-4 py-2.5 text-sm text-sucesso">
                        <span>{estado.sucesso}</span>
                        <Link
                            href={`/obras/${obraId}`}
                            className="font-semibold underline"
                        >
                            Ver página da obra →
                        </Link>
                    </div>
                )}

                <button
                    type="submit"
                    disabled={carregando}
                    className="w-full rounded-lg bg-marca px-5 py-3 text-sm font-semibold text-texto-principal transition hover:bg-marca-hover disabled:opacity-60"
                >
                    {carregando
                        ? "Salvando no Yomira..."
                        : ehModeracaoOuAcima
                            ? "Salvar alterações da obra"
                            : "Salvar capa da obra"}
                </button>
            </div>

            {/* Coluna Direita: Resumo da Obra + Capa Atual vs Nova Capa */}
            <aside className="rounded-2xl border border-borda bg-superficie p-6 lg:col-span-5 lg:self-start">
                <h2 className="font-editorial text-xl font-semibold text-texto-principal">
                    Resumo da obra
                </h2>
                <p className="mt-1 text-sm text-texto-secundario">
                    Confira como sua obra será exibida na plataforma.
                </p>

                {/* Comparação Lado a Lado: Capa Atual vs Nova Capa */}
                <div className="mt-5 grid grid-cols-2 gap-4">
                    <div>
                        <p className="mb-2 text-xs font-medium text-texto-suave">
                            Capa atual
                        </p>
                        <div className="aspect-[2/3] overflow-hidden rounded-lg border border-borda bg-superficie-elevada">
                            {obraAtual?.urlCapa ? (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img
                                    src={obraAtual.urlCapa}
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
                        <p className="mb-2 text-xs font-medium text-acento-ciano">
                            Nova capa
                        </p>
                        <button
                            type="button"
                            onClick={() => inputCapaRef.current?.click()}
                            className="aspect-[2/3] w-full cursor-pointer overflow-hidden rounded-lg border border-dashed border-borda bg-superficie-elevada transition hover:border-marca"
                            title="Clique para escolher uma nova capa"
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

                {/* Metadados e Sinopse em Tempo Real */}
                <div className="mt-5 border-t border-borda-sutil pt-4">
                    <h3 className="font-editorial text-xl font-semibold text-texto-principal">
                        {titulo || "Título da obra"}
                    </h3>
                    <div className="mt-2 flex flex-wrap gap-2">
                        <span className="rounded-full border border-borda bg-fundo px-2.5 py-0.5 text-xs text-texto-secundario">
                            {tipo}
                        </span>
                        <span className="rounded-full bg-sucesso/15 px-2.5 py-0.5 text-xs font-medium text-sucesso">
                            ● {status.replace("_", " ")}
                        </span>
                    </div>

                    <h4 className="mt-5 text-xs font-semibold uppercase tracking-wider text-texto-suave">
                        Sinopse
                    </h4>
                    <p className="mt-2 line-clamp-6 text-sm leading-6 text-texto-secundario">
                        {sinopse || "A sinopse da sua obra aparecerá aqui..."}
                    </p>
                </div>
            </aside>
        </form>
    );
}
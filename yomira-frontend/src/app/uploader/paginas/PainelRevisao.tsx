"use client";

import { useRef, useState, useTransition } from "react";
import Link from "next/link";
import {
    acaoAdicionarPaginaModeracao,
    acaoCarregarOrdensCapituloModeracao,
    acaoListarCapitulosModeracao,
    acaoRemoverPaginasModeracao,
    acaoSubstituirLotePaginasModeracao,
    acaoSubstituirPaginaIndividualModeracao,
} from "@/infraestrutura/catalogo/acoesUploader";
import type {
    CapituloResumo,
    ObraResumo,
} from "@/infraestrutura/catalogo/catalogoApi";

interface PropriedadesPainelRevisao {
    obras: ObraResumo[];
    obraInicialId?: string;
    capitulosIniciais: CapituloResumo[];
    ordensIniciais: number[];
    exigeMotivo: boolean;
}

export function PainelRevisaoPaginas({
    obras,
    obraInicialId,
    capitulosIniciais,
    ordensIniciais,
    exigeMotivo,
}: PropriedadesPainelRevisao) {
    const [obraId, setObraId] = useState(obraInicialId ?? obras[0]?.id ?? "");
    const [capitulos, setCapitulos] =
        useState<CapituloResumo[]>(capitulosIniciais);
    const [capituloId, setCapituloId] = useState(capitulosIniciais[0]?.id ?? "");
    const [ordens, setOrdens] = useState<number[]>(ordensIniciais);

    // Modo de visualização: cascata de leitura (grande) ou grade compacta
    const [modoLeitura, setModoLeitura] = useState<"cascata" | "grade">(
        "cascata",
    );

    // Estado para troca de 1 página específica
    const [ordemEmEdicao, setOrdemEmEdicao] = useState<number | null>(null);
    const [arquivoIndividual, setArquivoIndividual] = useState<File | null>(null);

    // Estado para regravação integral do capítulo (lote)
    const [abrirSubstituicaoLote, setAbrirSubstituicaoLote] = useState(false);
    const [arquivosLote, setArquivosLote] = useState<File[]>([]);
    const inputLoteRef = useRef<HTMLInputElement>(null);

    // Estado para adicionar 1 ou mais páginas em posição específica
    const [abrirAdicionarPagina, setAbrirAdicionarPagina] = useState(false);
    const [arquivosNovasPaginas, setArquivosNovasPaginas] = useState<File[]>([]);
    const [posicaoNovaPagina, setPosicaoNovaPagina] = useState("");

    // Estado para remoção de 1 ou mais páginas selecionadas
    const [ordemEmRemocao, setOrdemEmRemocao] = useState<number | null>(null);
    const [ordensSelecionadas, setOrdensSelecionadas] = useState<number[]>([]);

    const [motivo, setMotivo] = useState("");
    const [versaoMidia, setVersaoMidia] = useState(0);
    const [mensagemErro, setMensagemErro] = useState<string | null>(null);
    const [mensagemSucesso, setMensagemSucesso] = useState<string | null>(null);

    const [carregandoDados, iniciarTransicaoDados] = useTransition();
    const [enviandoAcao, iniciarTransicaoEnvio] = useTransition();

    function aoTrocarObra(novoObraId: string) {
        setObraId(novoObraId);
        setOrdemEmEdicao(null);
        setOrdemEmRemocao(null);
        setOrdensSelecionadas([]);
        setAbrirSubstituicaoLote(false);
        setAbrirAdicionarPagina(false);
        setMensagemErro(null);
        setMensagemSucesso(null);

        iniciarTransicaoDados(async () => {
            const listaCaps = await acaoListarCapitulosModeracao(novoObraId);
            setCapitulos(listaCaps);
            const primeiroCapId = listaCaps[0]?.id ?? "";
            setCapituloId(primeiroCapId);

            if (primeiroCapId) {
                const novasOrdens =
                    await acaoCarregarOrdensCapituloModeracao(primeiroCapId);
                setOrdens(novasOrdens);
            } else {
                setOrdens([]);
            }
        });
    }

    function aoTrocarCapitulo(novoCapId: string) {
        setCapituloId(novoCapId);
        setOrdemEmEdicao(null);
        setOrdemEmRemocao(null);
        setOrdensSelecionadas([]);
        setAbrirSubstituicaoLote(false);
        setAbrirAdicionarPagina(false);
        setMensagemErro(null);
        setMensagemSucesso(null);

        iniciarTransicaoDados(async () => {
            if (!novoCapId) {
                setOrdens([]);
                return;
            }
            const novasOrdens = await acaoCarregarOrdensCapituloModeracao(novoCapId);
            setOrdens(novasOrdens);
        });
    }

    function aoSelecionarArquivosLote(e: React.ChangeEvent<HTMLInputElement>) {
        const selecionados = Array.from(e.target.files ?? []);
        selecionados.sort((a, b) =>
            a.name.localeCompare(b.name, undefined, {
                numeric: true,
                sensitivity: "base",
            }),
        );
        setArquivosLote(selecionados);
    }

    function enviarSubstituicaoIndividual(e: React.FormEvent<HTMLFormElement>) {
        e.preventDefault();
        if (ordemEmEdicao === null || !arquivoIndividual) return;

        setMensagemErro(null);
        setMensagemSucesso(null);

        const formData = new FormData();
        formData.set("capituloId", capituloId);
        formData.set("ordem", String(ordemEmEdicao));
        formData.set("motivo", motivo);
        formData.set("arquivo", arquivoIndividual);

        iniciarTransicaoEnvio(async () => {
            const resultado = await acaoSubstituirPaginaIndividualModeracao(formData);
            if (resultado.erro) {
                setMensagemErro(resultado.erro);
                return;
            }
            if (resultado.novasOrdens) {
                setOrdens(resultado.novasOrdens);
            }
            setVersaoMidia((v) => v + 1);
            setOrdemEmEdicao(null);
            setArquivoIndividual(null);
            setMotivo("");
            setMensagemSucesso(resultado.sucesso ?? "Página substituída com sucesso!");
        });
    }

    function enviarSubstituicaoLote(e: React.FormEvent<HTMLFormElement>) {
        e.preventDefault();
        setMensagemErro(null);
        setMensagemSucesso(null);

        const formData = new FormData();
        formData.set("capituloId", capituloId);
        formData.set("motivo", motivo);
        for (const arq of arquivosLote) {
            formData.append("paginas", arq);
        }

        iniciarTransicaoEnvio(async () => {
            const resultado = await acaoSubstituirLotePaginasModeracao(formData);
            if (resultado.erro) {
                setMensagemErro(resultado.erro);
                return;
            }
            if (resultado.novasOrdens) {
                setOrdens(resultado.novasOrdens);
            }
            setVersaoMidia((v) => v + 1);
            setAbrirSubstituicaoLote(false);
            setArquivosLote([]);
            setMotivo("");
            setMensagemSucesso(
                resultado.sucesso ?? "Capítulo regravado com sucesso!",
            );
        });
    }

    function aoSelecionarArquivosAdicao(e: React.ChangeEvent<HTMLInputElement>) {
        const selecionados = Array.from(e.target.files ?? []);
        selecionados.sort((a, b) =>
            a.name.localeCompare(b.name, undefined, {
                numeric: true,
                sensitivity: "base",
            }),
        );
        setArquivosNovasPaginas(selecionados);
    }

    function alternarSelecaoPagina(ordem: number) {
        setOrdensSelecionadas((atual) =>
            atual.includes(ordem)
                ? atual.filter((o) => o !== ordem)
                : [...atual, ordem].sort((a, b) => a - b),
        );
    }

    function enviarAdicaoPagina(e: React.FormEvent<HTMLFormElement>) {
        e.preventDefault();
        if (arquivosNovasPaginas.length === 0) return;

        setMensagemErro(null);
        setMensagemSucesso(null);

        const formData = new FormData();
        formData.set("capituloId", capituloId);
        for (const arq of arquivosNovasPaginas) {
            formData.append("arquivos", arq);
        }
        if (posicaoNovaPagina.trim()) {
            formData.set("posicao", posicaoNovaPagina.trim());
        }
        formData.set("motivo", motivo);

        iniciarTransicaoEnvio(async () => {
            const resultado = await acaoAdicionarPaginaModeracao(formData);
            if (resultado.erro) {
                setMensagemErro(resultado.erro);
                return;
            }
            if (resultado.novasOrdens) {
                setOrdens(resultado.novasOrdens);
            }
            setVersaoMidia((v) => v + 1);
            setAbrirAdicionarPagina(false);
            setArquivosNovasPaginas([]);
            setPosicaoNovaPagina("");
            setMotivo("");
            setMensagemSucesso(resultado.sucesso ?? "Página(s) adicionada(s) com sucesso!");
        });
    }

    function enviarRemocaoPagina(e: React.FormEvent<HTMLFormElement>) {
        e.preventDefault();
        if (ordemEmRemocao === null) return;
        dispararRemocaoOrdens([ordemEmRemocao]);
    }

    function enviarRemocaoSelecionadas(e: React.FormEvent<HTMLFormElement>) {
        e.preventDefault();
        if (ordensSelecionadas.length === 0) return;
        dispararRemocaoOrdens(ordensSelecionadas);
    }

    function dispararRemocaoOrdens(ordensAlvo: number[]) {
        setMensagemErro(null);
        setMensagemSucesso(null);

        const formData = new FormData();
        formData.set("capituloId", capituloId);
        for (const ord of ordensAlvo) {
            formData.append("ordens", String(ord));
        }
        formData.set("motivo", motivo);

        iniciarTransicaoEnvio(async () => {
            const resultado = await acaoRemoverPaginasModeracao(formData);
            if (resultado.erro) {
                setMensagemErro(resultado.erro);
                return;
            }
            if (resultado.novasOrdens) {
                setOrdens(resultado.novasOrdens);
            }
            setVersaoMidia((v) => v + 1);
            setOrdemEmRemocao(null);
            setOrdensSelecionadas([]);
            setMotivo("");
            setMensagemSucesso(resultado.sucesso ?? "Página(s) removida(s) com sucesso!");
        });
    }

    if (obras.length === 0) {
        return (
            <div className="rounded-2xl border border-borda bg-superficie p-8 text-center text-sm text-texto-secundario">
                Nenhuma obra cadastrada na plataforma ainda.
            </div>
        );
    }

    return (
        <div className="space-y-6">
            {/* Barra Superior de Seleção (Obra + Capítulo + Modo de Leitura) */}
            <div className="rounded-2xl border border-borda bg-superficie p-6">
                <div className="grid gap-4 md:grid-cols-12 md:items-end">
                    <div className="md:col-span-5">
                        <label className="block text-xs font-medium text-texto-secundario">
                            Obra sob inspeção
                        </label>
                        <select
                            value={obraId}
                            onChange={(e) => aoTrocarObra(e.target.value)}
                            disabled={carregandoDados || enviandoAcao}
                            className="mt-1.5 w-full rounded-lg border border-borda bg-fundo px-3.5 py-2.5 text-sm text-texto-principal focus:border-marca focus:outline-none"
                        >
                            {obras.map((obra) => (
                                <option key={obra.id} value={obra.id}>
                                    {obra.titulo} ({obra.tipo})
                                </option>
                            ))}
                        </select>
                    </div>

                    <div className="md:col-span-4">
                        <label className="block text-xs font-medium text-texto-secundario">
                            Capítulo publicado
                        </label>
                        <select
                            value={capituloId}
                            onChange={(e) => aoTrocarCapitulo(e.target.value)}
                            disabled={
                                carregandoDados || enviandoAcao || capitulos.length === 0
                            }
                            className="mt-1.5 w-full rounded-lg border border-borda bg-fundo px-3.5 py-2.5 text-sm text-texto-principal focus:border-marca focus:outline-none"
                        >
                            {capitulos.length === 0 ? (
                                <option value="">Sem capítulos publicados</option>
                            ) : (
                                capitulos.map((cap) => (
                                    <option key={cap.id} value={cap.id}>
                                        Cap. {cap.numero}
                                        {cap.titulo ? ` — ${cap.titulo}` : ""}
                                    </option>
                                ))
                            )}
                        </select>
                    </div>

                    <div className="flex gap-2 md:col-span-3">
                        <button
                            type="button"
                            onClick={() => setModoLeitura("cascata")}
                            className={`flex-1 rounded-lg border px-3 py-2.5 text-xs font-semibold transition ${modoLeitura === "cascata"
                                ? "border-marca bg-marca-suave text-texto-principal"
                                : "border-borda bg-fundo text-texto-secundario hover:text-texto-principal"
                                }`}
                        >
                            Leitura vertical
                        </button>
                        <button
                            type="button"
                            onClick={() => setModoLeitura("grade")}
                            className={`flex-1 rounded-lg border px-3 py-2.5 text-xs font-semibold transition ${modoLeitura === "grade"
                                ? "border-marca bg-marca-suave text-texto-principal"
                                : "border-borda bg-fundo text-texto-secundario hover:text-texto-principal"
                                }`}
                        >
                            Grade
                        </button>
                    </div>
                </div>

                {capituloId && (
                    <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-borda-sutil pt-4">
                        <p className="text-xs text-texto-suave">
                            Total atual:{" "}
                            <strong className="text-texto-principal">
                                {ordens.length} página(s)
                            </strong>{" "}
                            • Toda substituição gera registro imutável na auditoria
                            administrativa.
                        </p>

                        <div className="flex items-center gap-3">
                            <Link
                                href={`/ler/${capituloId}`}
                                className="text-xs font-medium text-acento-ciano hover:underline"
                            >
                                Abrir no leitor público →
                            </Link>
                            <button
                                type="button"
                                onClick={() => {
                                    setAbrirAdicionarPagina((v) => !v);
                                    setAbrirSubstituicaoLote(false);
                                    setOrdemEmEdicao(null);
                                    setOrdemEmRemocao(null);
                                }}
                                className="rounded-lg border border-acento-ciano/50 bg-acento-ciano/10 px-3.5 py-1.5 text-xs font-semibold text-acento-ciano transition hover:bg-acento-ciano/20"
                            >
                                {abrirAdicionarPagina
                                    ? "Cancelar adição"
                                    : "+ Adicionar página"}
                            </button>
                            <button
                                type="button"
                                onClick={() => {
                                    setAbrirSubstituicaoLote((v) => !v);
                                    setAbrirAdicionarPagina(false);
                                    setOrdemEmEdicao(null);
                                    setOrdemEmRemocao(null);
                                }}
                                className="rounded-lg border border-alerta/50 bg-alerta/10 px-3.5 py-1.5 text-xs font-semibold text-alerta transition hover:bg-alerta/20"
                            >
                                {abrirSubstituicaoLote
                                    ? "Cancelar regravação em lote"
                                    : "↻ Substituir capítulo inteiro"}
                            </button>
                        </div>
                    </div>
                )}
            </div>

            {/* Alertas de Feedback */}
            {mensagemErro && (
                <p className="rounded-xl border border-perigo/40 bg-perigo/10 px-4 py-3 text-sm text-perigo">
                    {mensagemErro}
                </p>
            )}
            {mensagemSucesso && (
                <p className="rounded-xl border border-sucesso/40 bg-sucesso/10 px-4 py-3 text-sm text-sucesso">
                    {mensagemSucesso}
                </p>
            )}

            {/* Formulário Expansível: Regravação Integral do Capítulo */}
            {abrirSubstituicaoLote && capituloId && (
                <form
                    onSubmit={enviarSubstituicaoLote}
                    className="space-y-4 rounded-2xl border border-alerta/40 bg-superficie p-6"
                >
                    <div>
                        <h2 className="font-editorial text-lg font-semibold text-alerta">
                            Substituição integral de todas as páginas
                        </h2>
                        <p className="mt-1 text-xs text-texto-secundario">
                            As {ordens.length} página(s) antigas serão apagadas do MinIO e
                            substituídas pelo novo pacote ordenado abaixo.
                        </p>
                    </div>

                    <div className="grid gap-4 sm:grid-cols-2">
                        <div>
                            <label className="block text-xs font-medium text-texto-secundario">
                                Novas páginas do capítulo (PNG, JPEG, WebP) *
                            </label>
                            <input
                                ref={inputLoteRef}
                                type="file"
                                multiple
                                required
                                accept="image/png,image/jpeg,image/webp"
                                onChange={aoSelecionarArquivosLote}
                                className="mt-1.5 block w-full cursor-pointer rounded-lg border border-dashed border-borda bg-fundo p-2.5 text-xs text-texto-secundario file:mr-3 file:rounded-full file:border-0 file:bg-marca-suave file:px-3 file:py-1 file:font-semibold file:text-marca-hover"
                            />
                            {arquivosLote.length > 0 && (
                                <p className="mt-1 text-xs text-acento-ciano">
                                    {arquivosLote.length} novo(s) arquivo(s) ordenado(s)
                                    automaticamente.
                                </p>
                            )}
                        </div>

                        <div>
                            <label className="block text-xs font-medium text-texto-secundario">
                                Motivo para auditoria forense{" "}
                                {exigeMotivo ? "*" : "(opcional para Administração)"}
                            </label>
                            <input
                                type="text"
                                required={exigeMotivo}
                                value={motivo}
                                onChange={(e) => setMotivo(e.target.value)}
                                placeholder="Ex: Páginas enviadas na ordem invertida pelo uploader"
                                className="mt-1.5 w-full rounded-lg border border-borda bg-fundo px-3.5 py-2.5 text-sm text-texto-principal placeholder:text-texto-suave focus:border-marca focus:outline-none"
                            />
                        </div>
                    </div>

                    <button
                        type="submit"
                        disabled={enviandoAcao || arquivosLote.length === 0}
                        className="rounded-lg bg-marca px-5 py-2.5 text-xs font-semibold text-texto-principal transition hover:bg-marca-hover disabled:opacity-50"
                    >
                        {enviandoAcao
                            ? "Regravando capítulo e auditando..."
                            : `Confirmar regravação (${arquivosLote.length} pág.)`}
                    </button>
                </form>
            )}

            {/* Formulário Expansível: Adicionar 1 ou Mais Páginas */}
            {abrirAdicionarPagina && capituloId && (
                <form
                    onSubmit={enviarAdicaoPagina}
                    className="space-y-4 rounded-2xl border border-acento-ciano/40 bg-superficie p-6"
                >
                    <div>
                        <h2 className="font-editorial text-lg font-semibold text-acento-ciano">
                            Adicionar página(s) ao capítulo
                        </h2>
                        <p className="mt-1 text-xs text-texto-secundario">
                            Selecione 1 ou mais imagens. Deixe a posição em branco para adicionar no final (pág. #{ordens.length + 1}), ou informe uma posição inicial entre 1 e {ordens.length + 1}.
                        </p>
                    </div>

                    <div className="grid gap-4 sm:grid-cols-3">
                        <div>
                            <label className="block text-xs font-medium text-texto-secundario">
                                Imagens (PNG, JPEG, WebP) *
                            </label>
                            <input
                                type="file"
                                multiple
                                required
                                accept="image/png,image/jpeg,image/webp"
                                onChange={aoSelecionarArquivosAdicao}
                                className="mt-1.5 block w-full cursor-pointer rounded-lg border border-borda bg-fundo p-2 text-xs text-texto-secundario file:mr-3 file:rounded-full file:border-0 file:bg-marca-suave file:px-3 file:py-1 file:font-semibold file:text-marca-hover"
                            />
                            {arquivosNovasPaginas.length > 0 && (
                                <p className="mt-1 text-xs text-acento-ciano">
                                    {arquivosNovasPaginas.length} arquivo(s) ordenado(s) automaticamente.
                                </p>
                            )}
                        </div>

                        <div>
                            <label className="block text-xs font-medium text-texto-secundario">
                                Posição inicial (opcional: 1 a {ordens.length + 1})
                            </label>
                            <input
                                type="number"
                                min={1}
                                max={ordens.length + 1}
                                value={posicaoNovaPagina}
                                onChange={(e) => setPosicaoNovaPagina(e.target.value)}
                                placeholder={`Final (#${ordens.length + 1})`}
                                className="mt-1.5 w-full rounded-lg border border-borda bg-fundo px-3.5 py-2.5 text-sm text-texto-principal placeholder:text-texto-suave focus:border-marca focus:outline-none"
                            />
                        </div>

                        <div>
                            <label className="block text-xs font-medium text-texto-secundario">
                                Motivo {exigeMotivo ? "*" : "(opcional)"}
                            </label>
                            <input
                                type="text"
                                required={exigeMotivo}
                                value={motivo}
                                onChange={(e) => setMotivo(e.target.value)}
                                placeholder="Ex: Páginas faltantes no upload inicial"
                                className="mt-1.5 w-full rounded-lg border border-borda bg-fundo px-3.5 py-2.5 text-sm text-texto-principal placeholder:text-texto-suave focus:border-marca focus:outline-none"
                            />
                        </div>
                    </div>

                    <button
                        type="submit"
                        disabled={enviandoAcao || arquivosNovasPaginas.length === 0}
                        className="rounded-lg bg-marca px-5 py-2.5 text-xs font-semibold text-texto-principal transition hover:bg-marca-hover disabled:opacity-50"
                    >
                        {enviandoAcao
                            ? "Enviando página(s)..."
                            : `Confirmar adição (${arquivosNovasPaginas.length} pág.)`}
                    </button>
                </form>
            )}

            {/* Barra de Remoção em Lote (quando há páginas marcadas) */}
            {ordensSelecionadas.length > 0 && capituloId && (
                <form
                    onSubmit={enviarRemocaoSelecionadas}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-perigo/50 bg-perigo/10 p-4"
                >
                    <div className="text-xs text-perigo">
                        <strong>{ordensSelecionadas.length} página(s) selecionada(s):</strong>{" "}
                        {ordensSelecionadas.map((o) => `#${o}`).join(", ")}
                    </div>

                    <div className="flex flex-1 flex-wrap items-center justify-end gap-2">
                        <input
                            type="text"
                            required={exigeMotivo}
                            value={motivo}
                            onChange={(e) => setMotivo(e.target.value)}
                            placeholder={exigeMotivo ? "Motivo obrigatório para auditoria *" : "Motivo (opcional)"}
                            className="min-w-52 rounded-lg border border-borda bg-fundo px-3 py-1.5 text-xs text-texto-principal placeholder:text-texto-suave focus:border-perigo focus:outline-none"
                        />
                        <button
                            type="button"
                            onClick={() => setOrdensSelecionadas([])}
                            className="rounded-lg border border-borda px-3 py-1.5 text-xs text-texto-secundario hover:text-texto-principal"
                        >
                            Limpar seleção
                        </button>
                        <button
                            type="submit"
                            disabled={enviandoAcao || ordensSelecionadas.length >= ordens.length}
                            title={
                                ordensSelecionadas.length >= ordens.length
                                    ? "Mantenha pelo menos 1 página no capítulo"
                                    : "Remover páginas selecionadas"
                            }
                            className="rounded-lg bg-perigo px-4 py-1.5 text-xs font-semibold text-texto-principal transition hover:opacity-90 disabled:opacity-50"
                        >
                            {enviandoAcao
                                ? "Removendo..."
                                : `Remover selecionadas (${ordensSelecionadas.length})`}
                        </button>
                    </div>
                </form>
            )}

            {/* Leitor / Inspetor Visual de Páginas */}
            {carregandoDados ? (
                <div className="rounded-2xl border border-borda bg-superficie p-12 text-center text-sm text-texto-suave">
                    Carregando páginas do capítulo para inspeção...
                </div>
            ) : !capituloId || ordens.length === 0 ? (
                <div className="rounded-2xl border border-borda bg-superficie p-10 text-center text-sm text-texto-secundario">
                    Selecione um capítulo com páginas publicadas para iniciar a leitura da
                    moderação.
                </div>
            ) : (
                <div
                    className={
                        modoLeitura === "cascata"
                            ? "mx-auto max-w-3xl space-y-6"
                            : "grid gap-5 sm:grid-cols-2 lg:grid-cols-3"
                    }
                >
                    {ordens.map((ordem) => {
                        const estaEditandoEsta = ordemEmEdicao === ordem;

                        return (
                            <article
                                key={ordem}
                                className="overflow-hidden rounded-2xl border border-borda bg-superficie shadow-lg"
                            >
                                {/* Barra de Controle de Cada Página */}
                                <header className="flex items-center justify-between border-b border-borda-sutil bg-superficie-elevada px-4 py-2.5">
                                    <label className="flex cursor-pointer items-center gap-2 text-xs font-bold tracking-wider uppercase text-acento-ciano">
                                        <input
                                            type="checkbox"
                                            checked={ordensSelecionadas.includes(ordem)}
                                            onChange={() => alternarSelecaoPagina(ordem)}
                                            className="h-3.5 w-3.5 accent-perigo"
                                        />
                                        Página #{ordem}
                                    </label>

                                    <div className="flex items-center gap-2">
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setAbrirSubstituicaoLote(false);
                                                setAbrirAdicionarPagina(false);
                                                setOrdemEmRemocao(null);
                                                setArquivoIndividual(null);
                                                setOrdemEmEdicao(estaEditandoEsta ? null : ordem);
                                            }}
                                            className="rounded-md border border-borda bg-fundo px-3 py-1 text-xs font-medium text-texto-principal transition hover:border-marca hover:text-marca-hover"
                                        >
                                            {estaEditandoEsta
                                                ? "Cancelar"
                                                : `Substituir pág. #${ordem}`}
                                        </button>

                                        <button
                                            type="button"
                                            disabled={ordens.length <= 1}
                                            onClick={() => {
                                                setAbrirSubstituicaoLote(false);
                                                setAbrirAdicionarPagina(false);
                                                setOrdemEmEdicao(null);
                                                setOrdemEmRemocao(ordemEmRemocao === ordem ? null : ordem);
                                            }}
                                            title={ordens.length <= 1 ? "Um capítulo precisa ter pelo menos 1 página" : `Remover pág. #${ordem}`}
                                            className="rounded-md border border-perigo/50 bg-perigo/10 px-2.5 py-1 text-xs font-medium text-perigo transition hover:bg-perigo/20 disabled:opacity-40"
                                        >
                                            {ordemEmRemocao === ordem ? "Cancelar" : "Remover"}
                                        </button>
                                    </div>
                                </header>

                                {/* Gaveta Inline de Substituição Individual */}
                                {estaEditandoEsta && (
                                    <form
                                        onSubmit={enviarSubstituicaoIndividual}
                                        className="space-y-3 border-b border-marca/30 bg-marca-suave/20 p-4"
                                    >
                                        <div>
                                            <label className="block text-xs font-medium text-texto-secundario">
                                                Nova imagem para a página #{ordem} *
                                            </label>
                                            <input
                                                type="file"
                                                required
                                                accept="image/png,image/jpeg,image/webp"
                                                onChange={(e) =>
                                                    setArquivoIndividual(e.target.files?.[0] ?? null)
                                                }
                                                className="mt-1 block w-full cursor-pointer rounded-lg border border-borda bg-fundo p-2 text-xs text-texto-secundario file:mr-3 file:rounded-full file:border-0 file:bg-marca-suave file:px-3 file:py-1 file:font-semibold file:text-marca-hover"
                                            />
                                        </div>

                                        <div>
                                            <label className="block text-xs font-medium text-texto-secundario">
                                                Motivo da correção{" "}
                                                {exigeMotivo ? "*" : "(opcional para Administração)"}
                                            </label>
                                            <input
                                                type="text"
                                                required={exigeMotivo}
                                                value={motivo}
                                                onChange={(e) => setMotivo(e.target.value)}
                                                placeholder="Ex: Balão de fala cortado / imagem corrompida"
                                                className="mt-1 w-full rounded-lg border border-borda bg-fundo px-3 py-2 text-xs text-texto-principal placeholder:text-texto-suave focus:border-marca focus:outline-none"
                                            />
                                        </div>

                                        <button
                                            type="submit"
                                            disabled={enviandoAcao || !arquivoIndividual}
                                            className="w-full rounded-lg bg-marca px-4 py-2 text-xs font-semibold text-texto-principal transition hover:bg-marca-hover disabled:opacity-50"
                                        >
                                            {enviandoAcao
                                                ? "Substituindo no MinIO..."
                                                : `Salvar nova página #${ordem}`}
                                        </button>
                                    </form>
                                )}

                                {/* Gaveta Inline de Remoção Individual */}
                                {ordemEmRemocao === ordem && (
                                    <form
                                        onSubmit={enviarRemocaoPagina}
                                        className="space-y-3 border-b border-perigo/40 bg-perigo/10 p-4"
                                    >
                                        <p className="text-xs text-perigo">
                                            A página <strong>#{ordem}</strong> será removida do MinIO e as páginas seguintes serão renumeradas.
                                        </p>
                                        <input
                                            type="text"
                                            required={exigeMotivo}
                                            value={motivo}
                                            onChange={(e) => setMotivo(e.target.value)}
                                            placeholder={exigeMotivo ? "Motivo obrigatório para auditoria *" : "Motivo (opcional para Administração)"}
                                            className="w-full rounded-lg border border-borda bg-fundo px-3 py-2 text-xs text-texto-principal placeholder:text-texto-suave focus:border-perigo focus:outline-none"
                                        />
                                        <button
                                            type="submit"
                                            disabled={enviandoAcao}
                                            className="w-full rounded-lg bg-perigo px-4 py-2 text-xs font-semibold text-texto-principal transition hover:opacity-90 disabled:opacity-50"
                                        >
                                            {enviandoAcao ? "Removendo..." : `Confirmar remoção da pág. #${ordem}`}
                                        </button>
                                    </form>
                                )}

                                {/* Visualização Real da Página via Proxy BFF */}
                                <div className="bg-leitor-fundo">
                                    {/* eslint-disable-next-line @next/next/no-img-element */}
                                    <img
                                        src={`/api/leitura/capitulos/${encodeURIComponent(capituloId)}/paginas/${ordem}?v=${versaoMidia}`}
                                        alt={`Inspeção da página ${ordem}`}
                                        loading="lazy"
                                        className="block h-auto w-full"
                                    />
                                </div>
                            </article>
                        );
                    })}
                </div>
            )}
        </div>
    );
}
"use client";

import { startTransition, useActionState, useRef, useState } from "react";
import Link from "next/link";
import {
    acaoPublicarCapitulosComPagina,
    type EstadoPublicacaoCapitulo,
} from "@/infraestrutura/catalogo/acoesUploader";
import type { ObraResumo } from "@/infraestrutura/catalogo/catalogoApi";

interface PaginaSelecionada {
    idLocal: string;
    arquivo: File;
    previewUrl: string;
}

interface PropriedadesFormularioCapitulo {
    obras: ObraResumo[];
    obraInicialId?: string;
}

const estadoInicial: EstadoPublicacaoCapitulo = {};

export function FormularioPublicarCapitulo({
    obras,
    obraInicialId,
}: PropriedadesFormularioCapitulo) {
    const [estado, executar, carregando] = useActionState(
        acaoPublicarCapitulosComPagina,
        estadoInicial,
    );

    const [obraId, setObraId] = useState(
        obraInicialId && obras.some((o) => o.id === obraInicialId)
            ? obraInicialId
            : (obras[0]?.id ?? ""),
    );
    const obraSelecionada = obraId || obras[0]?.id || "";
    const [numero, setNumero] = useState("");
    const [titulo, setTitulo] = useState("");
    const [paginas, setPaginas] = useState<PaginaSelecionada[]>([]);
    const inputPaginasRef = useRef<HTMLInputElement>(null);

    function aoSelecionarPaginas(e: React.ChangeEvent<HTMLInputElement>) {
        const listaArquivos = Array.from(e.target.files ?? []);
        if (listaArquivos.length === 0) return;

        // Ordenação numérica natural (pag-2 vem antes de pag-10)
        listaArquivos.sort((a, b) =>
            a.name.localeCompare(b.name, undefined, {
                numeric: true,
                sensitivity: "base",
            }),
        );

        const novasPaginas: PaginaSelecionada[] = listaArquivos.map((arquivo) => ({
            idLocal: `${arquivo.name}-${crypto.randomUUID()}`,
            arquivo,
            previewUrl: URL.createObjectURL(arquivo),
        }));

        setPaginas((atual) => [...atual, ...novasPaginas]);
        e.target.value = "";
    }

    function moverPagina(indice: number, direcao: -1 | 1) {
        const destino = indice + direcao;
        if (destino < 0 || destino >= paginas.length) return;

        setPaginas((atual) => {
            const copia = [...atual];
            const [item] = copia.splice(indice, 1);
            copia.splice(destino, 0, item);
            return copia;
        });
    }

    function removerPagina(idLocal: string) {
        setPaginas((atual) => {
            const alvo = atual.find((p) => p.idLocal === idLocal);
            if (alvo) URL.revokeObjectURL(alvo.previewUrl);
            return atual.filter((p) => p.idLocal !== idLocal);
        });
    }

    function limparTodasPaginas() {
        for (const p of paginas) {
            URL.revokeObjectURL(p.previewUrl);
        }
        setPaginas([]);
    }

    function aoEnviarFormulario(e: React.FormEvent<HTMLFormElement>) {
        e.preventDefault();
        const formData = new FormData();
        formData.set("obraId", obraId);
        formData.set("numero", numero);
        formData.set("titulo", titulo);

        //Bug detectado: não poder publicar na obra cadastrada
        formData.delete("paginas")
        for (const item of paginas) {
            formData.append("paginas", item.arquivo);
        }

        startTransition(() => {
            executar(formData);
        });
    }

    if (obras.length === 0) {
        return (
            <div className="rounded-2xl border border-borda bg-superficie p-8 text-center">
                <p className="text-sm text-texto-secundario">
                    Ainda não há obras cadastradas na plataforma para receber capítulos.
                </p>
                <Link
                    href="/uploader"
                    className="mt-4 inline-block rounded-lg bg-marca px-5 py-2.5 text-sm font-semibold text-texto-principal transition hover:bg-marca-hover"
                >
                    + Cadastrar primeira obra
                </Link>
            </div>
        );
    }

    return (
        <form onSubmit={aoEnviarFormulario} className="grid gap-6 lg:grid-cols-12">
            {/* Coluna Esquerda: Metadados do Capítulo */}
            <div className="space-y-6 rounded-2xl border border-borda bg-superficie p-6 lg:col-span-5 lg:self-start">
                <div>
                    <h2 className="font-editorial text-xl font-semibold text-texto-principal">
                        Dados do capítulo
                    </h2>
                    <p className="mt-1 text-sm text-texto-secundario">
                        Escolha a obra e defina a numeração (suporta decimais como 10.5).
                    </p>
                </div>

                <div className="space-y-4">
                    <div>
                        <label className="block text-xs font-medium text-texto-secundario">
                            Obra de destino *
                        </label>
                        <select
                            name="obraId"
                            required
                            value={obraSelecionada}
                            onChange={(e) => setObraId(e.target.value)}
                            className="mt-1.5 w-full rounded-lg border border-borda bg-fundo px-3.5 py-2.5 text-sm text-texto-principal focus:border-marca focus:outline-none"
                        >
                            {obras.map((obra) => (
                                <option key={obra.id} value={obra.id}>
                                    {obra.titulo} ({obra.tipo})
                                </option>
                            ))}
                        </select>
                    </div>

                    <div className="grid gap-4 sm:grid-cols-2">
                        <div>
                            <label className="block text-xs font-medium text-texto-secundario">
                                Número do capítulo *
                            </label>
                            <input
                                name="numero"
                                type="number"
                                step="0.01"
                                min="0"
                                max="9999.99"
                                required
                                value={numero}
                                onChange={(e) => setNumero(e.target.value)}
                                placeholder="Ex: 1 ou 1.5"
                                className="mt-1.5 w-full rounded-lg border border-borda bg-fundo px-3.5 py-2.5 text-sm text-texto-principal placeholder:text-texto-suave focus:border-marca focus:outline-none"
                            />
                        </div>

                        <div>
                            <label className="block text-xs font-medium text-texto-secundario">
                                Total selecionado
                            </label>
                            <div className="mt-1.5 flex h-[42px] items-center rounded-lg border border-borda-sutil bg-fundo/60 px-3.5 text-sm font-medium text-acento">
                                {paginas.length} página(s)
                            </div>
                        </div>
                    </div>

                    <div>
                        <label className="block text-xs font-medium text-texto-secundario">
                            Título do capítulo (opcional)
                        </label>
                        <input
                            name="titulo"
                            type="text"
                            maxLength={150}
                            value={titulo}
                            onChange={(e) => setTitulo(e.target.value)}
                            placeholder="Ex: O Despertar nas Cinzas"
                            className="mt-1.5 w-full rounded-lg border border-borda bg-fundo px-3.5 py-2.5 text-sm text-texto-principal placeholder:text-texto-suave focus:border-marca focus:outline-none"
                        />
                    </div>

                    <div className="rounded-xl border border-alerta/35 bg-alerta/10 p-3.5 text-xs leading-relaxed text-alerta">
                        <strong>Proteção Anti-Nuke ativa:</strong> Revise a ordem das
                        páginas ao lado antes de publicar. Capítulos publicados vão para o
                        bucket privado (<code>yomira-capitulos</code>) e não podem ser
                        sobrescritos acidentalmente.
                    </div>
                </div>

                {estado.erro && (
                    <p className="rounded-lg border border-perigo/40 bg-perigo/10 px-4 py-2.5 text-sm text-perigo">
                        {estado.erro}
                    </p>
                )}

                {estado.sucesso && (
                    <div className="space-y-2 rounded-lg border border-sucesso/40 bg-sucesso/10 px-4 py-3 text-sm text-sucesso">
                        <p>{estado.sucesso}</p>
                        <Link href="/" className="inline-block font-semibold underline">
                            Voltar ao catálogo →
                        </Link>
                    </div>
                )}

                <button
                    type="submit"
                    disabled={carregando || paginas.length === 0}
                    className="w-full rounded-lg bg-marca px-5 py-3 text-sm font-semibold text-texto-principal transition hover:bg-marca-hover disabled:cursor-not-allowed disabled:opacity-60"
                >
                    {carregando
                        ? "Enviando páginas ao cofre privado..."
                        : `Publicar capítulo (${paginas.length} pág.)`}
                </button>
            </div>

            {/* Coluna Direita: Seleção e Fila Ordenada de Páginas */}
            <section className="space-y-5 rounded-2xl border border-borda bg-superficie p-6 lg:col-span-7">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                        <h2 className="font-editorial text-xl font-semibold text-texto-principal">
                            Sequência de páginas
                        </h2>
                        <p className="mt-1 text-sm text-texto-secundario">
                            PNG, JPEG ou WebP (máx. 5 MB por página). Ordenação numérica
                            automática pelo nome.
                        </p>
                    </div>

                    <div className="flex items-center gap-2">
                        {paginas.length > 0 && (
                            <button
                                type="button"
                                onClick={limparTodasPaginas}
                                className="rounded-lg border border-borda px-3 py-2 text-xs font-medium text-texto-secundario transition hover:border-perigo hover:text-perigo"
                            >
                                Limpar tudo
                            </button>
                        )}
                        <button
                            type="button"
                            onClick={() => inputPaginasRef.current?.click()}
                            className="rounded-lg bg-marca-suave px-4 py-2 text-xs font-semibold text-marca-hover transition hover:bg-marca hover:text-texto-principal"
                        >
                            + Adicionar páginas
                        </button>
                    </div>
                </div>

                <input
                    ref={inputPaginasRef}
                    type="file"
                    multiple
                    accept="image/png,image/jpeg,image/webp"
                    onChange={aoSelecionarPaginas}
                    className="hidden"
                />

                {paginas.length === 0 ? (
                    <button
                        type="button"
                        onClick={() => inputPaginasRef.current?.click()}
                        className="flex h-64 w-full cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-borda bg-fundo/60 p-6 text-center transition hover:border-marca"
                    >
                        <span className="text-2xl text-marca">＋</span>
                        <span className="text-sm font-medium text-texto-principal">
                            Clique para selecionar múltiplas páginas do capítulo
                        </span>
                        <span className="text-xs text-texto-suave">
                            Você poderá conferir e ajustar a ordem (1, 2, 3...) antes de
                            publicar
                        </span>
                    </button>
                ) : (
                    <ul className="grid max-h-[540px] gap-3 overflow-y-auto pr-1 sm:grid-cols-2">
                        {paginas.map((item, indice) => (
                            <li
                                key={item.idLocal}
                                className="flex items-center gap-3 rounded-xl border border-borda-sutil bg-fundo p-2.5"
                            >
                                <div className="relative h-20 w-14 shrink-0 overflow-hidden rounded-md border border-borda bg-superficie-elevada">
                                    {/* eslint-disable-next-line @next/next/no-img-element */}
                                    <img
                                        src={item.previewUrl}
                                        alt={`Página ${indice + 1}`}
                                        className="h-full w-full object-cover"
                                    />
                                    <span className="absolute top-1 left-1 rounded bg-fundo/85 px-1.5 py-0.5 text-[10px] font-bold text-acento">
                                        #{indice + 1}
                                    </span>
                                </div>

                                <div className="min-w-0 flex-1">
                                    <p className="truncate text-xs font-medium text-texto-principal">
                                        {item.arquivo.name}
                                    </p>
                                    <p className="mt-0.5 text-[11px] text-texto-suave">
                                        {(item.arquivo.size / 1024).toFixed(0)} KB
                                    </p>

                                    <div className="mt-2 flex items-center gap-1.5">
                                        <button
                                            type="button"
                                            disabled={indice === 0}
                                            onClick={() => moverPagina(indice, -1)}
                                            className="rounded border border-borda px-2 py-0.5 text-xs text-texto-secundario hover:border-marca hover:text-texto-principal disabled:opacity-35"
                                            title="Mover para antes"
                                        >
                                            ↑
                                        </button>
                                        <button
                                            type="button"
                                            disabled={indice === paginas.length - 1}
                                            onClick={() => moverPagina(indice, 1)}
                                            className="rounded border border-borda px-2 py-0.5 text-xs text-texto-secundario hover:border-marca hover:text-texto-principal disabled:opacity-35"
                                            title="Mover para depois"
                                        >
                                            ↓
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => removerPagina(item.idLocal)}
                                            className="ml-auto rounded border border-borda px-2 py-0.5 text-xs text-texto-suave hover:border-perigo hover:text-perigo"
                                            title="Remover página"
                                        >
                                            ✕
                                        </button>
                                    </div>
                                </div>
                            </li>
                        ))}
                    </ul>
                )}
            </section>
        </form>
    );
}
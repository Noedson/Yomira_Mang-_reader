"use client";

import { useActionState, useRef, useState } from "react";
import Link from "next/link";
import {
    acaoCadastrarObraComCapa,
    type EstadoCadastroObra,
} from "@/infraestrutura/catalogo/acoesUploader";

const estadoInicial: EstadoCadastroObra = {};

export function FormularioCadastroObra() {
    const [estado, executar, carregando] = useActionState(
        acaoCadastrarObraComCapa,
        estadoInicial,
    );

    const [titulo, setTitulo] = useState("");
    const [sinopse, setSinopse] = useState("");
    const [tipo, setTipo] = useState("MANGA");
    const [status, setStatus] = useState("EM_LANCAMENTO");
    const [previewCapa, setPreviewCapa] = useState<string | null>(null);
  const inputCapaRef = useRef<HTMLInputElement>(null);

    function aoSelecionarCapa(e: React.ChangeEvent<HTMLInputElement>) {
        const arquivo = e.target.files?.[0];
        if (!arquivo) {
            setPreviewCapa(null);
            return;
        }
        setPreviewCapa(URL.createObjectURL(arquivo));
    }

    return (
        <form action={executar} className="grid gap-6 lg:grid-cols-12">
            {/* Coluna Esquerda: Formulário + Upload de Capa */}
            <div className="space-y-6 rounded-2xl border border-borda bg-superficie p-6 lg:col-span-7">
                <div>
                    <h2 className="font-editorial text-xl font-semibold text-texto-principal">
                        Informações da obra
                    </h2>
                    <p className="mt-1 text-sm text-texto-secundario">
                        Preencha os metadados e envie a capa oficial (PNG, JPEG ou WebP).
                    </p>
                </div>

                <div className="space-y-4">
                    <div>
                        <label className="block text-xs font-medium text-texto-secundario">
                            Título *
                        </label>
                        <input
                            name="titulo"
                            type="text"
                            required
                            value={titulo}
                            onChange={(e) => setTitulo(e.target.value)}
                            placeholder="Ex: O Último Horizonte"
                            className="mt-1.5 w-full rounded-lg border border-borda bg-fundo px-3.5 py-2.5 text-sm text-texto-principal placeholder:text-texto-suave focus:border-marca focus:outline-none"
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
                                placeholder="Nome do autor"
                                className="mt-1.5 w-full rounded-lg border border-borda bg-fundo px-3.5 py-2.5 text-sm text-texto-principal placeholder:text-texto-suave focus:border-marca focus:outline-none"
                            />
                        </div>

                        <div>
                            <label className="block text-xs font-medium text-texto-secundario">
                                Artista
                            </label>
                            <input
                                name="artista"
                                type="text"
                                placeholder="Nome do artista"
                                className="mt-1.5 w-full rounded-lg border border-borda bg-fundo px-3.5 py-2.5 text-sm text-texto-principal placeholder:text-texto-suave focus:border-marca focus:outline-none"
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
                                onChange={(e) => setTipo(e.target.value)}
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
                                Status
                            </label>
                            <select
                                name="status"
                                value={status}
                                onChange={(e) => setStatus(e.target.value)}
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
                            value={sinopse}
                            onChange={(e) => setSinopse(e.target.value)}
                            placeholder="Conte brevemente a história desta obra..."
                            className="mt-1.5 w-full rounded-lg border border-borda bg-fundo px-3.5 py-2.5 text-sm text-texto-principal placeholder:text-texto-suave focus:border-marca focus:outline-none"
                        />
                    </div>

                    <div>
                        <label className="block text-xs font-medium text-texto-secundario">
                            Capa da obra (PNG, JPEG ou WebP — máx. 5 MB)
                        </label>
                        <input
                            ref={inputCapaRef}
                            name="capa"
                            type="file"
                            accept="image/png,image/jpeg,image/webp"
                            onChange={aoSelecionarCapa}
                            className="mt-1.5 block w-full cursor-pointer rounded-lg border border-dashed border-borda bg-fundo p-3 text-sm text-texto-secundario file:mr-4 file:rounded-full file:border-0 file:bg-marca-suave file:px-4 file:py-1.5 file:text-xs file:font-semibold file:text-marca-hover hover:border-marca"
                        />
                    </div>

                    <div className="rounded-xl border border-alerta/35 bg-alerta/10 p-3.5 text-xs leading-relaxed text-alerta">
                        <strong>Importante para sua segurança:</strong> Não são aceitos
                        links externos de imagem para a capa. O servidor da Yomira valida as
                        assinaturas binárias (<em>Magic Bytes</em>) dos arquivos enviados.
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
                    {carregando ? "Publicando obra..." : "Publicar obra na plataforma"}
                </button>
            </div>

            {/* Coluna Direita: Resumo da Obra (Preview em Tempo Real) */}
            <aside className="rounded-2xl border border-borda bg-superficie p-6 lg:col-span-5">
                <h2 className="font-editorial text-xl font-semibold text-texto-principal">
                    Resumo da obra
                </h2>
                <p className="mt-1 text-sm text-texto-secundario">
                    Confira como sua obra será exibida na plataforma.
                </p>

                <div className="mt-6 flex gap-4">
                    <button
                        type="button"
                        onClick={() => inputCapaRef.current?.click()}
                        className="group relative h-44 w-28 shrink-0 cursor-pointer overflow-hidden rounded-lg border border-dashed border-borda bg-superficie-elevada transition hover:border-marca"
                        title="Clique para enviar ou trocar a capa"
                    >
                        {previewCapa ? (
                            <>
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img
                                    src={previewCapa}
                                    alt="Preview da capa"
                                    className="h-full w-full object-cover transition group-hover:opacity-75"
                                />
                                <span className="absolute inset-0 flex items-center justify-center bg-fundo/60 text-xs font-medium text-texto-principal opacity-0 transition group-hover:opacity-100">
                                    Trocar capa
                                </span>
                            </>
                        ) : (
                            <div className="flex h-full w-full flex-col items-center justify-center gap-1 p-2 text-center text-xs text-texto-suave transition group-hover:text-marca-hover">
                                <span className="text-lg">＋</span>
                                <span>Enviar capa</span>
                            </div>
                        )}
                    </button>

                    <div className="min-w-0">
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
                    </div>
                </div>

                <div className="mt-6 border-t border-borda-sutil pt-4">
                    <h4 className="text-xs font-semibold uppercase tracking-wider text-texto-suave">
                        Sinopse
                    </h4>
                    <p className="mt-2 text-sm leading-6 text-texto-secundario">
                        {sinopse || "A sinopse da sua obra aparecerá aqui..."}
                    </p>
                </div>
            </aside>
        </form>
    );
}
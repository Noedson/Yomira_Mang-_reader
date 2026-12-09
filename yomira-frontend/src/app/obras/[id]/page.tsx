import { ListaCapitulosObra } from "./ListarCapituloObra";
import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import {
    buscarObraPorId,
    formatarStatusObra,
    listarCapitulosDaObra,
    type CapituloResumo,
} from "@/infraestrutura/catalogo/catalogoApi";
import { ErroApiYomira } from "@/infraestrutura/api/problemDetail";
import { obterTokenSessao } from "@/infraestrutura/autenticacao/sessao";
import { AcoesBibliotecaObra } from "./AcoesBibliotecaObra";
import { obterItemBibliotecaDaObra } from "@/infraestrutura/biblioteca/bibliotecaApi";

const REGEX_UUID =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

interface PropriedadesPaginaObra {
    params: Promise<{ id: string }>;
}

async function ConteudoDetalhesObra({ params }: PropriedadesPaginaObra) {
    const { id } = await params;

    if (!REGEX_UUID.test(id)) {
        notFound();
    }

    const tokenJwt = await obterTokenSessao();

    let obra;
    try {
        obra = await buscarObraPorId(id, tokenJwt);
    } catch (erro) {
        if (erro instanceof ErroApiYomira && erro.status === 404) {
            notFound();
        }
        throw erro;
    }

    let capitulos: CapituloResumo[] = [];
    if (tokenJwt) {
        try {
            capitulos = await listarCapitulosDaObra(id, tokenJwt);
        } catch {
            capitulos = [];
        }
    }
    const itemBiblioteca = tokenJwt
        ? await obterItemBibliotecaDaObra(id, tokenJwt)
        : null;

    const primeiroCapitulo = capitulos[0];

    return (
        <div className="min-h-screen">
            {/* Hero Banner Editorial Full-Width */}
                <section className="relative border-b border-borda-sutil bg-fundo">
                    {/* Fundo atmosférico com blur da capa */}
                    {obra.urlCapa && (
                        <div
                            aria-hidden="true"
                            className="pointer-events-none absolute inset-0 overflow-hidden"
                        >
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                                src={obra.urlCapa}
                                alt=""
                                className="h-full w-full scale-110 object-cover opacity-25 blur-2xl"
                            />
                        </div>
                    )}

                    {/* Gradiente cósmico para garantir contraste editorial */}
                    <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-0 bg-gradient-to-b from-fundo/60 via-fundo/80 to-fundo"
                    />
                    <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-0 bg-gradient-to-r from-fundo via-fundo/75 to-transparent"
                    />

                    <div className="relative mx-auto max-w-6xl px-6 pb-12 pt-8">
                        {/* Trilha discreta */}
                        <nav className="mb-6 text-xs text-texto-suave">
                            <Link
                                href="/catalogo"
                                className="transition hover:text-texto-principal"
                            >
                                ← Catálogo
                            </Link>
                            <span className="mx-2">/</span>
                            <span className="text-texto-secundario">
                                {obra.titulo}
                            </span>
                        </nav>

                        <div className="flex flex-col gap-8 md:flex-row md:items-start md:gap-10">
                            {/* Capa */}
                            <div className="mx-auto w-52 shrink-0 sm:w-56 md:mx-0 md:w-64">
                                <div className="aspect-[2/3] overflow-hidden rounded-xl border border-borda/80 bg-superficie-elevada shadow-2xl shadow-black/70">
                                    {obra.urlCapa ? (
                                        // eslint-disable-next-line @next/next/no-img-element
                                        <img
                                            src={obra.urlCapa}
                                            alt={`Capa de ${obra.titulo}`}
                                            className="h-full w-full object-cover"
                                        />
                                    ) : (
                                        <div className="flex h-full items-end bg-gradient-to-b from-marca-suave/70 via-superficie-elevada to-fundo p-4">
                                            <span className="font-editorial text-lg font-semibold text-texto-principal">
                                                {obra.titulo}
                                            </span>
                                        </div>
                                    )}
                                </div>
                            </div>

                            {/* Informações da Obra */}
                            <div className="min-w-0 flex-1">
                                <p className="text-xs font-semibold uppercase tracking-[0.2em] text-marca-hover">
                                    {obra.tipo}
                                </p>

                                <h1 className="mt-2 font-editorial text-3xl font-semibold tracking-tight text-texto-principal sm:text-5xl">
                                    {obra.titulo}
                                </h1>

                                {(obra.autor || obra.artista) && (
                                    <p className="mt-2 text-sm text-texto-secundario">
                                        {obra.autor && (
                                            <span>
                                                por{" "}
                                                <strong className="font-medium text-texto-principal">
                                                    {obra.autor}
                                                </strong>
                                            </span>
                                        )}
                                        {obra.autor &&
                                            obra.artista &&
                                            obra.artista !== obra.autor && (
                                                <span className="mx-2 text-texto-suave">
                                                    •
                                                </span>
                                            )}
                                        {obra.artista &&
                                            obra.artista !== obra.autor && (
                                                <span>
                                                    Arte:{" "}
                                                    <strong className="font-medium text-texto-principal">
                                                        {obra.artista}
                                                    </strong>
                                                </span>
                                            )}
                                    </p>
                                )}

                                {/* Badges Status + Tipo */}
                                <div className="mt-4 flex flex-wrap items-center gap-2">
                                    <span className="inline-flex items-center gap-1.5 rounded-md border border-acento-ciano/30 bg-acento-ciano/10 px-2.5 py-1 text-xs font-medium text-acento-ciano">
                                        <span
                                            className="h-1.5 w-1.5 rounded-full bg-acento-ciano"
                                            aria-hidden="true"
                                        />
                                        {formatarStatusObra(obra.status)}
                                    </span>
                                    <span className="rounded-md border border-borda bg-superficie-elevada/80 px-2.5 py-1 text-xs font-medium text-texto-secundario">
                                        {obra.tipo}
                                    </span>
                                </div>

                                {/* Gêneros */}
                                {obra.generos.length > 0 && (
                                    <div className="mt-3 flex flex-wrap gap-2">
                                        {obra.generos.map((g) => (
                                            <span
                                                key={g.id}
                                                className="rounded-full border border-borda bg-superficie/80 px-3 py-1 text-xs font-medium text-texto-secundario"
                                            >
                                                {g.nome}
                                            </span>
                                        ))}
                                    </div>
                                )}

                                {/* Sinopse */}
                                <p className="mt-5 max-w-2xl whitespace-pre-line text-sm leading-7 text-texto-secundario">
                                    {obra.sinopse ??
                                        "Esta obra ainda não possui sinopse cadastrada."}
                                </p>

                                {/* Métricas */}
                                <div className="mt-6 flex flex-wrap items-center gap-6 border-t border-borda-sutil/70 pt-5">
                                    <div>
                                        <p className="text-lg font-semibold text-texto-principal">
                                            {tokenJwt ? capitulos.length : "—"}
                                        </p>
                                        <p className="text-xs text-texto-suave">
                                            capítulos
                                        </p>
                                    </div>
                                </div>

                                {/* Ações principais */}
                                <div className="mt-6 flex flex-wrap items-center gap-3">
                                    {primeiroCapitulo ? (
                                        <Link
                                            href={`/ler/${primeiroCapitulo.id}`}
                                            className="inline-flex items-center gap-2 rounded-xl bg-marca px-6 py-3 text-sm font-semibold text-texto-principal shadow-lg shadow-marca/25 transition hover:bg-marca-hover"
                                        >
                                            <span aria-hidden="true">▷</span>
                                            <span>Começar leitura</span>
                                        </Link>
                                    ) : !tokenJwt ? (
                                        <Link
                                            href="/entrar"
                                            className="inline-flex items-center gap-2 rounded-xl bg-marca px-6 py-3 text-sm font-semibold text-texto-principal shadow-lg shadow-marca/25 transition hover:bg-marca-hover"
                                        >
                                            <span>Entrar para ler capítulos</span>
                                        </Link>
                                    ) : null}
                                    <AcoesBibliotecaObra
                                        obraId={obra.id}
                                        autenticado={Boolean(tokenJwt)}
                                        itemInicial={itemBiblioteca}
                                    />

                                </div>
                            </div>
                        </div>
                    </div>
                </section>

                {/* Lista de Capítulos */}
                <main className="mx-auto max-w-6xl px-6 py-10">
                    <section>
                        <div className="flex items-end justify-between">
                            <div>
                                <h2 className="font-editorial text-2xl font-semibold text-texto-principal">
                                    Capítulos
                                </h2>
                                <p className="mt-1 text-xs uppercase tracking-[0.16em] text-texto-suave">
                                    {tokenJwt
                                        ? `${capitulos.length} capítulo(s) disponível(is)`
                                        : "Acesso exclusivo para leitores autenticados"}
                                </p>
                            </div>
                        </div>

                        {!tokenJwt ? (
                            <div className="mt-5 rounded-2xl border border-borda bg-superficie p-8 text-center">
                                <p className="font-editorial text-lg text-texto-principal">
                                    Faça login para desbloquear os capítulos
                                </p>
                                <p className="mt-2 text-sm text-texto-secundario">
                                    Na Yomira, os capítulos são entregues com
                                    proteção para assinantes e leitores cadastrados.
                                </p>
                                <Link
                                    href="/entrar"
                                    className="mt-5 inline-block rounded-full bg-marca px-6 py-2.5 text-sm font-semibold text-texto-principal transition hover:bg-marca-hover"
                                >
                                    Entrar ou criar conta gratuita
                                </Link>
                            </div>
                        ) : capitulos.length === 0 ? (
                            <div className="mt-5 rounded-2xl border border-borda bg-superficie p-8 text-sm text-texto-secundario">
                                Nenhum capítulo com páginas publicado nesta obra
                                ainda.
                            </div>
                        ) : (
                            <ListaCapitulosObra capitulos={capitulos} />
                        )}
                    </section>
                </main>
        </div>
    );
}

export default function PaginaDetalhesObra(props: PropriedadesPaginaObra) {
    return (
        <Suspense
            fallback={
                <div className="mx-auto max-w-7xl px-6 py-16 text-sm text-texto-suave">
                    Carregando detalhes da obra...
                </div>
            }
        >
            <ConteudoDetalhesObra params={props.params} />
        </Suspense>
    );
}
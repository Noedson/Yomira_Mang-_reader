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

    const primeiroCapitulo = capitulos[0];

    return (
        <main className="mx-auto max-w-7xl px-6 py-10">
            {/* Trilha de Navegação */}
            <nav className="mb-6 text-xs text-texto-suave">
                <Link href="/" className="transition hover:text-texto-principal">
                    ← Início
                </Link>
                <span className="mx-2">/</span>
                <span className="text-texto-secundario">{obra.titulo}</span>
            </nav>

            {/* Cabeçalho Editorial da Obra */}
            <section className="grid gap-8 rounded-2xl border border-borda-sutil bg-superficie p-6 sm:p-8 lg:grid-cols-12">
                <div className="mx-auto w-56 shrink-0 lg:col-span-3 lg:w-full">
                    <div className="aspect-[2/3] overflow-hidden rounded-xl border border-borda bg-superficie-elevada shadow-2xl">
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

                <div className="flex flex-col justify-between lg:col-span-9">
                    <div>
                        <div className="flex flex-wrap items-center gap-2">
                            <span className="rounded-full border border-borda bg-fundo px-3 py-1 text-xs font-semibold text-texto-secundario">
                                {obra.tipo}
                            </span>
                            <span className="rounded-full bg-acento-ciano/15 px-3 py-1 text-xs font-medium text-acento-ciano">
                                ● {formatarStatusObra(obra.status)}
                            </span>
                        </div>

                        <h1 className="mt-4 font-editorial text-3xl font-semibold text-texto-principal sm:text-5xl">
                            {obra.titulo}
                        </h1>

                        <div className="mt-3 flex flex-wrap gap-x-6 gap-y-1 text-sm text-texto-secundario">
                            {obra.autor && (
                                <p>
                                    <span className="text-texto-suave">Autor:</span> {obra.autor}
                                </p>
                            )}
                            {obra.artista && (
                                <p>
                                    <span className="text-texto-suave">Artista:</span>{" "}
                                    {obra.artista}
                                </p>
                            )}
                        </div>

                        {obra.generos.length > 0 && (
                            <div className="mt-4 flex flex-wrap gap-2">
                                {obra.generos.map((g) => (
                                    <span
                                        key={g.id}
                                        className="rounded-full bg-marca-suave px-3 py-1 text-xs font-medium text-marca-hover"
                                    >
                                        {g.nome}
                                    </span>
                                ))}
                            </div>
                        )}

                        <div className="mt-6 border-t border-borda-sutil pt-5">
                            <h2 className="text-xs font-semibold uppercase tracking-[0.18em] text-texto-suave">
                                Sinopse
                            </h2>
                            <p className="mt-2 whitespace-pre-line text-sm leading-7 text-texto-secundario">
                                {obra.sinopse ?? "Esta obra ainda não possui sinopse cadastrada."}
                            </p>
                        </div>
                    </div>

                    <div className="mt-8 flex flex-wrap items-center gap-3">
                        {primeiroCapitulo ? (
                            <Link
                                href={`/ler/${primeiroCapitulo.id}`}
                                className="rounded-full bg-marca px-6 py-3 text-sm font-semibold text-texto-principal shadow-lg shadow-marca/25 transition hover:bg-marca-hover"
                            >
                                ▶ Começar leitura (Cap. {primeiroCapitulo.numero})
                            </Link>
                        ) : !tokenJwt ? (
                            <Link
                                href="/entrar"
                                className="rounded-full bg-marca px-6 py-3 text-sm font-semibold text-texto-principal shadow-lg shadow-marca/25 transition hover:bg-marca-hover"
                            >
                                Entrar para ler capítulos
                            </Link>
                        ) : null}
                    </div>
                </div>
            </section>

            {/* Lista de Capítulos */}
            <section className="mt-10">
                <div className="flex items-end justify-between">
                    <div>
                        <h2 className="font-editorial text-2xl font-semibold text-texto-principal">
                            Capítulos publicados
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
                            Na Yomira, os capítulos são entregues com proteção para assinantes
                            e leitores cadastrados.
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
                        Nenhum capítulo com páginas publicado nesta obra ainda.
                    </div>
                ) : (
                    <ul className="mt-5 divide-y divide-borda-sutil overflow-hidden rounded-2xl border border-borda-sutil bg-superficie">
                        {capitulos.map((cap) => (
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
                )}
            </section>
        </main>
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
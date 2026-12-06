import Link from "next/link";
import { BotaoExcluirObra } from "@/app/catalogo/BotaoExcluirObra";
import {
    formatarStatusObra,
    listarGenerosPublicos,
    listarObrasPublicas,
    type ObraResumo,
    type PaginaSpring,
} from "@/infraestrutura/catalogo/catalogoApi";
import {
    obterTokenSessao,
    obterUsuarioLogado,
} from "@/infraestrutura/autenticacao/sessao";
import { InterruptorVisibilidadeObra } from "@/app/catalogo/InterruptorVisibilidadeDeObra";

const LIMITE_MAXIMO_PAGINA = 20;
const TAMANHO_PAGINA = 12;

export interface FiltrosCatalogo {
    titulo?: string;
    genero?: string;
    page?: string;
}

interface PropriedadesCatalogoVitrine {
    searchParams: Promise<FiltrosCatalogo>;
    rotaBase: "/catalogo" | "/moderacao/gerenciar-catalogo";
    modoModeracao?: boolean;
}

function montarUrlCatalogo(
    rotaBase: string,
    params: {
        titulo?: string;
        genero?: string;
        page?: number;
    },
): string {
    const query = new URLSearchParams();
    if (params.titulo) query.set("titulo", params.titulo);
    if (params.genero) query.set("genero", params.genero);
    if (params.page && params.page > 0) query.set("page", String(params.page));

    const sufixo = query.toString();
    return sufixo ? `${rotaBase}?${sufixo}` : rotaBase;
}

function CapaCardCatalogo({ obra }: { obra: ObraResumo }) {
    if (obra.urlCapa) {
        return (
            // eslint-disable-next-line @next/next/no-img-element
            <img
                src={obra.urlCapa}
                alt={`Capa de ${obra.titulo}`}
                className={`h-full w-full object-cover transition duration-300 group-hover:scale-105 ${!obra.ativa ? "opacity-50 grayscale" : ""
                    }`}
            />
        );
    }

    return (
        <div
            className={`flex h-full w-full flex-col justify-end bg-gradient-to-b from-marca-suave/70 via-superficie-elevada to-fundo p-3 ${!obra.ativa ? "opacity-50 grayscale" : ""
                }`}
        >
            <span className="line-clamp-2 font-editorial text-sm font-semibold text-texto-principal">
                {obra.titulo}
            </span>
        </div>
    );
}

function IconeFerramentas() {
    return (
        <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="h-4 w-4"
            aria-hidden="true"
        >
            {/* Chave inglesa cruzada com chave de fenda */}
            <path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z" />
            <path d="m14.5 14.5 5 5a1.4 1.4 0 0 1-2 2l-5-5" />
            <path d="M9.5 9.5 4 4l1-2 2 1 5.5 5.5" />
        </svg>
    );
}

function IconeFolha() {
    return (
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
            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
            <polyline points="14 2 14 8 20 8" />
            <line x1="16" y1="13" x2="8" y2="13" />
            <line x1="16" y1="17" x2="8" y2="17" />
        </svg>
    );
}

export async function CatalogoVitrine({
    searchParams,
    rotaBase,
    modoModeracao = false,
}: PropriedadesCatalogoVitrine) {
    const [filtrosBrutos, tokenJwt, usuario, generos] = await Promise.all([
        searchParams,
        modoModeracao ? obterTokenSessao() : Promise.resolve(undefined),
        modoModeracao ? obterUsuarioLogado() : Promise.resolve(null),
        listarGenerosPublicos().catch(() => []),
    ]);

    const termoDigitado = filtrosBrutos.titulo?.trim() ?? "";
    const buscaMuitoCurta =
        termoDigitado.length > 0 && termoDigitado.length < 3;
    const tituloValido = buscaMuitoCurta
        ? undefined
        : termoDigitado || undefined;

    const generoSelecionado = filtrosBrutos.genero?.trim() || undefined;

    const paginaNumeroBruto = Number(filtrosBrutos.page ?? "0");
    const paginaSegura = Number.isInteger(paginaNumeroBruto)
        ? Math.min(Math.max(paginaNumeroBruto, 0), LIMITE_MAXIMO_PAGINA)
        : 0;

    const ehModeracaoAtiva =
        modoModeracao &&
        (usuario?.papel === "MODERADOR" || usuario?.papel === "ADMINISTRADOR");
    const exigeMotivoModerador = usuario?.papel === "MODERADOR";
    const ehAdministrador = modoModeracao && usuario?.papel === "ADMINISTRADOR";

    let paginaObras: PaginaSpring<ObraResumo> = {
        content: [],
        totalElements: 0,
        totalPages: 0,
        number: paginaSegura,
        size: TAMANHO_PAGINA,
    };

    try {
        paginaObras = await listarObrasPublicas({
            titulo: tituloValido,
            genero: generoSelecionado,
            page: paginaSegura,
            size: TAMANHO_PAGINA,
            tokenJwt: ehModeracaoAtiva ? tokenJwt : undefined,
        });
    } catch {
        // Mantém estado vazio seguro caso a API esteja indisponível
    }

    const totalPaginasExibidas = Math.min(
        paginaObras.totalPages,
        LIMITE_MAXIMO_PAGINA + 1,
    );
    const temAnterior = paginaSegura > 0;
    const temProxima = paginaSegura + 1 < totalPaginasExibidas;

    return (
        <div
            className={
                modoModeracao ? "" : "mx-auto max-w-7xl px-6 py-10"
            }
        >
            {/* Cabeçalho Editorial + Busca */}
            <header className="rounded-2xl border border-borda-sutil bg-superficie p-6 sm:p-8">
                <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
                    <div>
                        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-marca">
                            {modoModeracao
                                ? "✦ Moderação & Curadoria"
                                : "✦ Acervo Yomira"}
                        </p>
                        <h1 className="mt-2 font-editorial text-3xl font-semibold text-texto-principal sm:text-4xl">
                            {modoModeracao
                                ? "Gerenciar catálogo"
                                : "Explorar catálogo"}
                        </h1>
                        <p className="mt-1.5 text-sm text-texto-secundario">
                            {paginaObras.totalElements}{" "}
                            {paginaObras.totalElements === 1
                                ? "obra encontrada"
                                : "obras encontradas"}
                            {ehModeracaoAtiva &&
                                " (incluindo obras desativadas visíveis à Moderação)"}
                        </p>
                    </div>

                    <form
                        action={rotaBase}
                        method="GET"
                        className="flex w-full max-w-md items-center gap-2"
                    >
                        {generoSelecionado && (
                            <input
                                type="hidden"
                                name="genero"
                                value={generoSelecionado}
                            />
                        )}
                        <input
                            type="search"
                            name="titulo"
                            defaultValue={termoDigitado}
                            placeholder="Título da obra (mín. 3 letras)..."
                            className="w-full rounded-full border border-borda bg-fundo px-4 py-2 text-sm text-texto-principal placeholder:text-texto-suave focus:border-marca focus:outline-none"
                        />
                        <button
                            type="submit"
                            className="shrink-0 cursor-pointer rounded-full bg-marca px-5 py-2 text-sm font-semibold text-texto-principal transition hover:bg-marca-hover"
                        >
                            Buscar
                        </button>
                    </form>
                </div>

                {buscaMuitoCurta && (
                    <p className="mt-4 rounded-xl border border-alerta/40 bg-alerta/10 px-4 py-2.5 text-xs text-alerta">
                        Digite pelo menos 3 caracteres para filtrar por título.
                        Exibindo o catálogo geral abaixo.
                    </p>
                )}

                {/* Filtro de Gêneros (#generos) */}
                {generos.length > 0 && (
                    <div
                        id="generos"
                        className="mt-6 scroll-mt-24 border-t border-borda-sutil pt-5"
                    >
                        <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-semibold uppercase tracking-[0.16em] text-texto-suave">
                                Filtrar por gênero
                            </span>
                            {(tituloValido || generoSelecionado) && (
                                <Link
                                    href={rotaBase}
                                    className="text-xs font-medium text-acento-ciano hover:underline"
                                >
                                    Limpar filtros ✕
                                </Link>
                            )}
                        </div>

                        <div className="mt-3 flex flex-wrap gap-2">
                            <Link
                                href={montarUrlCatalogo(rotaBase, {
                                    titulo: tituloValido,
                                })}
                                className={`rounded-full border px-3.5 py-1 text-xs font-medium transition ${!generoSelecionado
                                    ? "border-marca bg-marca text-texto-principal"
                                    : "border-borda bg-fundo text-texto-secundario hover:border-marca/60 hover:text-texto-principal"
                                    }`}
                            >
                                Todos
                            </Link>

                            {generos.map((g) => {
                                const ativo =
                                    generoSelecionado?.toLowerCase() ===
                                    g.slug.toLowerCase();

                                return (
                                    <Link
                                        key={g.id}
                                        href={montarUrlCatalogo(rotaBase, {
                                            titulo: tituloValido,
                                            genero: ativo ? undefined : g.slug,
                                        })}
                                        className={`rounded-full border px-3.5 py-1 text-xs font-medium transition ${ativo
                                            ? "border-marca bg-marca text-texto-principal"
                                            : "border-borda bg-fundo text-texto-secundario hover:border-marca/60 hover:text-texto-principal"
                                            }`}
                                    >
                                        {g.nome}
                                    </Link>
                                );
                            })}
                        </div>
                    </div>
                )}
            </header>

            {/* Grade de Obras */}
            {paginaObras.content.length === 0 ? (
                <div className="mt-8 rounded-2xl border border-borda bg-superficie p-12 text-center">
                    <p className="font-editorial text-xl text-texto-principal">
                        Nenhuma obra encontrada para este filtro
                    </p>
                    <p className="mt-2 text-sm text-texto-secundario">
                        Tente outro termo de busca ou remova o filtro de gênero.
                    </p>
                    <Link
                        href={rotaBase}
                        className="mt-5 inline-block rounded-full border border-borda bg-superficie-elevada px-5 py-2 text-sm font-medium text-texto-principal transition hover:border-marca"
                    >
                        Ver todo o catálogo
                    </Link>
                </div>
            ) : (
                <section
                    className={
                        modoModeracao
                            ? "mt-8 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4"
                            : "mt-8 grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6"
                    }
                >
                    {paginaObras.content.map((obra) => (
                        <article
                            key={obra.id}
                            className={`group relative flex flex-col justify-between rounded-xl border p-2.5 transition ${obra.ativa
                                ? "border-borda-sutil bg-superficie hover:border-marca/60 hover:bg-superficie-elevada"
                                : "border-perigo/40 bg-superficie/70"
                                }`}
                        >
                            <div>
                                <div className="relative aspect-[2/3] overflow-visible">
                                    {ehModeracaoAtiva && (
                                        <>
                                            <InterruptorVisibilidadeObra
                                                obraId={obra.id}
                                                tituloObra={obra.titulo}
                                                ativaInicial={obra.ativa}
                                                exigeMotivo={
                                                    exigeMotivoModerador
                                                }
                                            />
                                            <Link
                                                href={`/moderacao/obras?obraId=${obra.id}`}
                                                title="Gerenciar obra"
                                                aria-label={`Gerenciar obra ${obra.titulo}`}
                                                className="absolute right-2 top-2 z-20 flex h-8 w-8 items-center justify-center rounded-full border border-borda bg-fundo/85 text-texto-principal shadow-md backdrop-blur-sm transition hover:border-marca hover:bg-marca"
                                            >
                                                <IconeFerramentas />
                                            </Link>
                                            <Link
                                                href={`/moderacao/paginas?obraId=${obra.id}`}
                                                title="Revisar páginas"
                                                aria-label={`Revisar páginas de ${obra.titulo}`}
                                                className="absolute bottom-2 left-2 z-20 flex h-8 w-8 items-center justify-center rounded-full border border-borda bg-fundo/85 text-texto-principal shadow-md backdrop-blur-sm transition hover:border-acento-ciano hover:bg-acento-ciano hover:text-fundo"
                                            >
                                                <IconeFolha />
                                            </Link>
                                        </>
                                    )}
                                    {ehAdministrador && (
                                        <BotaoExcluirObra
                                            obraId={obra.id}
                                            tituloObra={obra.titulo}
                                        />
                                    )}


                                    <Link
                                        href={`/obras/${obra.id}`}
                                        className="block h-full w-full overflow-hidden rounded-lg bg-superficie-elevada"
                                    >
                                        <CapaCardCatalogo obra={obra} />
                                    </Link>
                                </div>

                                <Link
                                    href={`/obras/${obra.id}`}
                                    className="mt-3 block"
                                >
                                    <h2 className="truncate text-sm font-semibold text-texto-principal group-hover:text-marca-hover">
                                        {obra.titulo}
                                    </h2>
                                    <p className="mt-0.5 text-xs text-texto-suave">
                                        {obra.tipo}
                                    </p>
                                </Link>
                            </div>

                            <div className="mt-2.5">
                                <span className="inline-block rounded-full bg-marca-suave px-2.5 py-0.5 text-[11px] font-medium text-marca-hover">
                                    {formatarStatusObra(obra.status)}
                                </span>
                            </div>
                        </article>
                    ))}
                </section>
            )}

            {/* Paginação Segura (0 <= page <= 20) */}
            {totalPaginasExibidas > 1 && (
                <nav
                    aria-label="Paginação do catálogo"
                    className="mt-10 flex items-center justify-center gap-4"
                >
                    {temAnterior ? (
                        <Link
                            href={montarUrlCatalogo(rotaBase, {
                                titulo: tituloValido,
                                genero: generoSelecionado,
                                page: paginaSegura - 1,
                            })}
                            className="rounded-full border border-borda bg-superficie px-5 py-2 text-sm font-medium text-texto-principal transition hover:border-marca"
                        >
                            ← Anterior
                        </Link>
                    ) : (
                        <span className="rounded-full border border-borda-sutil bg-superficie/40 px-5 py-2 text-sm text-texto-suave">
                            ← Anterior
                        </span>
                    )}

                    <span className="text-xs font-medium text-texto-secundario">
                        Página {paginaSegura + 1} de {totalPaginasExibidas}
                    </span>

                    {temProxima ? (
                        <Link
                            href={montarUrlCatalogo(rotaBase, {
                                titulo: tituloValido,
                                genero: generoSelecionado,
                                page: paginaSegura + 1,
                            })}
                            className="rounded-full border border-borda bg-superficie px-5 py-2 text-sm font-medium text-texto-principal transition hover:border-marca"
                        >
                            Próxima →
                        </Link>
                    ) : (
                        <span className="rounded-full border border-borda-sutil bg-superficie/40 px-5 py-2 text-sm text-texto-suave">
                            Próxima →
                        </span>
                    )}
                </nav>
            )}
        </div>
    );
}

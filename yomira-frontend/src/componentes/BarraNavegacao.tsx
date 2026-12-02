import Link from "next/link";
import { obterUsuarioLogado } from "@/infraestrutura/autenticacao/sessao";
import { acaoSair } from "@/infraestrutura/autenticacao/acoesAutenticacao";

export async function BarraNavegacao() {
    const usuario = await obterUsuarioLogado();

    return (
        <header className="sticky top-0 z-40 border-b border-borda-sutil bg-fundo/85 backdrop-blur-md" >
            <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-6" >
                <div className="flex items-center gap-8" >
                    <Link
                        href="/"
                        className="flex items-center gap-2 font-editorial text-xl font-semibold tracking-tight text-texto-principal"
                    >
                        <span className="text-marca" aria-hidden="true" >
                            ✦
                        </span>
                        < span > Yomira </span>
                    </Link>

                    < nav className="hidden items-center gap-6 text-sm text-texto-secundario md:flex" >
                        <Link href="/catalogo" className="transition hover:text-texto-principal" >
                            Catálogo
                        </Link>
                        < Link href="/catalogo#generos" className="transition hover:text-texto-principal" >
                            Gêneros
                        </Link>
                        < Link href="/#atualizados" className="transition hover:text-texto-principal" >
                            Novidades
                        </Link>
                    </nav>
                </div>

                < div className="flex items-center gap-3" >
                    <form action="/catalogo" method="GET" className="hidden sm:block" >
                        <input
                            type="search"
                            name="titulo"
                            placeholder="Buscar mangás, webtoons, autores..."
                            className="w-64 rounded-full border border-borda bg-superficie px-4 py-1.5 text-sm text-texto-principal placeholder:text-texto-suave focus:border-marca focus:outline-none lg:w-72"
                        />
                    </form>

                    {
                        usuario ? (
                            <div className="flex items-center gap-3" >
                                <span className="hidden text-sm text-texto-secundario sm:inline" >
                                    {usuario.nomeExibicao}
                                </span>
                                < form action={acaoSair} >
                                    <button
                                        type="submit"
                                        className="rounded-full border border-borda px-4 py-1.5 text-sm font-medium text-texto-secundario transition hover:border-perigo hover:text-texto-principal"
                                    >
                                        Sair
                                    </button>
                                </form>
                            </div>
                        ) : (
                            <Link
                                href="/entrar"
                                className="rounded-full border border-marca/60 bg-marca-suave/60 px-5 py-1.5 text-sm font-medium text-texto-principal transition hover:border-marca hover:bg-marca"
                            >
                                Entrar
                            </Link>
                        )
                    }
                </div>
            </div>
        </header>
    );
}
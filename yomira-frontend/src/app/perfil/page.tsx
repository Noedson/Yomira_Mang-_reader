import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import {
    obterUsuarioLogado,
    type UsuarioLogado,
} from "@/infraestrutura/autenticacao/sessao";

const ROTULO_PAPEL: Record<UsuarioLogado["papel"], string> = {
    LEITOR: "Leitor",
    UPLOADER: "Publicador",
    MODERADOR: "Moderador",
    ADMINISTRADOR: "Administrador",
};

function formatarMesAno(dataIso: string): string {
    return new Intl.DateTimeFormat("pt-BR", {
        month: "long",
        year: "numeric",
    }).format(new Date(dataIso));
}

function formatarMesAnoCurto(dataIso: string): string {
    return new Intl.DateTimeFormat("pt-BR", {
        month: "short",
        year: "numeric",
    })
        .format(new Date(dataIso))
        .replace(".", "");
}

async function ConteudOPeril() {
    const usuario = await obterUsuarioLogado();

    if (!usuario) {
        redirect("/entrar");
    }

    const inicial =
        usuario.nomeExibicao.trim().charAt(0).toUpperCase() || "Y";

    const ehApoiadorAtivo =
        usuario.apoiadorAte !== null &&
        new Date(usuario.apoiadorAte).getTime() > Date.now();

    const membroDesde = usuario.criadoEm
        ? formatarMesAno(usuario.criadoEm)
        : "data indisponível";

    const resumoJornada = [
        { rotulo: "Na biblioteca", valor: "0 obras", icone: "▤" },
        { rotulo: "Capítulos lidos", valor: "0 capítulos", icone: "◎" },
        { rotulo: "Favoritos", valor: "0 obras", icone: "♡" },
        { rotulo: "Títulos", valor: "0 desbloqueados", icone: "✦" },
    ];

    return (
        <div className="min-h-screen bg-fundo text-texto-principal">


            <main className="mx-auto max-w-6xl px-6 py-10">
                {/* Cabeçalho */}
                <header className="mb-8">
                    <h1 className="font-editorial text-4xl font-semibold tracking-tight text-texto-principal">
                        Meu perfil
                    </h1>
                    <p className="mt-2 text-sm text-texto-secundario">
                        Sua identidade, títulos conquistados e resumo da sua
                        jornada no Yomira.
                    </p>
                </header>

                {/* Card Hero do Perfil */}
                <section className="rounded-2xl border border-borda bg-superficie p-6 shadow-xl shadow-black/30 sm:p-8">
                    <div className="flex flex-col items-start gap-6 sm:flex-row sm:items-center">
                        {/* Avatar com anel cósmico */}
                        <div className="flex h-24 w-24 shrink-0 items-center justify-center rounded-full border-2 border-marca/70 bg-marca-suave text-3xl font-bold text-texto-principal shadow-lg shadow-marca/20 ring-4 ring-acento-ciano/15">
                            {inicial}
                        </div>

                        <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2.5">
                                <h2 className="font-editorial truncate text-3xl font-semibold text-texto-principal">
                                    {usuario.nomeExibicao}
                                </h2>

                                <span className="rounded-full bg-marca-suave px-3 py-1 text-xs font-semibold text-marca-hover">
                                    {ROTULO_PAPEL[usuario.papel]}
                                </span>

                                {ehApoiadorAtivo && (
                                    <span className="rounded-full border border-alerta/40 bg-alerta/15 px-3 py-1 text-xs font-semibold text-alerta">
                                        ✦ Apoiador
                                    </span>
                                )}
                            </div>

                            {/* Espaço do título equipado (pronto para o Sistema de Títulos) */}
                            <div className="mt-2.5">
                                <span className="inline-flex items-center gap-1.5 rounded-full border border-borda bg-superficie-elevada px-3 py-1 text-xs text-texto-suave">
                                    <span aria-hidden="true">✦</span>
                                    <span>Nenhum título equipado</span>
                                </span>
                            </div>

                            <p className="mt-3 text-sm text-texto-suave">
                                {usuario.email} • Membro desde {membroDesde}
                            </p>
                        </div>
                    </div>
                </section>

                {/* Resumo da Jornada (4 cards) */}
                <section
                    aria-label="Resumo da jornada"
                    className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4"
                >
                    {resumoJornada.map((item) => (
                        <div
                            key={item.rotulo}
                            className="flex items-center gap-4 rounded-2xl border border-borda bg-superficie p-5"
                        >
                            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-marca-suave text-lg text-marca-hover">
                                <span aria-hidden="true">{item.icone}</span>
                            </div>
                            <div>
                                <p className="text-xs text-texto-suave">
                                    {item.rotulo}
                                </p>
                                <p className="mt-0.5 text-lg font-semibold text-texto-principal">
                                    {item.valor}
                                </p>
                            </div>
                        </div>
                    ))}
                </section>

                {/* Conteúdo Principal: 2 colunas */}
                <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-3">
                    {/* Coluna Esquerda (2/3): Meus Títulos */}
                    <section className="lg:col-span-2">
                        <div className="mb-4">
                            <h3 className="font-editorial text-2xl font-semibold text-texto-principal">
                                Meus títulos
                            </h3>
                            <p className="mt-1 text-sm text-texto-secundario">
                                Equipe um título para exibi-lo abaixo do seu
                                nome na comunidade.
                            </p>
                        </div>

                        <div className="rounded-2xl border border-dashed border-borda bg-superficie/60 p-8 text-center">
                            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-marca-suave text-xl text-marca-hover">
                                ✦
                            </div>
                            <p className="mt-4 text-base font-medium text-texto-principal">
                                Nenhum título desbloqueado ainda
                            </p>
                            <p className="mx-auto mt-1 max-w-md text-sm text-texto-suave">
                                Quando você conquistar ou receber títulos no
                                Yomira, poderá equipá-los e gerenciá-los aqui.
                            </p>
                        </div>
                    </section>

                    {/* Coluna Direita (1/3): Detalhes da Conta */}
                    <aside className="rounded-2xl border border-borda bg-superficie p-6">
                        <h3 className="font-editorial text-xl font-semibold text-texto-principal">
                            Detalhes da conta
                        </h3>

                        <dl className="mt-5 divide-y divide-borda-sutil text-sm">
                            <div className="flex items-center justify-between gap-4 py-3">
                                <dt className="text-texto-suave">E-mail</dt>
                                <dd className="truncate font-medium text-texto-principal">
                                    {usuario.email}
                                </dd>
                            </div>

                            <div className="flex items-center justify-between gap-4 py-3">
                                <dt className="text-texto-suave">
                                    Papel na plataforma
                                </dt>
                                <dd className="font-medium text-texto-principal">
                                    {ROTULO_PAPEL[usuario.papel]}
                                </dd>
                            </div>

                            <div className="flex items-center justify-between gap-4 py-3">
                                <dt className="text-texto-suave">Apoio</dt>
                                <dd
                                    className={
                                        ehApoiadorAtivo
                                            ? "font-medium text-alerta"
                                            : "text-texto-secundario"
                                    }
                                >
                                    {ehApoiadorAtivo && usuario.apoiadorAte
                                        ? `Ativo até ${formatarMesAnoCurto(usuario.apoiadorAte)}`
                                        : "Inativo"}
                                </dd>
                            </div>

                            <div className="flex items-center justify-between gap-4 py-3">
                                <dt className="text-texto-suave">
                                    Status da conta
                                </dt>
                                <dd className="flex items-center gap-2 font-medium text-sucesso">
                                    <span
                                        className="h-2 w-2 rounded-full bg-sucesso"
                                        aria-hidden="true"
                                    />
                                    <span>
                                        {usuario.ativo ? "Ativa" : "Suspensa"}
                                    </span>
                                </dd>
                            </div>
                        </dl>

                        <div className="mt-6 space-y-2.5">
                            <Link
                                href="/catalogo"
                                className="flex items-center justify-between rounded-xl border border-borda-sutil bg-superficie-elevada px-4 py-3 text-sm font-medium text-texto-secundario transition hover:border-borda hover:text-texto-principal"
                            >
                                <span>Explorar catálogo</span>
                                <span aria-hidden="true">→</span>
                            </Link>
                        </div>
                    </aside>
                </div>
            </main>
        </div>
    );
}

export default function PaginaMeuPerfil() {
    return (
        <Suspense fallback={
            <div className="mx-auto max-w-6x1 px-6 py-16 text-sm text-texto-suave">
                Carregando seu Perfil...
            </div>
        }>
            <ConteudOPeril />
        </Suspense>
    )
}
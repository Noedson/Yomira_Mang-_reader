"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import type { UsuarioLogado } from "@/infraestrutura/autenticacao/sessao";
import { acaoSair } from "@/infraestrutura/autenticacao/acoesAutenticacao";

interface PropriedadesMenuUsuario {
    usuario: UsuarioLogado;
}

const ROTULO_PAPEL: Record<UsuarioLogado["papel"], string> = {
    LEITOR: "Leitor",
    UPLOADER: "Publicador",
    MODERADOR: "Moderador",
    ADMINISTRADOR: "Administrador",
};

export function MenuUsuario({ usuario }: PropriedadesMenuUsuario) {
    const [aberto, setAberto] = useState(false);
    const containerRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (!aberto) return;

        function aoClicarFora(evento: MouseEvent) {
            if (
                containerRef.current &&
                !containerRef.current.contains(evento.target as Node)
            ) {
                setAberto(false);
            }
        }

        function aoPressionarTecla(evento: KeyboardEvent) {
            if (evento.key === "Escape") {
                setAberto(false);
            }
        }

        document.addEventListener("mousedown", aoClicarFora);
        document.addEventListener("keydown", aoPressionarTecla);
        return () => {
            document.removeEventListener("mousedown", aoClicarFora);
            document.removeEventListener("keydown", aoPressionarTecla);
        };
    }, [aberto]);

    const inicial =
        usuario.nomeExibicao.trim().charAt(0).toUpperCase() || "Y";

    const ehUploaderOuAcima =
        usuario.papel === "UPLOADER" ||
        usuario.papel === "MODERADOR" ||
        usuario.papel === "ADMINISTRADOR";

    const ehModeradorOuAcima =
        usuario.papel === "MODERADOR" || usuario.papel === "ADMINISTRADOR";

    const ehAdministrador = usuario.papel === "ADMINISTRADOR";

    return (
        <div ref={containerRef} className="relative">
            {/* Botão Avatar na Barra de Navegação */}
            <button
                type="button"
                onClick={() => setAberto((atual) => !atual)}
                aria-expanded={aberto}
                aria-haspopup="menu"
                title={`Menu de ${usuario.nomeExibicao}`}
                className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border border-marca/60 bg-marca-suave text-sm font-bold text-texto-principal shadow-md shadow-marca/15 transition hover:border-marca hover:bg-marca"
            >
                {inicial}
            </button>

            {/* Janelinha Suspensa */}
            {aberto && (
                <div
                    role="menu"
                    className="absolute right-0 mt-2.5 w-64 overflow-hidden rounded-2xl border border-borda bg-superficie shadow-2xl shadow-black/60"
                >
                    {/* Cabeçalho com Identidade */}
                    <div className="border-b border-borda-sutil px-4 py-3.5">
                        <div className="flex items-center justify-between gap-2">
                            <p className="truncate text-sm font-semibold text-texto-principal">
                                {usuario.nomeExibicao}
                            </p>
                            <span className="shrink-0 rounded-full bg-marca-suave px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-marca-hover">
                                {ROTULO_PAPEL[usuario.papel]}
                            </span>
                        </div>
                        <p className="mt-0.5 truncate text-xs text-texto-suave">
                            {usuario.email}
                        </p>
                    </div>

                    {/* Conta Pessoal (disponível para todos os usuários logados) */}
                    <div className="border-b border-borda-sutil p-1.5">
                        <Link
                            href="/perfil"
                            role="menuitem"
                            onClick={() => setAberto(false)}
                            className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm text-texto-secundario transition hover:bg-superficie-elevada hover:text-texto-principal"
                        >
                            <span className="text-marca" aria-hidden="true">
                                ◎
                            </span>
                            <span>Meu perfil</span>
                        </Link>
                    </div>

                    {/* Áreas de Autoridade (exibidas somente conforme o papel) */}
                    {ehUploaderOuAcima && (
                        <div className="border-b border-borda-sutil p-1.5">
                            <Link
                                href="/uploader"
                                role="menuitem"
                                onClick={() => setAberto(false)}
                                className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm text-texto-secundario transition hover:bg-superficie-elevada hover:text-texto-principal"
                            >
                                <span className="text-marca" aria-hidden="true">
                                    ✦
                                </span>
                                <span>Area de Publicação</span>
                            </Link>

                            {ehModeradorOuAcima && (
                                <Link
                                    href="/moderacao"
                                    role="menuitem"
                                    onClick={() => setAberto(false)}
                                    className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm text-texto-secundario transition hover:bg-superficie-elevada hover:text-texto-principal"
                                >
                                    <span
                                        className="text-acento-ciano"
                                        aria-hidden="true"
                                    >
                                        🛡
                                    </span>
                                    <span>Painel do Moderador</span>
                                </Link>
                            )}

                            {ehAdministrador && (
                                <Link
                                    href="/administracao"
                                    role="menuitem"
                                    onClick={() => setAberto(false)}
                                    className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm text-texto-secundario transition hover:bg-superficie-elevada hover:text-texto-principal"
                                >
                                    <span
                                        className="text-alerta"
                                        aria-hidden="true"
                                    >
                                        ⚙
                                    </span>
                                    <span>Painel do Administrador</span>
                                </Link>
                            )}
                        </div>
                    )}

                    {/* Rodapé: Sair */}
                    <div className="p-1.5">
                        <form action={acaoSair}>
                            <button
                                type="submit"
                                role="menuitem"
                                className="flex w-full cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2 text-left text-sm font-medium text-perigo transition hover:bg-perigo/10"
                            >
                                <span aria-hidden="true">↪</span>
                                <span>Sair</span>
                            </button>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}
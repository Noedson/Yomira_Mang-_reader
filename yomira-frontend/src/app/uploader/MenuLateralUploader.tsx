"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

interface PropriedadesMenuLateral {
    ehModeracaoOuAcima: boolean;
    mostrarGerenciarObras: boolean;
}

export function MenuLateralUploader({
    ehModeracaoOuAcima,
    mostrarGerenciarObras,
}: PropriedadesMenuLateral) {
    const caminhoAtual = usePathname();

    const rotuloObras = ehModeracaoOuAcima
        ? "✦ Gerenciar obras"
        : "✦ Corrigir capa";

    const itensMenu = [
        { href: "/uploader", rotulo: "+ Cadastrar obra" },
        { href: "/uploader/capitulos", rotulo: "+ Publicar capítulo" },
        { href: "/uploader/massa", rotulo: "+ Publicação em massa" },
        ...(mostrarGerenciarObras
            ? [{ href: "/uploader/obras", rotulo: rotuloObras }]
            : []),
        ...(ehModeracaoOuAcima
            ? [{ href: "/uploader/paginas", rotulo: "✦ Revisar páginas" }]
            : []),
    ];

    return (
        <nav className="mt-6 flex flex-col gap-1.5 text-sm">
            {itensMenu.map((item) => {
                const ativo = caminhoAtual === item.href;

                return (
                    <Link
                        key={item.href}
                        href={item.href}
                        className={
                            ativo
                                ? "rounded-lg bg-marca-suave px-3.5 py-2 font-medium text-texto-principal"
                                : "rounded-lg px-3.5 py-2 text-texto-secundario transition hover:bg-superficie-elevada hover:text-texto-principal"
                        }
                    >
                        {item.rotulo}
                    </Link>
                );
            })}

            <Link
                href="/"
                className="mt-2 border-t border-borda-sutil px-3.5 py-2 pt-3 text-texto-secundario transition hover:text-texto-principal"
            >
                ← Voltar ao Yomira
            </Link>
        </nav>
    );
}
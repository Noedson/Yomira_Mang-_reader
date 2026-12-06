"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

interface PropriedadesMenuLateral {
    mostrarCorrigirCapa: boolean;
}

export function MenuLateralUploader({
    mostrarCorrigirCapa,
}: PropriedadesMenuLateral) {
    const caminhoAtual = usePathname();

    const itensMenu = [
        { href: "/uploader", rotulo: "+ Cadastrar obra" },
        { href: "/uploader/capitulos", rotulo: "+ Publicar capítulo" },
        { href: "/uploader/massa", rotulo: "+ Publicação em massa" },
        ...(mostrarCorrigirCapa
            ? [{ href: "/uploader/obras", rotulo: "✦ Corrigir capa" }]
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
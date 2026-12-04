import { Suspense, type ReactNode } from "react";
import { redirect } from "next/navigation";
import { obterUsuarioLogado } from "@/infraestrutura/autenticacao/sessao";
import { listarObrasPublicas } from "@/infraestrutura/catalogo/catalogoApi";
import { MenuLateralUploader } from "./MenuLateralUploader";
import type { UsuarioLogado } from "@/infraestrutura/autenticacao/sessao";

const ROTULO_PAPEL: Record<UsuarioLogado["papel"], string> = {
    LEITOR: "Leitor",
    UPLOADER: "Publicador",
    MODERADOR: "Moderador",
    ADMINISTRADOR: "Administrador",
};

interface PropriedadesMenuUsuario {
    usuario: UsuarioLogado;
}

async function MolduraAutenticadaUploader({
    children,
}: {
    children: ReactNode;
}) {
    const usuario = await obterUsuarioLogado();

    if (
        !usuario ||
        !["UPLOADER", "MODERADOR", "ADMINISTRADOR"].includes(usuario.papel)
    ) {
        redirect("/");
    }

    const ehModeracaoOuAcima =
        usuario.papel === "MODERADOR" || usuario.papel === "ADMINISTRADOR";

    let mostrarGerenciarObras = ehModeracaoOuAcima;
    if (!ehModeracaoOuAcima) {
        const pagina = await listarObrasPublicas({ page: 0, size: 50 }).catch(
            () => null,
        );
        mostrarGerenciarObras = Boolean(
            pagina?.content.some((obra) => !obra.urlCapa),
        );
    }

    return (
        <main className="mx-auto grid max-w-7xl gap-8 px-6 py-10 lg:grid-cols-12">
            <aside className="rounded-2xl border border-borda-sutil bg-superficie p-5 lg:col-span-3 lg:self-start">
                <p className="text-xs font-semibold uppercase tracking-[0.2em] text-marca">
                    ✦ Área de publicação
                </p>
                <p className="mt-1 text-xs text-texto-suave">
                    Logado como {usuario.nomeExibicao} ({ROTULO_PAPEL[usuario.papel]})
                </p>

                <MenuLateralUploader
                    ehModeracaoOuAcima={ehModeracaoOuAcima}
                    mostrarGerenciarObras={mostrarGerenciarObras}
                />
            </aside>

            <section className="lg:col-span-9">{children}</section>
        </main>
    );
}

export default function LayoutUploader({ children }: { children: ReactNode }) {
    return (
        <Suspense
            fallback={
                <div className="mx-auto max-w-7xl px-6 py-16 text-sm text-texto-suave">
                    Carregando área de publicação...
                </div>
            }
        >
            <MolduraAutenticadaUploader>{children}</MolduraAutenticadaUploader>
        </Suspense>
    );
}
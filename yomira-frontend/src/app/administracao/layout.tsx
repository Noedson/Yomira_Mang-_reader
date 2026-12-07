import { Suspense, type ReactNode } from "react";
import { redirect } from "next/navigation";
import { obterUsuarioLogado } from "@/infraestrutura/autenticacao/sessao";
import { MenuLateralAdministracao } from "./MenuLateralAdministracao";

async function MolduraAutenticadaAdministracao({
    children,
}: {
    children: ReactNode;
}) {
    const usuario = await obterUsuarioLogado();

    if (!usuario || usuario.papel !== "ADMINISTRADOR") {
        redirect("/");
    }

    return (
        <main className="mx-auto grid max-w-7xl gap-8 px-6 py-10 lg:grid-cols-12">
            <aside className="rounded-2xl border border-borda-sutil bg-superficie p-5 lg:col-span-3 lg:self-start">
                <p className="text-xs font-semibold uppercase tracking-[0.2em] text-acento-ciano">
                    ✦ Área de administração
                </p>
                <p className="mt-1 text-xs text-texto-suave">
                    Logado como {usuario.nomeExibicao} (Administrador)
                </p>

                <MenuLateralAdministracao />
            </aside>

            <section className="lg:col-span-9">{children}</section>
        </main>
    );
}

export default function LayoutAdministracao({
    children,
}: {
    children: ReactNode;
}) {
    return (
        <Suspense
            fallback={
                <div className="mx-auto max-w-7xl px-6 py-16 text-sm text-texto-suave">
                    Carregando área de administração...
                </div>
            }
        >
            <MolduraAutenticadaAdministracao>
                {children}
            </MolduraAutenticadaAdministracao>
        </Suspense>
    );
}
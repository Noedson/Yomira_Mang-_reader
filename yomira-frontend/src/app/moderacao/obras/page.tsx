import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import {
    obterTokenSessao,
    obterUsuarioLogado,
} from "@/infraestrutura/autenticacao/sessao";
import {
    listarGenerosPublicos,
    listarObrasPublicas,
} from "@/infraestrutura/catalogo/catalogoApi";
import { FormularioAlterarObra } from "@/app/uploader/obras/FormularioAlterarObra";

interface PropriedadesModeracaoObras {
    searchParams: Promise<{ obraId?: string }>;
}

async function ConteudoModeracaoObras({
    searchParams,
}: PropriedadesModeracaoObras) {
    const [{ obraId }, tokenJwt, usuario, generos] = await Promise.all([
        searchParams,
        obterTokenSessao(),
        obterUsuarioLogado(),
        listarGenerosPublicos().catch(() => []),
    ]);

    if (
        !usuario ||
        (usuario.papel !== "MODERADOR" && usuario.papel !== "ADMINISTRADOR")
    ) {
        redirect("/");
    }

    const paginaObras = await listarObrasPublicas({
        page: 0,
        size: 50,
        tokenJwt,
    });

    return (
        <>
            <Link
                href="/moderacao/gerenciar-catalogo"
                className="inline-block text-xs font-medium text-acento-ciano hover:underline"
            >
                ← Voltar para Gerenciar catálogo
            </Link>

            <div className="mt-3">
                <span className="rounded-full bg-marca-suave px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-marca-hover">
                    Moderação & Administração
                </span>
                <h1 className="mt-2 font-editorial text-3xl font-semibold text-texto-principal">
                    Gerenciar obra
                </h1>
                <p className="mt-1 text-sm text-texto-secundario">
                    Edite metadados, gêneros e substitua a capa da obra em um
                    único lugar.
                </p>
            </div>

            <div className="mt-6">
                <FormularioAlterarObra
                    obras={paginaObras.content}
                    obraInicialId={obraId}
                    generosCatalogo={generos}
                    ehModeracaoOuAcima
                />
            </div>
        </>
    );
}

export default function PaginaModeracaoObras(props: PropriedadesModeracaoObras) {
    return (
        <Suspense
            fallback={
                <p className="text-sm text-texto-suave">
                    Carregando gerenciador de obra...
                </p>
            }
        >
            <ConteudoModeracaoObras searchParams={props.searchParams} />
        </Suspense>
    );
}

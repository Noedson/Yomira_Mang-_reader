import { Suspense } from "react";
import { redirect } from "next/navigation";
import { obterUsuarioLogado } from "@/infraestrutura/autenticacao/sessao";
import {
    listarGenerosPublicos,
    listarObrasPublicas,
} from "@/infraestrutura/catalogo/catalogoApi";
import { FormularioAlterarObra } from "./FormularioAlterarObra";

async function ConteudoGerenciarObras() {
    const [usuario, paginaObras, generos] = await Promise.all([
        obterUsuarioLogado(),
        listarObrasPublicas({ page: 0, size: 50 }),
        listarGenerosPublicos().catch(() => []),
    ]);

    if (!usuario) {
        redirect("/entrar");
    }

    const ehModeracaoOuAcima =
        usuario.papel === "MODERADOR" || usuario.papel === "ADMINISTRADOR";

    const obrasDisponiveis = ehModeracaoOuAcima
        ? paginaObras.content
        : paginaObras.content.filter((obra) => !obra.urlCapa);

    // Se for UPLOADER comum e não existir nenhuma obra com capa nula, bloqueia acesso
    if (!ehModeracaoOuAcima && obrasDisponiveis.length === 0) {
        redirect("/uploader");
    }

    return (
        <>
            <span className="rounded-full bg-marca-suave px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-marca-hover">
                {ehModeracaoOuAcima
                    ? "Moderação & Administração"
                    : "Correção de Capa Pendente"}
            </span>
            <h1 className="mt-2 font-editorial text-3xl font-semibold text-texto-principal">
                {ehModeracaoOuAcima ? "Gerenciar obras" : "Corrigir capa da obra"}
            </h1>
            <p className="mt-1 text-sm text-texto-secundario">
                {ehModeracaoOuAcima
                    ? "Edite metadados, gêneros e substitua a capa da obra em um único lugar."
                    : "Envie a imagem de capa da obra que ficou sem capa no momento do cadastro."}
            </p>

            <div className="mt-6">
                <FormularioAlterarObra
                    obras={obrasDisponiveis}
                    generosCatalogo={generos}
                    ehModeracaoOuAcima={ehModeracaoOuAcima}
                />
            </div>
        </>
    );
}

export default function PaginaGerenciarObras() {
    return (
        <Suspense
            fallback={
                <p className="text-sm text-texto-suave">
                    Carregando gerenciador de obras...
                </p>
            }
        >
            <ConteudoGerenciarObras />
        </Suspense>
    );
}
import { Suspense } from "react";
import { obterUsuarioLogado } from "@/infraestrutura/autenticacao/sessao";
import { listarObrasPublicas } from "@/infraestrutura/catalogo/catalogoApi";
import { FormularioGerenciarCapa } from "./FormularioGerenciarCapas";

async function ConteudoGerenciarCapas() {
    const [usuario, paginaObras] = await Promise.all([
        obterUsuarioLogado(),
        listarObrasPublicas({ page: 0, size: 50 }),
    ]);

    const ehModeracaoOuAcima =
        usuario?.papel === "MODERADOR" || usuario?.papel === "ADMINISTRADOR";

    const obrasDisponiveis = ehModeracaoOuAcima
        ? paginaObras.content
        : paginaObras.content.filter((obra) => !obra.urlCapa);

    return (
        <FormularioGerenciarCapa
            obrasDisponiveis={obrasDisponiveis}
            ehModeracaoOuAcima={ehModeracaoOuAcima}
        />
    );
}

export default function PaginaGerenciarCapas() {
    return (
        <>
            <h1 className="font-editorial text-3xl font-semibold text-texto-principal">
                Gerenciar capas do catálogo
            </h1>
            <div className="mt-6">
                <Suspense
                    fallback={
                        <p className="text-sm text-texto-suave">
                            Carregando gerenciador de capas...
                        </p>
                    }
                >
                    <ConteudoGerenciarCapas />
                </Suspense>
            </div>
        </>
    );
}
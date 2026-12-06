import { Suspense } from "react";
import {
    CatalogoVitrine,
    type FiltrosCatalogo,
} from "@/componentes/CatalogoVitrine";

interface PropriedadesGerenciarCatalogo {
    searchParams: Promise<FiltrosCatalogo>;
}

export default function PaginaGerenciarCatalogo(
    props: PropriedadesGerenciarCatalogo,
) {
    return (
        <Suspense
            fallback={
                <p className="text-sm text-texto-suave">
                    Carregando gerenciador do catálogo...
                </p>
            }
        >
            <CatalogoVitrine
                searchParams={props.searchParams}
                rotaBase="/moderacao/gerenciar-catalogo"
                modoModeracao
            />
        </Suspense>
    );
}

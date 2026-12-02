import { Suspense } from "react";
import { listarObrasPublicas } from "@/infraestrutura/catalogo/catalogoApi";
import { FormularioPublicarCapitulo } from "./FormularioPublicarCapitulo";

interface PropriedadesPagina {
    searchParams: Promise<{ obraId?: string }>;
}

async function ConteudoPublicarCapitulo({
    searchParams,
}: PropriedadesPagina) {
    const [parametros, paginaObras] = await Promise.all([
        searchParams,
        listarObrasPublicas({ page: 0, size: 50 }),
    ]);

    return (
        <FormularioPublicarCapitulo
            obras={paginaObras.content}
            obraInicialId={parametros.obraId}
        />
    );
}

export default function PaginaPublicarCapitulo(props: PropriedadesPagina) {
    return (
        <>
            <h1 className="font-editorial text-3xl font-semibold text-texto-principal">
                Publicar novo capítulo
            </h1>
            <div className="mt-6">
                <Suspense
                    fallback={
                        <p className="text-sm text-texto-suave">Carregando obras...</p>
                    }
                >
                    <ConteudoPublicarCapitulo searchParams={props.searchParams} />
                </Suspense>
            </div>
        </>
    );
}
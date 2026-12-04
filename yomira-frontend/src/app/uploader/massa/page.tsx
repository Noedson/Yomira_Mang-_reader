import { Suspense } from "react";
import { listarObrasPublicas } from "@/infraestrutura/catalogo/catalogoApi";
import { FormularioPublicacaoEmMassa } from "./FormularioPublicacaoEmMassa";

interface PropriedadesPagina {
    searchParams: Promise<{ obraId?: string }>;
}

async function ConteudoPublicacaoEmMassa({
    searchParams,
}: PropriedadesPagina) {
    const [parametros, paginaObras] = await Promise.all([
        searchParams,
        listarObrasPublicas({ page: 0, size: 50 }),
    ]);

    return (
        <FormularioPublicacaoEmMassa
            obras={paginaObras.content}
            obraInicialId={parametros.obraId}
        />
    );
}

export default function PaginaPublicacaoEmMassa(props: PropriedadesPagina) {
    return (
        <>
            <h1 className="font-editorial text-3xl font-semibold text-texto-principal">
                Publicação em massa
            </h1>
            <p className="mt-1 text-sm text-texto-secundario">
                Importe uma pasta com subpastas por capítulo ou monte a fila manualmente.
                Capítulos já existentes serão pulados e os seguidores receberão uma única
                notificação ao final.
            </p>
            <div className="mt-6">
                <Suspense
                    fallback={
                        <p className="text-sm text-texto-suave">Carregando obras...</p>
                    }
                >
                    <ConteudoPublicacaoEmMassa searchParams={props.searchParams} />
                </Suspense>
            </div>
        </>
    );
}
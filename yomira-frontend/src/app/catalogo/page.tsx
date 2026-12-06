import { Suspense } from "react";
import {
    CatalogoVitrine,
    type FiltrosCatalogo,
} from "@/componentes/CatalogoVitrine";

interface PropriedadesPaginaCatalogo {
    searchParams: Promise<FiltrosCatalogo>;
}

export default function PaginaCatalogo(props: PropriedadesPaginaCatalogo) {
    return (
        <main>
            <Suspense
                fallback={
                    <div className="mx-auto max-w-7xl px-6 py-20 text-sm text-texto-suave">
                        Carregando acervo Yomira...
                    </div>
                }
            >
                <CatalogoVitrine
                    searchParams={props.searchParams}
                    rotaBase="/catalogo"
                    modoModeracao={false}
                />
            </Suspense>
        </main>
    );
}

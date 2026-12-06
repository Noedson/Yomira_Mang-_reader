import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import {
    obterTokenSessao,
    obterUsuarioLogado,
} from "@/infraestrutura/autenticacao/sessao";
import {
    listarCapitulosDaObra,
    listarObrasPublicas,
    type CapituloResumo,
} from "@/infraestrutura/catalogo/catalogoApi";
import { buscarCapituloPorId } from "@/infraestrutura/leitura/leituraApi";
import { PainelRevisaoPaginas } from "@/app/uploader/paginas/PainelRevisao";

interface PropriedadesModeracaoPaginas {
    searchParams: Promise<{ obraId?: string }>;
}

async function ConteudoRevisaoPaginasModeracao({
    searchParams,
}: PropriedadesModeracaoPaginas) {
    const [{ obraId }, usuario, tokenJwt] = await Promise.all([
        searchParams,
        obterUsuarioLogado(),
        obterTokenSessao(),
    ]);

    if (
        !usuario ||
        !tokenJwt ||
        (usuario.papel !== "MODERADOR" && usuario.papel !== "ADMINISTRADOR")
    ) {
        redirect("/");
    }

    const paginaObras = await listarObrasPublicas({
        page: 0,
        size: 50,
        tokenJwt,
    });

    const obras = paginaObras.content;
    const obraSelecionada =
        (obraId ? obras.find((o) => o.id === obraId) : undefined) ?? obras[0];

    let capitulosIniciais: CapituloResumo[] = [];
    let ordensIniciais: number[] = [];

    if (obraSelecionada) {
        try {
            capitulosIniciais = await listarCapitulosDaObra(
                obraSelecionada.id,
                tokenJwt,
            );
            if (capitulosIniciais[0]) {
                const detalhe = await buscarCapituloPorId(
                    capitulosIniciais[0].id,
                    tokenJwt,
                );
                ordensIniciais = detalhe.paginas.map((p) => p.ordem);
            }
        } catch {
            capitulosIniciais = [];
            ordensIniciais = [];
        }
    }

    return (
        <PainelRevisaoPaginas
            obras={obras}
            obraInicialId={obraSelecionada?.id}
            capitulosIniciais={capitulosIniciais}
            ordensIniciais={ordensIniciais}
            exigeMotivo={usuario.papel === "MODERADOR"}
        />
    );
}

export default function PaginaRevisaoModeracao(
    props: PropriedadesModeracaoPaginas,
) {
    return (
        <>
            <Link
                href="/moderacao/gerenciar-catalogo"
                className="inline-block text-xs font-medium text-acento-ciano hover:underline"
            >
                ← Voltar para Gerenciar catálogo
            </Link>

            <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                    <span className="rounded-full bg-marca-suave px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-marca-hover">
                        Exclusivo Moderação & Administração
                    </span>
                    <h1 className="mt-2 font-editorial text-3xl font-semibold text-texto-principal">
                        Leitura de inspeção e correção de páginas
                    </h1>
                    <p className="mt-1 text-sm text-texto-secundario">
                        Leia os capítulos publicados, inspecione páginas
                        defeituosas e realize substituições auditadas sem
                        derrubar o capítulo.
                    </p>
                </div>
            </div>

            <div className="mt-6">
                <Suspense
                    fallback={
                        <p className="text-sm text-texto-suave">
                            Carregando leitor de inspeção da moderação...
                        </p>
                    }
                >
                    <ConteudoRevisaoPaginasModeracao
                        searchParams={props.searchParams}
                    />
                </Suspense>
            </div>
        </>
    );
}

import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import { obterTokenSessao } from "@/infraestrutura/autenticacao/sessao";
import {
    buscarCapituloPorId,
    buscarProgressoLeitura,
} from "@/infraestrutura/leitura/leituraApi";
import {
    buscarObraPorId,
    listarCapitulosDaObra,
} from "@/infraestrutura/catalogo/catalogoApi";
import { ErroApiYomira } from "@/infraestrutura/api/problemDetail";
import { LeitorCapitulo } from "./LeitorCapitulo";

const REGEX_UUID =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

interface PropriedadesPaginaLeitor {
    params: Promise<{ capituloId: string }>;
}

async function ConteudoLeitor({ params }: PropriedadesPaginaLeitor) {
    const { capituloId } = await params;

    if (!REGEX_UUID.test(capituloId)) {
        notFound();
    }

    const tokenJwt = await obterTokenSessao();
    if (!tokenJwt) {
        redirect("/entrar");
    }

    let capitulo;
    try {
        capitulo = await buscarCapituloPorId(capituloId, tokenJwt);
    } catch (erro) {
        if (erro instanceof ErroApiYomira && erro.status === 404) {
            notFound();
        }
        if (
            erro instanceof ErroApiYomira &&
            (erro.status === 401 || erro.status === 403)
        ) {
            redirect("/entrar");
        }
        throw erro;
    }

    if (capitulo.paginas.length === 0) {
        notFound();
    }

    const [obra, capitulosDaObra, progressoSalvo] = await Promise.all([
        buscarObraPorId(capitulo.obraId),
        listarCapitulosDaObra(capitulo.obraId, tokenJwt),
        buscarProgressoLeitura(capitulo.obraId, tokenJwt),
    ]);

    const indiceAtual = capitulosDaObra.findIndex((c) => c.id === capitulo.id);
    const capituloAnteriorId =
        indiceAtual > 0 ? capitulosDaObra[indiceAtual - 1].id : null;
    const proximoCapituloId =
        indiceAtual >= 0 && indiceAtual < capitulosDaObra.length - 1
            ? capitulosDaObra[indiceAtual + 1].id
            : null;

    const paginaInicial =
        progressoSalvo?.capituloId === capitulo.id
            ? progressoSalvo.paginaAtual
            : 1;

    // Passamos apenas os números de ordem (sem expor URLs assinadas do MinIO no HTML)
    const ordensPaginas = capitulo.paginas.map((p) => p.ordem);

    return (
        <LeitorCapitulo
            obraId={obra.id}
            tituloObra={obra.titulo}
            capituloId={capitulo.id}
            numeroCapitulo={capitulo.numero}
            tituloCapitulo={capitulo.titulo}
            ordensPaginas={ordensPaginas}
            capitulosDaObra={capitulosDaObra}
            capituloAnteriorId={capituloAnteriorId}
            proximoCapituloId={proximoCapituloId}
            paginaInicial={paginaInicial}
        />
    );
}

export default function PaginaLeitor(props: PropriedadesPaginaLeitor) {
    return (
        <Suspense
            fallback={
                <div className="flex min-h-screen items-center justify-center bg-leitor-fundo text-sm text-texto-suave">
                    Preparando leitor seguro...
                </div>
            }
        >
            <ConteudoLeitor params={props.params} />
        </Suspense>
    );
}
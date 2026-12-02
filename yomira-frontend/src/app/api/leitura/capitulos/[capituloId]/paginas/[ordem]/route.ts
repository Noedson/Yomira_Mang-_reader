import { NextResponse } from "next/server";
import { obterTokenSessao } from "@/infraestrutura/autenticacao/sessao";
import { buscarCapituloPorId } from "@/infraestrutura/leitura/leituraApi";
import { ErroApiYomira } from "@/infraestrutura/api/problemDetail";

const REGEX_UUID =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

interface ContextoRota {
    params: Promise<{
        capituloId: string;
        ordem: string;
    }>;
}

export async function GET(_requisicao: Request, { params }: ContextoRota) {
    const { capituloId, ordem } = await params;
    const numeroOrdem = Number(ordem);

    if (
        !REGEX_UUID.test(capituloId) ||
        !Number.isInteger(numeroOrdem) ||
        numeroOrdem < 1
    ) {
        return NextResponse.json(
            { detail: "Parâmetros de página inválidos." },
            { status: 400 },
        );
    }

    const tokenJwt = await obterTokenSessao();
    if (!tokenJwt) {
        return NextResponse.json(
            { detail: "Autenticação obrigatória para acessar páginas." },
            { status: 401 },
        );
    }

    try {
        const capitulo = await buscarCapituloPorId(capituloId, tokenJwt);
        const pagina = capitulo.paginas.find((p) => p.ordem === numeroOrdem);

        if (!pagina) {
            return NextResponse.json(
                { detail: "Página não encontrada neste capítulo." },
                { status: 404 },
            );
        }

        const respostaStorage = await fetch(pagina.urlImagem, {
            cache: "no-store",
        });

        if (!respostaStorage.ok || !respostaStorage.body) {
            return NextResponse.json(
                { detail: "Falha ao carregar mídia da página." },
                { status: 502 },
            );
        }

        const contentType =
            respostaStorage.headers.get("content-type") ?? "image/webp";

        return new NextResponse(respostaStorage.body, {
            status: 200,
            headers: {
                "Content-Type": contentType,
                "Cache-Control": "private, no-store, max-age=0",
                "X-Content-Type-Options": "nosniff",
            },
        });
    } catch (erro) {
        if (erro instanceof ErroApiYomira) {
            return NextResponse.json(
                { detail: erro.message },
                { status: erro.status },
            );
        }
        return NextResponse.json(
            { detail: "Erro interno ao processar página." },
            { status: 500 },
        );
    }
}

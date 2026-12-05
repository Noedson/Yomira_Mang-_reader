import { NextResponse } from "next/server";
import { obterTokenSessao } from "@/infraestrutura/autenticacao/sessao";
import { requisitarApiServidor } from "@/infraestrutura/api/clienteServidor";
import { ErroApiYomira } from "@/infraestrutura/api/problemDetail";
import type {
    CapituloCriadoReposta,
    ResultadoItemLote,
} from "@/infraestrutura/catalogo/acoesUploader";

export async function POST(requisicao: Request) {
    const tokenJwt = await obterTokenSessao();
    if (!tokenJwt) {
        return NextResponse.json<ResultadoItemLote>(
            { status: "erro", mensagem: "Sua sessão expirou. Faça login novamente." },
            { status: 401 },
        );
    }

    const formData = await requisicao.formData();
    const obraId = String(formData.get("obraId") ?? "").trim();
    const numeroTexto = String(formData.get("numero") ?? "").trim().replace(",", ".");
    const tituloBruto = String(formData.get("titulo") ?? "").trim();
    const numero = Number(numeroTexto);
    const titulo = tituloBruto || null;

    const arquivosValidos = formData
        .getAll("arquivos")
        .filter((item): item is File => item instanceof File && item.size > 0);

    if (!obraId || !numeroTexto || Number.isNaN(numero) || numero < 0 || arquivosValidos.length === 0) {
        return NextResponse.json<ResultadoItemLote>(
            { status: "erro", mensagem: "Dados ou páginas do capítulo inválidos." },
            { status: 400 },
        );
    }

    try {
        const capituloCriado = await requisitarApiServidor<CapituloCriadoReposta>(
            `/api/v1/capitulos/obras/${encodeURIComponent(obraId)}`,
            {
                method: "POST",
                tokenJwt,
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ numero, titulo }),
            },
        );

        const formPaginas = new FormData();
        for (const pagina of arquivosValidos) {
            formPaginas.append("arquivos", pagina);
        }

        const capituloComPaginas = await requisitarApiServidor<CapituloCriadoReposta>(
            `/api/v1/capitulos/${encodeURIComponent(capituloCriado.id)}/paginas?notificar=false`,
            {
                method: "PUT",
                tokenJwt,
                body: formPaginas,
            },
        );

        const totalPersistido = capituloComPaginas.paginas?.length ?? 0;
        if (totalPersistido === 0) {
            return NextResponse.json<ResultadoItemLote>({
                status: "erro",
                mensagem: "O capítulo foi criado, mas nenhuma página foi confirmada.",
            });
        }

        return NextResponse.json<ResultadoItemLote>({
            status: "publicado",
            capituloId: capituloCriado.id,
            mensagem: `${totalPersistido} página(s) enviada(s).`,
        });
    } catch (erro) {
        if (erro instanceof ErroApiYomira) {
            const detalhe = erro.problema.detail ?? "Erro ao publicar capítulo.";
            if (detalhe.toLowerCase().includes("já existe um capitulo")) {
                return NextResponse.json<ResultadoItemLote>({
                    status: "duplicado",
                    mensagem: "Já existe na obra (pulado).",
                });
            }
            return NextResponse.json<ResultadoItemLote>({ status: "erro", mensagem: detalhe });
        }
        return NextResponse.json<ResultadoItemLote>({
            status: "erro",
            mensagem: "Erro inesperado ao enviar capítulo.",
        });
    }
}
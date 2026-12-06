import { NextResponse } from "next/server";
import { obterTokenSessao } from "@/infraestrutura/autenticacao/sessao";
import { requisitarApiServidor } from "@/infraestrutura/api/clienteServidor";
import { ErroApiYomira } from "@/infraestrutura/api/problemDetail";
import type {
    CapituloCriadoReposta,
    ResultadoItemLote,
} from "@/infraestrutura/catalogo/acoesUploader";

const LIMITE_DIVIDIR_BLOCOS = 25;
const TAMANHO_BLOCO = 20;
const CONCORRENCIA_BLOCOS = 3;

async function enviarEmBlocosEMerge(
    capituloId: string,
    arquivos: File[],
    tokenJwt: string,
): Promise<CapituloCriadoReposta> {
    const blocos: File[][] = [];
    for (let i = 0; i < arquivos.length; i += TAMANHO_BLOCO) {
        blocos.push(arquivos.slice(i, i + TAMANHO_BLOCO));
    }

    const urlsPorBloco: string[][] = new Array(blocos.length);
    let proximoIndice = 0;

    async function executarWorker() {
        while (proximoIndice < blocos.length) {
            const indiceAtual = proximoIndice++;
            const formBloco = new FormData();
            for (const pagina of blocos[indiceAtual]) {
                formBloco.append("arquivos", pagina);
            }
            urlsPorBloco[indiceAtual] = await requisitarApiServidor<string[]>(
                `/api/v1/capitulos/${encodeURIComponent(capituloId)}/paginas/bloco`,
                {
                    method: "POST",
                    tokenJwt,
                    body: formBloco,
                },
            );
        }
    }

    const totalWorkers = Math.min(CONCORRENCIA_BLOCOS, blocos.length);
    await Promise.all(Array.from({ length: totalWorkers }, () => executarWorker()));

    const urlsOrdenadas = urlsPorBloco.flat();
    return requisitarApiServidor<CapituloCriadoReposta>(
        `/api/v1/capitulos/${encodeURIComponent(capituloId)}/paginas/finalizar?notificar=false`,
        {
            method: "PUT",
            tokenJwt,
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(urlsOrdenadas),
        },
    );
}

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

            let capituloComPaginas: CapituloCriadoReposta;
            if (arquivosValidos.length > LIMITE_DIVIDIR_BLOCOS) {
                capituloComPaginas = await enviarEmBlocosEMerge(
                    capituloCriado.id,
                    arquivosValidos,
                    tokenJwt,
                );
            } else {
                const formPaginas = new FormData();
                for (const pagina of arquivosValidos) {
                    formPaginas.append("arquivos", pagina);
                }

                capituloComPaginas = await requisitarApiServidor<CapituloCriadoReposta>(
                    `/api/v1/capitulos/${encodeURIComponent(capituloCriado.id)}/paginas?notificar=false`,
                    {
                        method: "PUT",
                        tokenJwt,
                        body: formPaginas,
                    },
                );
            }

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
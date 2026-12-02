"use server";

import { listarCapitulosDaObra, type CapituloResumo, type ObraResumo } from "./catalogoApi";
import { buscarCapituloPorId } from "@/infraestrutura/leitura/leituraApi";
import { revalidatePath } from "next/cache";
import { requisitarApiServidor } from "@/infraestrutura/api/clienteServidor";
import { ErroApiYomira } from "@/infraestrutura/api/problemDetail";
import { obterTokenSessao, obterUsuarioLogado } from "@/infraestrutura/autenticacao/sessao";
import type { ObraResumo } from "./catalogoApi";

export interface EstadoCadastroObra {
    erro?: string;
    sucesso?: string;
    slugCriado?: string;
    obraCriada?: string;
}

export async function acaoCadastrarObraComCapa(
    _estadoAnterior: EstadoCadastroObra,
    formData: FormData,
): Promise<EstadoCadastroObra> {
    const tokenJwt = await obterTokenSessao();
    if (!tokenJwt) {
        return { erro: "Sua sessão expirou. Faça login novamente." };
    }

    const titulo = String(formData.get("titulo") ?? "").trim();
    const sinopse = String(formData.get("sinopse") ?? "").trim() || null;
    const autor = String(formData.get("autor") ?? "").trim() || null;
    const artista = String(formData.get("artista") ?? "").trim() || null;
    const tipo = String(formData.get("tipo") ?? "MANGA");
    const status = String(formData.get("status") ?? "EM_LANCAMENTO");
    const arquivoCapa = formData.get("capa");

    if (!titulo) {
        return { erro: "O título da obra é obrigatório." };
    }

    try {
        const obraCriada = await requisitarApiServidor<ObraResumo>(
            "/api/v1/catalogo/obras",
            {
                method: "POST",
                tokenJwt,
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    titulo,
                    sinopse,
                    autor,
                    artista,
                    tipo,
                    status,
                }),
            },
        );

        if (arquivoCapa instanceof File && arquivoCapa.size > 0) {
            const formCapa = new FormData();
            formCapa.append("arquivo", arquivoCapa);

            await requisitarApiServidor<ObraResumo>(
                `/api/v1/catalogo/obras/${obraCriada.id}/capa`,
                {
                    method: "PATCH",
                    tokenJwt,
                    body: formCapa,
                },
            );
        }

        revalidatePath("/");
        return {
            sucesso: `Obra "${obraCriada.titulo}" publicada com sucesso!`,
            slugCriado: obraCriada.slug,
            obraCriada: obraCriada.id,
        };
    } catch (erro) {
        if (erro instanceof ErroApiYomira) {
            return {
                erro:
                    erro.problema.detail ??
                    "Não foi possível cadastrar a obra. Verifique suas permissões.",
            };
        }
        return { erro: "Erro inesperado ao comunicar com o servidor." };
    }
}

export interface CapituloCriadoReposta {
    id: string;
    obraId: string;
    numero: number;
    titulo: string | null;
}

export interface EstadoPublicacaoCapitulo {
    erro?: string
    sucesso?: string
    capituloCriado?: string
}

export async function acaoPublicarCapitulosComPagina(
    _estadoAnterior: EstadoPublicacaoCapitulo,
    formData: FormData
): Promise<EstadoPublicacaoCapitulo> {

    const tokenJwt = await obterTokenSessao();
    if (!tokenJwt) {
        return { erro: "Sua Sessão expirou. Faça Login novamente." };
    }

    const obraId = String(formData.get("obraId") ?? "").trim();
    const numeroTexto = String(formData.get("numero") ?? "").trim();
    const titulo = String(formData.get("titulo") ?? "").trim() || null;
    const entradaPaginas = formData.getAll("paginas");

    if (!obraId) {
        return { erro: "Selecione a obra antes de pulicar o capitulo" }
    }

    const numero = Number(numeroTexto);

    if (!numeroTexto || Number.isNaN(numero) || numero < 0) {
        return { erro: "Informe um número de capitulo valido" }
    }

    const arquivosValidos = entradaPaginas.filter(
        (item): item is File => item instanceof File && item.size > 0,
    );

    if (arquivosValidos.length === 0) {
        return {
            erro: "Selecione pelo menos 1 pagina para pulicar"
        };
    }

    try {
        const capituloCriado = await requisitarApiServidor<CapituloCriadoReposta>(
            `/api/v1/capitulos/obras/${encodeURIComponent(obraId)}`,
            {
                method: "POST",
                tokenJwt,
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    numero,
                    titulo,
                }),
            },
        );

        const formPaginas = new FormData();
        for (const pagina of arquivosValidos) {
            formPaginas.append("arquivos", pagina);
        }

        await requisitarApiServidor<CapituloCriadoReposta>(
            `/api/v1/capitulos/${encodeURIComponent(capituloCriado.id)}/paginas`,
            {
                method: "PUT",
                tokenJwt,
                body: formPaginas,
            },
        );

        revalidatePath("/")
        return {
            sucesso: `Capitulo ${numeroTexto} publicado com ${arquivosValidos.length} paginas`, capituloCriado: capituloCriado.id
        };
    } catch (erro) {
        if (erro instanceof ErroApiYomira) {
            return {
                erro:
                    erro.problema.detail ??
                    "Não foi possivel publicar capitulo. Verifique os arquivos e tente novamente"
            };
        }
        return { erro: "Erro Inesperado" }
    }

}

export interface EstadoAtualizacaoCapa {
    erro?: string;
    sucesso?: string;
    novaUrlCapa?: string;
}

export async function acaoAtualizarCapaObraExistente(
    _estadoAnterio: EstadoAtualizacaoCapa,
    formData: FormData,
): Promise<EstadoAtualizacaoCapa> {

    const [tokenJwt, usuario] = await Promise.all([
        obterTokenSessao(),
        obterUsuarioLogado(),
    ]);

    if (!tokenJwt || !usuario) {
        return { erro: "Sua sessão expirou. Fala login novamnte" };
    }

    const obraId = String(formData.get("obraId") ?? "").trim();
    const arquivoCapa = formData.get("capa");

    if (!obraId) {
        return { erro: "Selecione a obra que receberá a capa." }
    }

    if (!(arquivoCapa instanceof File) || arquivoCapa.size === 0) {
        return { erro: "Selecione um arquivo de Imagem (PNG, JPEG, WebP)." };
    }

    const ehModeracao = usuario.papel === "MODERADOR" || usuario.papel === "ADMINISTRADOR";

    // A Moderacao usa PUT; Uploader usa Patch

    const methodHttp = ehModeracao ? "PUT" : "PATCH";

    try {
        const formCapa = new FormData();
        formCapa.append("arquivo", arquivoCapa);

        const obraAtualizada = await requisitarApiServidor<ObraResumo>(
            `/api/v1/catalogo/obras/${encodeURIComponent(obraId)}/capa`,
            {
                method: methodHttp,
                tokenJwt,
                body: formCapa,
            },
        );
        revalidatePath("/")
        revalidatePath("/uploader/capas");

        return {
            sucesso: `Capa d obra"${obraAtualizada.titulo}" atualizada`,
            novaUrlCapa: obraAtualizada.urlCapa ?? undefined,
        }
    } catch (erro) {
        if (erro instanceof ErroApiYomira) {
            return {
                erro:
                    erro.problema.detail ??
                    `Não foi possivel atualizar a capa desta obra: ${erro.problema.detail}`
            };
        }
        return { erro: "Erro inesperado" }
    }



}

export async function acaoListarCapitulosModeracao(
    obraId: string,
): Promise<CapituloResumo[]> {
    const tokenJwt = await obterTokenSessao();
    if (!tokenJwt || !obraId) return [];
    return listarCapitulosDaObra(obraId, tokenJwt);
}

export async function acaoCarregarOrdensCapituloModeracao(
    capituloId: string,
): Promise<number[]> {
    const tokenJwt = await obterTokenSessao();
    if (!tokenJwt || !capituloId) return [];
    const detalhe = await buscarCapituloPorId(capituloId, tokenJwt);
    return detalhe.paginas.map((p) => p.ordem);
}

export interface ResultadoModeracaoPaginas {
    erro?: string;
    sucesso?: string;
    novasOrdens?: number[];
}

export async function acaoSubstituirPaginaIndividualModeracao(
    formData: FormData,
): Promise<ResultadoModeracaoPaginas> {
    const [tokenJwt, usuario] = await Promise.all([
        obterTokenSessao(),
        obterUsuarioLogado(),
    ]);

    if (!tokenJwt || !usuario) {
        return { erro: "Sua sessão expirou. Faça login novamente." };
    }
    if (usuario.papel !== "MODERADOR" && usuario.papel !== "ADMINISTRADOR") {
        return { erro: "Apenas a Moderação pode substituir páginas publicadas." };
    }

    const capituloId = String(formData.get("capituloId") ?? "").trim();
    const ordem = Number(formData.get("ordem"));
    const motivo = String(formData.get("motivo") ?? "").trim();
    const arquivo = formData.get("arquivo");

    if (!capituloId || !Number.isInteger(ordem) || ordem < 1) {
        return { erro: "Capítulo ou número da página inválido." };
    }
    if (usuario.papel === "MODERADOR" && !motivo) {
        return { erro: "O motivo é obrigatório para ações da Moderação." };
    }
    if (!(arquivo instanceof File) || arquivo.size === 0) {
        return { erro: "Selecione a nova imagem da página (PNG, JPEG ou WebP)." };
    }

    try {
        const corpo = new FormData();
        corpo.append("arquivo", arquivo);
        if (motivo) {
            corpo.append("motivo", motivo);
        }

        const atualizado = await requisitarApiServidor<{
            paginas: { ordem: number }[];
        }>(
            `/api/v1/capitulos/${encodeURIComponent(capituloId)}/paginas/${ordem}`,
            {
                method: "PATCH",
                tokenJwt,
                body: corpo,
            },
        );

        revalidatePath(`/ler/${capituloId}`);
        return {
            sucesso: `Página #${ordem} substituída e registrada na auditoria!`,
            novasOrdens: atualizado.paginas.map((p) => p.ordem),
        };
    } catch (erro) {
        if (erro instanceof ErroApiYomira) {
            return { erro: erro.message };
        }
        return { erro: "Erro inesperado ao substituir a página." };
    }
}

export async function acaoSubstituirLotePaginasModeracao(
    formData: FormData,
): Promise<ResultadoModeracaoPaginas> {
    const [tokenJwt, usuario] = await Promise.all([
        obterTokenSessao(),
        obterUsuarioLogado(),
    ]);

    if (!tokenJwt || !usuario) {
        return { erro: "Sua sessão expirou. Faça login novamente." };
    }
    if (usuario.papel !== "MODERADOR" && usuario.papel !== "ADMINISTRADOR") {
        return { erro: "Apenas a Moderação pode substituir páginas publicadas." };
    }

    const capituloId = String(formData.get("capituloId") ?? "").trim();
    const motivo = String(formData.get("motivo") ?? "").trim();
    const arquivos = formData
        .getAll("paginas")
        .filter((item): item is File => item instanceof File && item.size > 0);

    if (!capituloId) {
        return { erro: "Selecione um capítulo válido." };
    }
    if (usuario.papel === "MODERADOR" && !motivo) {
        return { erro: "O motivo é obrigatório para ações da Moderação." };
    }
    if (arquivos.length === 0) {
        return { erro: "Selecione pelo menos 1 página para substituir o capítulo." };
    }

    try {
        const corpo = new FormData();
        for (const arq of arquivos) {
            corpo.append("arquivos", arq);
        }
        if (motivo) {
            corpo.append("motivo", motivo);
        }

        const atualizado = await requisitarApiServidor<{
            paginas: { ordem: number }[];
        }>(
            `/api/v1/capitulos/${encodeURIComponent(capituloId)}/paginas/moderacao`,
            {
                method: "PUT",
                tokenJwt,
                body: corpo,
            },
        );

        revalidatePath(`/ler/${capituloId}`);
        return {
            sucesso: `Capítulo regravado com ${atualizado.paginas.length} página(s) e registrado na auditoria!`,
            novasOrdens: atualizado.paginas.map((p) => p.ordem),
        };
    } catch (erro) {
        if (erro instanceof ErroApiYomira) {
            return { erro: erro.message };
        }
        return { erro: "Erro inesperado ao substituir as páginas do capítulo." };
    }
}
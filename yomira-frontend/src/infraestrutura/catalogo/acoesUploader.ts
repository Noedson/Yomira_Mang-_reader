"use server";

import { listarCapitulosDaObra, type CapituloResumo, type ObraResumo } from "./catalogoApi";
import { buscarCapituloPorId } from "@/infraestrutura/leitura/leituraApi";
import { revalidatePath } from "next/cache";
import { requisitarApiServidor } from "@/infraestrutura/api/clienteServidor";
import { ErroApiYomira } from "@/infraestrutura/api/problemDetail";
import { obterTokenSessao, obterUsuarioLogado } from "@/infraestrutura/autenticacao/sessao";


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
    paginas?: { ordem: number }[]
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

export async function acaoRemoverPaginasModeracao(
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
        return { erro: "Apenas a Moderação pode remover páginas publicadas." };
    }

    const capituloId = String(formData.get("capituloId") ?? "").trim();
    const ordensBrutas = formData
        .getAll("ordens")
        .map((v) => Number(v))
        .filter((n) => Number.isInteger(n) && n >= 1);
    const motivo = String(formData.get("motivo") ?? "").trim();

    if (!capituloId || ordensBrutas.length === 0) {
        return { erro: "Selecione pelo menos uma página válida para remover." };
    }
    if (usuario.papel === "MODERADOR" && !motivo) {
        return { erro: "O motivo é obrigatório para ações da Moderação." };
    }

    const params = new URLSearchParams();
    params.set("ordens", ordensBrutas.join(","));
    if (motivo) {
        params.set("motivo", motivo);
    }

    try {
        const atualizado = await requisitarApiServidor<{
            paginas: { ordem: number }[];
        }>(
            `/api/v1/capitulos/${encodeURIComponent(capituloId)}/paginas?${params.toString()}`,
            {
                method: "DELETE",
                tokenJwt,
            },
        );

        revalidatePath(`/ler/${capituloId}`);
        return {
            sucesso: `${ordensBrutas.length} página(s) removida(s) e reordenadas com sucesso!`,
            novasOrdens: atualizado.paginas.map((p) => p.ordem),
        };
    } catch (erro) {
        if (erro instanceof ErroApiYomira) {
            return { erro: erro.problema.detail ?? erro.message };
        }
        return { erro: "Erro inesperado ao remover as páginas." };
    }
}

export async function acaoAdicionarPaginaModeracao(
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
        return { erro: "Apenas a Moderação pode adicionar páginas." };
    }

    const capituloId = String(formData.get("capituloId") ?? "").trim();
    const posicaoTexto = String(formData.get("posicao") ?? "").trim();
    const motivo = String(formData.get("motivo") ?? "").trim();
    const arquivos = formData
        .getAll("arquivos")
        .filter((item): item is File => item instanceof File && item.size > 0);

    if (!capituloId) {
        return { erro: "Selecione um capítulo válido." };
    }
    if (arquivos.length === 0) {
        return { erro: "Selecione pelo menos uma imagem válida (PNG, JPEG ou WebP)." };
    }
    if (usuario.papel === "MODERADOR" && !motivo) {
        return { erro: "O motivo é obrigatório para ações da Moderação." };
    }

    try {
        const corpo = new FormData();
        for (const arq of arquivos) {
            corpo.append("arquivos", arq);
        }
        if (posicaoTexto) {
            corpo.append("posicao", posicaoTexto);
        }
        if (motivo) {
            corpo.append("motivo", motivo);
        }

        const atualizado = await requisitarApiServidor<{
            paginas: { ordem: number }[];
        }>(
            `/api/v1/capitulos/${encodeURIComponent(capituloId)}/paginas`,
            {
                method: "POST",
                tokenJwt,
                body: corpo,
            },
        );

        revalidatePath(`/ler/${capituloId}`);
        return {
            sucesso: `${arquivos.length} página(s) adicionada(s)! Total atual: ${atualizado.paginas.length} página(s).`,
            novasOrdens: atualizado.paginas.map((p) => p.ordem),
        };
    } catch (erro) {
        if (erro instanceof ErroApiYomira) {
            return { erro: erro.problema.detail ?? erro.message };
        }
        return { erro: "Erro inesperado ao adicionar as páginas." };
    }
}

export interface EstadoAlteracaoObra {
    erro?: string;
    sucesso?: string;
}

export async function acaoAlterarObra(
    _estadoAnterior: EstadoAlteracaoObra,
    formData: FormData,
): Promise<EstadoAlteracaoObra> {
    const [tokenJwt, usuario] = await Promise.all([
        obterTokenSessao(),
        obterUsuarioLogado(),
    ]);

    if (!tokenJwt || !usuario) {
        return { erro: "Sua sessão expirou. Faça login novamente." };
    }

    const obraId = String(formData.get("obraId") ?? "").trim();
    const arquivoCapa = formData.get("capa");
    const temNovaCapa = arquivoCapa instanceof File && arquivoCapa.size > 0;
    const ehModeracaoOuAcima =
        usuario.papel === "MODERADOR" || usuario.papel === "ADMINISTRADOR";

    if (!obraId) {
        return { erro: "Selecione uma obra válida." };
    }

    try {
        // Caso 1: UPLOADER comum -> só pode definir capa faltante (PATCH)
        if (!ehModeracaoOuAcima) {
            if (!temNovaCapa) {
                return {
                    erro: "Selecione um arquivo de capa (PNG, JPEG ou WebP).",
                };
            }
            const formCapa = new FormData();
            formCapa.append("arquivo", arquivoCapa);

            const obraComCapa = await requisitarApiServidor<ObraResumo>(
                `/api/v1/catalogo/obras/${encodeURIComponent(obraId)}/capa`,
                { method: "PATCH", tokenJwt, body: formCapa },
            );

            revalidatePath("/");
            revalidatePath(`/obras/${obraId}`);
            revalidatePath("/uploader", "layout");
            return {
                sucesso: `Capa da obra "${obraComCapa.titulo}" definida com sucesso!`,
            };
        }

        // Caso 2: MODERADOR / ADMINISTRADOR -> atualiza metadados + gêneros + capa opcional (PUT)
        const titulo = String(formData.get("titulo") ?? "").trim();
        const sinopse = String(formData.get("sinopse") ?? "").trim() || null;
        const autor = String(formData.get("autor") ?? "").trim() || null;
        const artista = String(formData.get("artista") ?? "").trim() || null;
        const tipo = String(formData.get("tipo") ?? "MANGA");
        const status = String(formData.get("status") ?? "EM_LANCAMENTO");
        const generosIds = formData
            .getAll("generosIds")
            .map((id) => String(id).trim())
            .filter(Boolean);

        if (!titulo) {
            return { erro: "O título da obra é obrigatório." };
        }

        const obraAtualizada = await requisitarApiServidor<ObraResumo>(
            `/api/v1/catalogo/obras/${encodeURIComponent(obraId)}`,
            {
                method: "PUT",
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

        if (generosIds.length > 0) {
            await requisitarApiServidor<ObraResumo>(
                `/api/v1/catalogo/obras/${encodeURIComponent(obraId)}/generos`,
                {
                    method: "PUT",
                    tokenJwt,
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify(generosIds),
                },
            );
        }

        if (temNovaCapa) {
            const formCapa = new FormData();
            formCapa.append("arquivo", arquivoCapa);

            await requisitarApiServidor<ObraResumo>(
                `/api/v1/catalogo/obras/${encodeURIComponent(obraId)}/capa`,
                { method: "PUT", tokenJwt, body: formCapa },
            );
        }

        revalidatePath("/");
        revalidatePath(`/obras/${obraId}`);
        revalidatePath("/uploader", "layout");

        return {
            sucesso: `Obra "${obraAtualizada.titulo}" atualizada com sucesso!`,
        };
    } catch (erro) {
        if (erro instanceof ErroApiYomira) {
            return {
                erro:
                    erro.problema.detail ??
                    "Não foi possível salvar as alterações da obra.",
            };
        }
        return { erro: "Erro inesperado ao atualizar a obra." };
    }
}

export interface ResultadoVisibilidadeObra {
    erro?: string,
    ativa?: boolean,
}

export async function acaoAlternarVisibilidadeDeObra(dados: {
    obraId: string;
    desejaAtivar: boolean;
    motivo?: string;
}): Promise<ResultadoVisibilidadeObra> {
    const [tokenJwt, usuario] = await Promise.all([
        obterTokenSessao(),
        obterUsuarioLogado(),]);

    if (!tokenJwt || !usuario) {
        return { erro: "Sua sessão expirou. Faça login novamente" }
    }

    if (usuario.papel !== "MODERADOR" && usuario.papel !== "ADMINISTRADOR") {
        return { erro: "Apenas a MOderação pode alterar a visibilidade da obra." }
    }

    const motivoLimpo = dados.motivo?.trim() ?? "";

    if (usuario.papel === "MODERADOR" && !motivoLimpo) {
        return { erro: "Informe o motivo para registrar na auditoria." };
    }

    const acaoRota = dados.desejaAtivar ? "reativar" : "desativar"

    try {
        const atualizada = await requisitarApiServidor<ObraResumo>(
            `/api/v1/catalogo/obras/${encodeURIComponent(dados.obraId)}/${acaoRota}`,
            {
                method: "PATCH",
                tokenJwt,
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(
                    motivoLimpo ? { motivo: motivoLimpo } : {},
                ),
            },
        );

        revalidatePath("/catalogo");
        revalidatePath("/");
        revalidatePath(`/obras/${dados.obraId}`);
        revalidatePath("/uploader/obras");

        return { ativa: atualizada.ativa };
    } catch (erro) {
        if (erro instanceof ErroApiYomira) {
            return {
                erro:
                    erro.problema.detail ??
                    "Não foi possível alterar a visibilidade da obra.",
            };
        }
        return { erro: "Erro inesperado ao comunicar com o servidor." };
    }
}

export interface ResultadoItemLote {
    status: "publicado" | "duplicado" | "erro";
    capituloId?: string;
    mensagem: string;
}

export async function acaoPublicarCapituloNoLote(
    formData: FormData,
): Promise<ResultadoItemLote> {
    const tokenJwt = await obterTokenSessao();
    if (!tokenJwt) {
        return {
            status: "erro",
            mensagem: "Sua sessão expirou. Faça login novamente.",
        };
    }

    const obraId = String(formData.get("obraId") ?? "").trim();
    const numeroTexto = String(formData.get("numero") ?? "").trim().replace(",", ".");
    const tituloBruto = String(formData.get("titulo") ?? "").trim();
    const numero = Number(numeroTexto);
    const titulo = tituloBruto || null;

    const arquivosValidos = formData
        .getAll("arquivos")
        .filter((item): item is File => item instanceof File && item.size > 0);

    if (!obraId) {
        return { status: "erro", mensagem: "Obra inválida." };
    }
    if (!numeroTexto || Number.isNaN(numero) || numero < 0) {
        return { status: "erro", mensagem: "Número de capítulo inválido." };
    }
    if (arquivosValidos.length === 0) {
        return { status: "erro", mensagem: "Capítulo sem páginas válidas." };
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
            return {
                status: "erro",
                mensagem: "O capítulo foi criado, mas nenhuma página foi confirmada pelo servidor.",
            };
        }

        return {
            status: "publicado",
            capituloId: capituloCriado.id,
            mensagem: `${totalPersistido} página(s) enviada(s).`,
        };
    } catch (erro) {
        if (erro instanceof ErroApiYomira) {
            const detalhe = erro.problema.detail ?? "Erro ao publicar capítulo.";
            if (detalhe.toLowerCase().includes("já existe um capitulo")) {
                return { status: "duplicado", mensagem: "Já existe na obra (pulado)." };
            }
            return { status: "erro", mensagem: detalhe };
        }
        return { status: "erro", mensagem: "Erro inesperado ao enviar capítulo." };
    }
}

export async function acaoNotificarLoteCapitulos(
    obraId: string,
    quantidade: number,
    numeroInicial: number,
    numeroFinal: number,
): Promise<{ erro?: string }> {
    const tokenJwt = await obterTokenSessao();
    if (!tokenJwt || quantidade <= 0) {
        return {};
    }

    try {
        await requisitarApiServidor<void>(
            `/api/v1/capitulos/obras/${encodeURIComponent(obraId)}/notificar-lotes`,
            {
                method: "POST",
                tokenJwt,
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ quantidade, numeroInicial, numeroFinal }),
            },
        );
        revalidatePath("/");
        revalidatePath(`/obras/${obraId}`);
        return {};
    } catch (erro) {
        if (erro instanceof ErroApiYomira) {
            return { erro: erro.problema.detail ?? "Não foi possível notificar seguidores." };
        }
        return { erro: "Erro ao enviar notificação consolidada." };
    }
}

export interface ResultadoExclusaoObra {
    erro?: string;
    sucesso?: boolean;
}

export async function acaoExcluirObraDefinitivamente(dados: {
    obraId: string;
    motivo?: string;
}): Promise<ResultadoExclusaoObra> {
    const [tokenJwt, usuario] = await Promise.all([
        obterTokenSessao(),
        obterUsuarioLogado(),
    ]);

    if (!tokenJwt || !usuario) {
        return { erro: "Sua sessão expirou. Faça login novamente." };
    }

    if (usuario.papel !== "ADMINISTRADOR") {
        return { erro: "Apenas Administradores podem excluir obras definitivamente." };
    }

    const motivoLimpo = dados.motivo?.trim() ?? "";

    try {
        await requisitarApiServidor<void>(
            `/api/v1/catalogo/obras/${encodeURIComponent(dados.obraId)}`,
            {
                method: "DELETE",
                tokenJwt,
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(motivoLimpo ? { motivo: motivoLimpo } : {}),
            },
        );

        revalidatePath("/");
        revalidatePath("/catalogo");
        revalidatePath("/moderacao/gerenciar-catalogo");
        revalidatePath(`/obras/${dados.obraId}`);
        revalidatePath("/uploader", "layout");

        return { sucesso: true };
    } catch (erro) {
        if (erro instanceof ErroApiYomira) {
            return {
                erro:
                    erro.problema.detail ??
                    "Não foi possível excluir a obra definitivamente.",
            };
        }
        return { erro: "Erro inesperado ao comunicar com o servidor." };
    }
}
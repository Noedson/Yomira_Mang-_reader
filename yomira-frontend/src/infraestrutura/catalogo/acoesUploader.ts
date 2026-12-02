"use server";

import { revalidatePath } from "next/cache";
import { requisitarApiServidor } from "@/infraestrutura/api/clienteServidor";
import { ErroApiYomira } from "@/infraestrutura/api/problemDetail";
import { obterTokenSessao } from "@/infraestrutura/autenticacao/sessao";
import type { ObraResumo } from "./catalogoApi";

export interface EstadoCadastroObra {
    erro?: string;
    sucesso?: string;
    slugCriado?: string;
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
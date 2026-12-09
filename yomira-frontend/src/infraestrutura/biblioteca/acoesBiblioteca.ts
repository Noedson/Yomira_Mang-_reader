"use server";

import { revalidatePath } from "next/cache";
import { requisitarApiServidor } from "../api/clienteServidor";
import { obterTokenSessao } from "../autenticacao/sessao";
import type {
    ItemBibliotecaResumo,
    StatusBiblioteca,
} from "./bibliotecaApi";

export interface ResultadoAcaoBiblioteca {
    ok: boolean;
    erro?: string;
    item?: ItemBibliotecaResumo | null;
}

export async function acaoSalvarNaBiblioteca(
    obraId: string,
    status: StatusBiblioteca,
    favorito: boolean,
): Promise<ResultadoAcaoBiblioteca> {
    const tokenJwt = await obterTokenSessao();
    if (!tokenJwt) {
        return { ok: false, erro: "Faça login para gerenciar sua biblioteca." };
    }

    try {
        const item = await requisitarApiServidor<ItemBibliotecaResumo>(
            `/api/v1/bibliotecas/obras/${obraId}`,
            {
                method: "PUT",
                tokenJwt,
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ status, favorito }),
            },
        );
        revalidatePath(`/obras/${obraId}`);
        return { ok: true, item };
    } catch (erro) {
        return {
            ok: false,
            erro:
                erro instanceof Error
                    ? erro.message
                    : "Não foi possível salvar na biblioteca.",
        };
    }
}

export async function acaoRemoverDaBiblioteca(
    obraId: string,
): Promise<ResultadoAcaoBiblioteca> {
    const tokenJwt = await obterTokenSessao();
    if (!tokenJwt) {
        return { ok: false, erro: "Faça login para gerenciar sua biblioteca." };
    }

    try {
        await requisitarApiServidor<void>(
            `/api/v1/bibliotecas/obras/${obraId}`,
            {
                method: "DELETE",
                tokenJwt,
            },
        );
        revalidatePath(`/obras/${obraId}`);
        return { ok: true, item: null };
    } catch (erro) {
        return {
            ok: false,
            erro:
                erro instanceof Error
                    ? erro.message
                    : "Não foi possível remover da biblioteca.",
        };
    }
}
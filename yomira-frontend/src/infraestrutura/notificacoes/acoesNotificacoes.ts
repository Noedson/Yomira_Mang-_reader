"use server";

import { revalidatePath } from "next/cache";
import { requisitarApiServidor } from "../api/clienteServidor";
import { obterTokenSessao } from "../autenticacao/sessao";

export async function acaoMarcarNotificacaoComoLida(
    notificacaoId: string,
): Promise<boolean> {
    const tokenJwt = await obterTokenSessao();
    if (!tokenJwt) return false;

    try {
        await requisitarApiServidor(
            `/api/v1/notificacoes/${notificacaoId}/lida`,
            {
                method: "PATCH",
                tokenJwt,
            },
        );
        revalidatePath("/", "layout");
        return true;
    } catch {
        return false;
    }
}

export async function acaoMarcarTodasNotificacoesComoLidas(): Promise<boolean> {
    const tokenJwt = await obterTokenSessao();
    if (!tokenJwt) return false;

    try {
        await requisitarApiServidor("/api/v1/notificacoes/ler-todas", {
            method: "PATCH",
            tokenJwt,
        });
        revalidatePath("/", "layout");
        return true;
    } catch {
        return false;
    }
}
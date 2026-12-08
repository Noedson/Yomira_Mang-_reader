import "server-only";

import { requisitarApiServidor } from "../api/clienteServidor";

export interface NotificacaoResumo {
    id: string;
    obraId: string;
    capituloId: string | null;
    tituloObra: string | null;
    slugObra: string | null;
    urlCapa: string | null;
    tipo: string;
    mensagem: string;
    lida: boolean;
    criadoEm: string;
}

export async function listarMinhasNotificacoes(
    tokenJwt: string,
): Promise<NotificacaoResumo[]> {
    try {
        return await requisitarApiServidor<NotificacaoResumo[]>(
            "/api/v1/notificacoes",
            { tokenJwt },
        );
    } catch {
        return [];
    }
}

export async function contarNotificacoesNaoLidas(
    tokenJwt: string,
): Promise<number> {
    try {
        const resposta = await requisitarApiServidor<{ naoLidas: number }>(
            "/api/v1/notificacoes/nao-lidas/contagem",
            { tokenJwt },
        );
        return resposta.naoLidas ?? 0;
    } catch {
        return 0;
    }
}
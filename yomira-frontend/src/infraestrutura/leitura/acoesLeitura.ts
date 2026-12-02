"use server";

import { obterTokenSessao } from "../autenticacao/sessao";
import { registrarProgressoLeitura } from "./leituraApi";

const REGEX_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function salvarProgressoLeituraAcao(
    capituloId: string,
    paginaAtual: number,): Promise<void> {

    if (
        !REGEX_UUID.test(capituloId) ||
        !Number.isInteger(paginaAtual) ||
        paginaAtual < 1
    ) {
        return;
    }

    const tokenJwt = await obterTokenSessao();

    if (!tokenJwt) {
        return;
    }
    try {
        await registrarProgressoLeitura(capituloId, paginaAtual, tokenJwt);
    } catch {
        //falha silenciosa
    }

}
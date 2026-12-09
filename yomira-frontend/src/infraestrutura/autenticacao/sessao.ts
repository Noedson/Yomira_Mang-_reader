import "server-only"

import { cookies } from "next/headers";
import { requisitarApiServidor } from "../api/clienteServidor";

const NOME_COOKIE_SESSAO = "yomira_sessao";

export interface UsuarioLogado {
    id: string;
    nomeExibicao: string;
    email: string;
    papel: "LEITOR" | "UPLOADER" | "MODERADOR" | "ADMINISTRADOR";
    ativo: boolean;
    apoiadorAte: string | null;
    criadoEm: string;
}

export async function salvarTokenSessao(
    tokenJwt: string,
    expiracaoSegundos = 1800,): Promise<void> {

    const cookieStore = await cookies();
    cookieStore.set(NOME_COOKIE_SESSAO, tokenJwt, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        path: "/",
        maxAge: expiracaoSegundos,
    });

}

export async function obterTokenSessao(): Promise<string | undefined> {
    const cookieStore = await cookies();
    return cookieStore.get(NOME_COOKIE_SESSAO)?.value;
}

export async function limparTokenSessao(): Promise<void> {
    const cookieStore = await cookies();
    cookieStore.delete(NOME_COOKIE_SESSAO);
}

export async function obterUsuarioLogado(): Promise<UsuarioLogado | null> {

    const tokenJwt = await obterTokenSessao();
    if (!tokenJwt) {
        return null;
    }
    try {
        return await requisitarApiServidor<UsuarioLogado>(
            "/api/v1/identidade/usuario/meuPerfil",
            { tokenJwt },
        );
    } catch {
        return null;
    }

}
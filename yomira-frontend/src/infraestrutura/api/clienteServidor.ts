import "server-only";

import { ErroApiYomira, type ProblemDetail } from "./problemDetail";

export interface OpcoesRequisicaoServidor
    extends Omit<RequestInit, "headers"> {
    headers?: HeadersInit;
    tokenJwt?: string;
}

function obterUrlBaseApi(): string {
    const valorConfigurado = process.env.YOMIRA_API_URL?.trim();

    if (!valorConfigurado) {
        throw new Error(
            "A variável de ambiente não está configurada.",
        );
    }

    let urlBase: URL;

    try {
        urlBase = new URL(valorConfigurado);
    } catch {
        throw new Error(
            "A variável de ambiente possui uma URL inválida.",
        );
    }

    if (urlBase.protocol !== "http:" && urlBase.protocol !== "https:") {
        throw new Error(
            "O protocolo HTTP ou HTTPS é obrigatório",
        );
    }

    return urlBase.toString().replace(/\/+$/, "");
}

function normalizarCaminho(caminho: string): string {
    const caminhoLimpo = caminho.trim();

    if (!caminhoLimpo) {
        throw new Error("O caminho da API não pode ser vazio.");
    }

    if (caminhoLimpo.includes("://")) {
        throw new Error(
            "O cliente da API aceita apenas caminhos relativos ao backend Yomira.",
        );
    }

    return `/${caminhoLimpo.replace(/^\/+/, "")}`;
}

function ehRegistro(valor: unknown): valor is Record<string, unknown> {
    return typeof valor === "object" && valor !== null && !Array.isArray(valor);
}

function lerTexto(
    registro: Record<string, unknown>,
    campo: string,
): string | undefined {
    const valor = registro[campo];
    return typeof valor === "string" ? valor : undefined;
}

function lerCamposInvalidos(
    valor: unknown,
): Readonly<Record<string, string>> | undefined {
    if (!ehRegistro(valor)) {
        return undefined;
    }

    const entradas = Object.entries(valor);

    if (!entradas.every(([, mensagem]) => typeof mensagem === "string")) {
        return undefined;
    }

    return Object.fromEntries(entradas) as Readonly<Record<string, string>>;
}

async function criarProblemDetail(
    resposta: Response,
): Promise<ProblemDetail> {
    let corpo: unknown;

    try {
        corpo = await resposta.json();
    } catch {
        corpo = undefined;
    }

    if (!ehRegistro(corpo)) {
        return {
            status: resposta.status,
            title: resposta.statusText || "Erro na requisição",
            detail: "Não foi possível concluir a operação no momento.",
        };
    }

    return {
        type: lerTexto(corpo, "type"),
        title: lerTexto(corpo, "title"),
        status:
            typeof corpo.status === "number"
                ? corpo.status
                : resposta.status,
        detail: lerTexto(corpo, "detail"),
        instance: lerTexto(corpo, "instance"),
        timestamp: lerTexto(corpo, "timestamp"),
        campos: lerCamposInvalidos(corpo.campos),
    };
}

export async function requisitarApiServidor<T>(
    caminho: string,
    opcoes: OpcoesRequisicaoServidor = {},
): Promise<T> {
    const {
        headers: cabecalhosRecebidos,
        tokenJwt,
        ...opcoesFetch
    } = opcoes;

    const cabecalhos = new Headers(cabecalhosRecebidos);
    cabecalhos.set("Accept", "application/json");

    if (tokenJwt?.trim()) {
        cabecalhos.set("Authorization", `Bearer ${tokenJwt.trim()}`);
    }

    const resposta = await fetch(
        `${obterUrlBaseApi()}${normalizarCaminho(caminho)}`,
        {
            ...opcoesFetch,
            headers: cabecalhos,
            cache: opcoesFetch.cache ?? "no-store",
        },
    );

    if (!resposta.ok) {
        throw new ErroApiYomira(await criarProblemDetail(resposta));
    }

    if (
        resposta.status === 204 ||
        resposta.headers.get("content-length") === "0"
    ) {
        return undefined as T;
    }

    return (await resposta.json()) as T;
}

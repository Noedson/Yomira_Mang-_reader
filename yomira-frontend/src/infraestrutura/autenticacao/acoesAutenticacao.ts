"use server";
import { redirect } from "next/navigation";
import { requisitarApiServidor } from "../api/clienteServidor";
import { ErroApiYomira } from "../api/problemDetail";
import { limparTokenSessao, salvarTokenSessao } from "./sessao";

export interface EstadoFormularioAuth {
    erro?: string;
}

interface RespostaLogin {
    accessToken: string;
    expiraEmSegundos?: number;
}

export async function acaoEntrar(
    _estadoAnterior: EstadoFormularioAuth,
    formData: FormData,
): Promise<EstadoFormularioAuth> {

    const email = String(formData.get("email") ?? "").trim();
    const senha = String(formData.get("senha") ?? "").trim();

    if (!email || !senha) {
        return { erro: "Informe e-mail e senha para entrar." };
    }

    try {
        const resposta = await requisitarApiServidor<RespostaLogin>("/api/v1/identidade/usuario/login",
            {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ email, senha }),
            },
        );

        await salvarTokenSessao(
            resposta.accessToken,
            resposta.expiraEmSegundos ?? 1800,
        );

    } catch (erro) {
        if (erro instanceof ErroApiYomira) {
            return { erro: erro.problema.detail ?? "Credenciais invalidas" };
        }
        return { erro: "Não foi possivel conectar ao servidor" }
    }
    redirect("/")
}

export async function acaoCadastrar(
    _estadoAnterio: EstadoFormularioAuth,
    formData: FormData
): Promise<EstadoFormularioAuth> {

    const nomeExibicao = String(formData.get("nomeExibicao") ?? "").trim();
    const email = String(formData.get("email") ?? "").trim();
    const senha = String(formData.get("senha") ?? "").trim();

    if (!nomeExibicao || !email || !senha) {
        return { erro: "Preencha nome de exibicao, email e senha" }
    }

    try {
        await requisitarApiServidor("/api/v1/identidade/usuario", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ nomeExibicao, email, senha }),
        });

        const login = await requisitarApiServidor<RespostaLogin>(
            "/api/v1/identidade/usuario/login",
            {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ email, senha }),
            },
        );

        await salvarTokenSessao(
            login.accessToken,
            login.expiraEmSegundos ?? 1800,
        );
    } catch (erro) {
        if (erro instanceof ErroApiYomira) {
            return {
                erro:
                    erro.problema.detail ??
                    "Verifique os dados informados e tente novamente.",
            };
        }
        return { erro: "Não foi possível concluir o cadastro agora." };
    }

    redirect("/");


}

export async function acaoSair(): Promise<void> {
    await limparTokenSessao();
    redirect("/");
}
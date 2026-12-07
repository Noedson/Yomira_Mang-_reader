import { NextResponse } from "next/server";

import { buscarMetricasSistema } from "@/infraestrutura/administracao/administracaoApi";
import { ErroApiYomira } from "@/infraestrutura/api/problemDetail";
import {
    obterTokenSessao,
    obterUsuarioLogado,
} from "@/infraestrutura/autenticacao/sessao";

export async function GET() {
    const tokenJwt = await obterTokenSessao();
    const usuario = await obterUsuarioLogado();

    if (!tokenJwt || !usuario) {
        return NextResponse.json(
            { detail: "Autenticação necessária." },
            { status: 401 },
        );
    }

    if (usuario.papel !== "ADMINISTRADOR") {
        return NextResponse.json(
            { detail: "Acesso restrito a administradores." },
            { status: 403 },
        );
    }

    try {
        const metricas = await buscarMetricasSistema(tokenJwt);
        return NextResponse.json(metricas, {
            headers: { "Cache-Control": "no-store" },
        });
    } catch (erro) {
        if (erro instanceof ErroApiYomira) {
            return NextResponse.json(erro.problema, { status: erro.status });
        }
        return NextResponse.json(
            { detail: "Não foi possível coletar as métricas do servidor." },
            { status: 500 },
        );
    }
}
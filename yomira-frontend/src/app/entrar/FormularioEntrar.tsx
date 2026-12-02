"use client";

import { useActionState, useState } from "react";
import {
    acaoCadastrar,
    acaoEntrar,
    type EstadoFormularioAuth,
} from "@/infraestrutura/autenticacao/acoesAutenticacao";

const estadoInicial: EstadoFormularioAuth = {};

export function FormularioEntrar() {
    const [modo, setModo] = useState<"entrar" | "cadastrar">("entrar");

    const [estadoEntrar, executarEntrar, carregandoEntrar] = useActionState(
        acaoEntrar,
        estadoInicial,
    );
    const [estadoCadastrar, executarCadastrar, carregandoCadastrar] =
        useActionState(acaoCadastrar, estadoInicial);

    const carregando = modo === "entrar" ? carregandoEntrar : carregandoCadastrar;
    const erro = modo === "entrar" ? estadoEntrar.erro : estadoCadastrar.erro;

    return (
        <div className="w-full max-w-md rounded-2xl border border-borda bg-superficie p-8">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-acento-ciano">
                ✦ Yomira
            </p>
            <h1 className="mt-2 font-editorial text-3xl font-semibold text-texto-principal">
                {modo === "entrar" ? "Bem-vindo de volta" : "Crie sua conta"}
            </h1>
            <p className="mt-2 text-sm text-texto-secundario">
                {modo === "entrar"
                    ? "Entre para continuar suas leituras e acessar sua biblioteca."
                    : "Comece sua jornada por infinitos mundos."}
            </p>

            <form
                action={modo === "entrar" ? executarEntrar : executarCadastrar}
                className="mt-6 space-y-4"
            >
                {modo === "cadastrar" && (
                    <div>
                        <label className="block text-xs font-medium text-texto-secundario">
                            Nome de exibição
                        </label>
                        <input
                            name="nomeExibicao"
                            type="text"
                            required
                            minLength={3}
                            maxLength={50}
                            placeholder="Como você quer ser chamado"
                            className="mt-1.5 w-full rounded-lg border border-borda bg-fundo px-3.5 py-2.5 text-sm text-texto-principal placeholder:text-texto-suave focus:border-marca focus:outline-none"
                        />
                    </div>
                )}

                <div>
                    <label className="block text-xs font-medium text-texto-secundario">
                        E-mail
                    </label>
                    <input
                        name="email"
                        type="email"
                        required
                        placeholder="voce@yomira.com"
                        className="mt-1.5 w-full rounded-lg border border-borda bg-fundo px-3.5 py-2.5 text-sm text-texto-principal placeholder:text-texto-suave focus:border-marca focus:outline-none"
                    />
                </div>

                <div>
                    <label className="block text-xs font-medium text-texto-secundario">
                        Senha
                    </label>
                    <input
                        name="senha"
                        type="password"
                        required
                        minLength={8}
                        maxLength={72}
                        placeholder="Mínimo de 8 caracteres"
                        className="mt-1.5 w-full rounded-lg border border-borda bg-fundo px-3.5 py-2.5 text-sm text-texto-principal placeholder:text-texto-suave focus:border-marca focus:outline-none"
                    />
                </div>

                {erro && (
                    <p className="rounded-lg border border-perigo/40 bg-perigo/10 px-3.5 py-2 text-sm text-perigo">
                        {erro}
                    </p>
                )}

                <button
                    type="submit"
                    disabled={carregando}
                    className="w-full rounded-lg bg-marca px-4 py-2.5 text-sm font-semibold text-texto-principal transition hover:bg-marca-hover disabled:opacity-60"
                >
                    {carregando
                        ? "Processando..."
                        : modo === "entrar"
                            ? "Entrar"
                            : "Criar conta"}
                </button>
            </form>

            <div className="mt-6 text-center text-sm text-texto-secundario">
                {modo === "entrar" ? (
                    <>
                        Ainda não tem conta?{" "}
                        <button
                            type="button"
                            onClick={() => setModo("cadastrar")}
                            className="font-medium text-marca hover:underline"
                        >
                            Criar conta
                        </button>
                    </>
                ) : (
                    <>
                        Já tem conta?{" "}
                        <button
                            type="button"
                            onClick={() => setModo("entrar")}
                            className="font-medium text-marca hover:underline"
                        >
                            Entrar
                        </button>
                    </>
                )}
            </div>
        </div>
    );
}
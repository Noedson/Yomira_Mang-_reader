"use client";

import { useCallback, useEffect, useState } from "react";
import type { MetricasSistema } from "@/infraestrutura/administracao/administracaoApi";

const INTERVALO_MS = 3000;

function corBarra(percentual: number): string {
    if (percentual >= 85) return "bg-red-500";
    if (percentual >= 65) return "bg-amber-400";
    return "bg-emerald-500";
}

export function MonitorSistema({
    metricasIniciais,
}: {
    metricasIniciais: MetricasSistema | null;
}) {
    const [metricas, setMetricas] = useState<MetricasSistema | null>(
        metricasIniciais,
    );
    const [pausado, setPausado] = useState(false);
    const [carregando, setCarregando] = useState(false);
    const [erro, setErro] = useState<string | null>(null);

    const atualizar = useCallback(async (signal?: AbortSignal) => {
        setCarregando(true);
        try {
            const resposta = await fetch("/api/administracao/metricas", {
                cache: "no-store",
                signal,
            });
            if (!resposta.ok) {
                throw new Error(`Erro ${resposta.status} ao coletar métricas.`);
            }
            const dados = (await resposta.json()) as MetricasSistema;
            setMetricas(dados);
            setErro(null);
        } catch (e) {
            if ((e as Error).name !== "AbortError") {
                setErro("Falha ao atualizar métricas do servidor.");
            }
        } finally {
            setCarregando(false);
        }
    }, []);

    useEffect(() => {
        if (pausado) return;

        const controller = new AbortController();
        const id = window.setInterval(() => {
            if (document.visibilityState === "visible") {
                void atualizar(controller.signal);
            }
        }, INTERVALO_MS);

        return () => {
            window.clearInterval(id);
            controller.abort();
        };
    }, [pausado, atualizar]);

    return (
        <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                    <h1 className="text-xl font-semibold text-texto-principal">
                        Monitoramento do Servidor
                    </h1>
                    <p className="text-xs text-texto-suave">
                        {metricas
                            ? `Última coleta: ${new Date(metricas.coletadoEm).toLocaleTimeString("pt-BR")}`
                            : "Aguardando primeira coleta..."}
                    </p>
                </div>

                <div className="flex items-center gap-2">
                    <button
                        type="button"
                        onClick={() => setPausado((p) => !p)}
                        className="rounded-lg border border-borda-sutil bg-superficie-elevada px-3 py-1.5 text-xs font-medium text-texto-principal transition hover:opacity-80"
                    >
                        {pausado ? "▶ Retomar (3s)" : "⏸ Pausar"}
                    </button>
                    <button
                        type="button"
                        onClick={() => void atualizar()}
                        disabled={carregando}
                        className="rounded-lg bg-marca-suave px-3 py-1.5 text-xs font-medium text-texto-principal transition hover:opacity-80 disabled:opacity-50"
                    >
                        {carregando ? "Atualizando..." : "↻ Atualizar agora"}
                    </button>
                </div>
            </div>

            {erro && (
                <div className="rounded-xl border border-red-500/40 bg-red-500/10 p-3 text-xs text-red-300">
                    {erro}
                </div>
            )}

            {metricas && (
                <div className="grid gap-4 md:grid-cols-3">
                    <CartaoMetrica
                        titulo="CPU da Aplicação (JVM)"
                        valorPrincipal={`${metricas.cpuAplicacaoPercentual}%`}
                        percentual={metricas.cpuAplicacaoPercentual}
                    />
                    <CartaoMetrica
                        titulo="CPU do Servidor"
                        valorPrincipal={`${metricas.cpuServidorPercentual}%`}
                        percentual={metricas.cpuServidorPercentual}
                    />
                    <CartaoMetrica
                        titulo="Memória JVM"
                        valorPrincipal={`${metricas.memoriaUsadaMb} MB`}
                        subtitulo={`de ${metricas.memoriaMaximaMb} MB (${metricas.memoriaPercentual}%)`}
                        percentual={metricas.memoriaPercentual}
                    />
                </div>
            )}
        </div>
    );
}

function CartaoMetrica({
    titulo,
    valorPrincipal,
    subtitulo,
    percentual,
}: {
    titulo: string;
    valorPrincipal: string;
    subtitulo?: string;
    percentual: number;
}) {
    const largura = Math.min(100, Math.max(0, percentual));
    return (
        <div className="rounded-2xl border border-borda-sutil bg-superficie p-5">
            <p className="text-xs font-medium text-texto-suave">{titulo}</p>
            <p className="mt-2 text-2xl font-bold text-texto-principal">
                {valorPrincipal}
            </p>
            {subtitulo && (
                <p className="mt-0.5 text-xs text-texto-suave">{subtitulo}</p>
            )}
            <div className="mt-4 h-2 w-full overflow-hidden rounded-full bg-superficie-elevada">
                <div
                    className={`h-full transition-all duration-500 ${corBarra(largura)}`}
                    style={{ width: `${largura}%` }}
                />
            </div>
        </div>
    );
}
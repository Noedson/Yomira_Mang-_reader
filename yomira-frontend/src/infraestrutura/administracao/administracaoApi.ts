import "server-only";

import { requisitarApiServidor } from "../api/clienteServidor";

interface MedicaoActuator {
    statistic: string;
    value: number;
}



interface RespostametricaActuator {
    name: string;
    measurements: MedicaoActuator[]
}

function extrairValor(resposta: RespostametricaActuator): number {
    const valor = resposta.measurements?.[0]?.value ?? 0;
    return Number.isFinite(valor) && valor >= 0 ? valor : 0;
}


export interface MetricasSistema {
    cpuAplicacaoPercentual: number;
    cpuServidorPercentual: number;
    memoriaUsadaMb: number;
    memoriaMaximaMb: number;
    memoriaPercentual: number;
    coletadoEm: string;
}

function arredondar(valor: number): number {
    return Math.round(valor * 10) / 10;
}

export async function buscarMetricasSistema(
    tokenJwt: string,
): Promise<MetricasSistema> {
    const [cpuAplicacao, cpuServidor, memoriaUsada, memoriaMaxima] =
        await Promise.all([
            requisitarApiServidor<RespostametricaActuator>(
                "/actuator/metrics/process.cpu.usage",
                { tokenJwt },
            ),
            requisitarApiServidor<RespostametricaActuator>(
                "/actuator/metrics/system.cpu.usage",
                { tokenJwt },
            ),
            requisitarApiServidor<RespostametricaActuator>(
                "/actuator/metrics/jvm.memory.used",
                { tokenJwt },
            ),
            requisitarApiServidor<RespostametricaActuator>(
                "/actuator/metrics/jvm.memory.max",
                { tokenJwt },
            ),
        ]);

    const BYTES_POR_MB = 1024 * 1024;
    const usadaMb = extrairValor(memoriaUsada) / BYTES_POR_MB;
    const maximaMb = extrairValor(memoriaMaxima) / BYTES_POR_MB;
    const memoriaPercentual = maximaMb > 0 ? (usadaMb / maximaMb) * 100 : 0;

    return {
        cpuAplicacaoPercentual: arredondar(extrairValor(cpuAplicacao) * 100),
        cpuServidorPercentual: arredondar(extrairValor(cpuServidor) * 100),
        memoriaUsadaMb: arredondar(usadaMb),
        memoriaMaximaMb: arredondar(maximaMb),
        memoriaPercentual: arredondar(memoriaPercentual),
        coletadoEm: new Date().toISOString(),
    };
}
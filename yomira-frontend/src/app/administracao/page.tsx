import { buscarMetricasSistema } from "@/infraestrutura/administracao/administracaoApi";
import { obterTokenSessao } from "@/infraestrutura/autenticacao/sessao";
import { MonitorSistema } from "./MonitorarSistema";

export default async function PaginaAdministracao() {
    const tokenJwt = await obterTokenSessao();

    let metricasIniciais = null;
    if (tokenJwt) {
        try {
            metricasIniciais = await buscarMetricasSistema(tokenJwt);
        } catch {
            metricasIniciais = null;
        }
    }

    return <MonitorSistema metricasIniciais={metricasIniciais} />;
}
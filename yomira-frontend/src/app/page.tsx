import { Suspense } from "react";
import { requisitarApiServidor } from "@/infraestrutura/api/clienteServidor";

interface RespostaSaudeApi {
  status?: string;
}

async function StatusBackend() {
  let online = false;
  let statusTexto = "Indisponível";

  try {
    const resposta = await requisitarApiServidor<RespostaSaudeApi>(
      "/actuator/health",
    );
    online = resposta.status === "UP";
    statusTexto = online ? "Online (UP)" : (resposta.status ?? "Desconhecido");
  } catch {
    online = false;
    statusTexto = "Offline ou inacessível";
  }

  return (
    <div className="inline-flex items-center gap-2.5 rounded-full border border-borda bg-superficie px-4 py-2 text-sm text-texto-secundario">
      <span
        className={`h-2.5 w-2.5 rounded-full ${online ? "bg-sucesso" : "bg-alerta"
          }`}
        aria-hidden="true"
      />
      <span>Backend Yomira:</span>
      <strong className="font-semibold text-texto-principal">
        {statusTexto}
      </strong>
    </div>
  );
}

export default function Home() {
  return (
    <main className="mx-auto flex min-h-screen max-w-5xl flex-col justify-center px-6 py-16">
      <div className="rounded-2xl border border-borda bg-superficie p-8 sm:p-12">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-acento-ciano">
          Yomira · Editorial Cósmico
        </p>

        <h1 className="mt-4 font-editorial text-4xl font-semibold tracking-tight text-texto-principal sm:text-5xl">
          Mil histórias. Infinitos mundos.
        </h1>

        <p className="mt-4 max-w-2xl text-base leading-7 text-texto-secundario">
          Fundação do frontend em Next.js App Router com camada BFF pronta para
          consumir a API do Yomira sem expor tokens ao navegador.
        </p>

        <div className="mt-8 flex flex-wrap items-center gap-4">
          <span className="rounded-lg bg-marca px-5 py-2.5 text-sm font-semibold text-texto-principal">
            Catálogo em breve
          </span>

          <Suspense
            fallback={
              <div className="inline-flex items-center gap-2 rounded-full border border-borda bg-superficie-elevada px-4 py-2 text-sm text-texto-suave">
                Verificando conexão com o backend...
              </div>
            }
          >
            <StatusBackend />
          </Suspense>
        </div>
      </div>
    </main>
  );
}

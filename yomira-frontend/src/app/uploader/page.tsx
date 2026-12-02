import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { obterUsuarioLogado } from "@/infraestrutura/autenticacao/sessao";
import { FormularioCadastroObra } from "./FormularioCadastroObra";

async function ConteudoUploader() {
  const usuario = await obterUsuarioLogado();

  if (
    !usuario ||
    !["UPLOADER", "MODERADOR", "ADMINISTRADOR"].includes(usuario.papel)
  ) {
    redirect("/");
  }

  return (
    <main className="mx-auto grid max-w-7xl gap-8 px-6 py-10 lg:grid-cols-12">
      {/* Sidebar Área de Publicação */}
      <aside className="rounded-2xl border border-borda-sutil bg-superficie p-5 lg:col-span-3 lg:self-start">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-marca">
          ✦ Área de publicação
        </p>
        <p className="mt-1 text-xs text-texto-suave">
          Logado como {usuario.nomeExibicao} ({usuario.papel})
        </p>

        <nav className="mt-6 flex flex-col gap-1.5 text-sm">
          <span className="rounded-lg bg-marca-suave px-3.5 py-2 font-medium text-texto-principal">
            + Cadastrar obra
          </span>
          <Link
            href="/"
            className="rounded-lg px-3.5 py-2 text-texto-secundario transition hover:bg-superficie-elevada hover:text-texto-principal"
          >
            ← Voltar ao Yomira
          </Link>
        </nav>
      </aside>

      {/* Conteúdo Principal */}
      <section className="lg:col-span-9">
        <h1 className="font-editorial text-3xl font-semibold text-texto-principal">
          Cadastrar nova obra
        </h1>
        <div className="mt-6">
          <FormularioCadastroObra />
        </div>
      </section>
    </main>
  );
}

export default function PaginaUploader() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-7xl px-6 py-16 text-sm text-texto-suave">
          Carregando área de publicação...
        </div>
      }
    >
      <ConteudoUploader />
    </Suspense>
  );
}
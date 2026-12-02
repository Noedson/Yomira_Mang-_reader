import Link from "next/link";
import { Suspense } from "react";
import {
  formatarStatusObra,
  listarObrasPublicas,
  type ObraResumo,
} from "@/infraestrutura/catalogo/catalogoApi";

function CapaObra({ obra }: { obra: ObraResumo }) {
  if (obra.urlCapa) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={obra.urlCapa}
        alt={`Capa de ${obra.titulo}`}
        className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
      />
    );
  }

  return (
    <div className="flex h-full w-full flex-col justify-end bg-gradient-to-b from-marca-suave/70 via-superficie-elevada to-fundo p-3">
      <span className="font-editorial text-sm font-semibold text-texto-principal line-clamp-2">
        {obra.titulo}
      </span>
    </div>
  );
}

async function ConteudoHome() {
  let obras: ObraResumo[] = [];

  try {
    const pagina = await listarObrasPublicas({ size: 6 });
    obras = pagina.content;
  } catch {
    obras = [];
  }

  const destaquesHero = obras.slice(0, 3);

  return (
    <>
      {/* Hero Editorial Cósmico */}
      <section className="relative overflow-hidden border-b border-borda-sutil bg-gradient-to-b from-superficie/60 to-fundo">
        <div className="mx-auto grid max-w-7xl items-center gap-12 px-6 py-16 lg:grid-cols-12 lg:py-20">
          <div className="lg:col-span-6">
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-marca">
              Mangás • Webtoons • Histórias sem limites
            </p>
            <h1 className="mt-4 font-editorial text-4xl font-semibold leading-tight tracking-tight text-texto-principal sm:text-6xl">
              Mil histórias.
              <br />
              Infinitos mundos.
            </h1>
            <p className="mt-5 max-w-lg text-base leading-7 text-texto-secundario">
              Do romance à aventura, do mistério à fantasia. Na Yomira, cada
              obra é um novo universo esperando por você.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-4">
              <Link
                href="/catalogo"
                className="rounded-full bg-marca px-6 py-3 text-sm font-semibold text-texto-principal shadow-lg shadow-marca/25 transition hover:bg-marca-hover"
              >
                Explorar catálogo
              </Link>
              <Link
                href="#atualizados"
                className="rounded-full border border-borda bg-superficie/80 px-6 py-3 text-sm font-medium text-texto-principal transition hover:border-acento-ciano hover:text-acento-ciano"
              >
                ✦ Ver novidades
              </Link>
            </div>
          </div>

          {/* 3 Capas em Destaque */}
          <div className="flex items-center justify-center gap-4 lg:col-span-6">
            {destaquesHero.length > 0 ? (
              destaquesHero.map((obra, idx) => (
                <Link
                  key={obra.id}
                  href={`/obras/${obra.slug}`}
                  className={`group relative overflow-hidden rounded-xl border border-borda bg-superficie shadow-2xl transition hover:-translate-y-1 ${idx === 1
                      ? "z-10 h-72 w-48 sm:h-80 sm:w-56 ring-1 ring-marca/40"
                      : "h-60 w-36 sm:h-68 sm:w-44 opacity-90"
                    }`}
                >
                  <CapaObra obra={obra} />
                </Link>
              ))
            ) : (
              <div className="rounded-2xl border border-borda bg-superficie/70 p-8 text-center">
                <p className="font-editorial text-lg text-texto-principal">
                  Catálogo pronto para receber suas primeiras obras
                </p>
                <p className="mt-2 text-sm text-texto-secundario">
                  Cadastre obras via API ou painel para vê-las brilhar aqui.
                </p>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Obras em destaque + Atualizados recentemente */}
      <section className="mx-auto grid max-w-7xl gap-10 px-6 py-14 lg:grid-cols-12">
        <div className="lg:col-span-8">
          <div className="flex items-end justify-between">
            <div>
              <h2 className="font-editorial text-2xl font-semibold text-texto-principal">
                Obras em destaque
              </h2>
              <p className="mt-1 text-xs uppercase tracking-[0.16em] text-texto-suave">
                Histórias que merecem o seu tempo.
              </p>
            </div>
            <Link
              href="/catalogo"
              className="text-sm text-texto-secundario transition hover:text-texto-principal"
            >
              Ver todos →
            </Link>
          </div>

          {obras.length === 0 ? (
            <div className="mt-6 rounded-xl border border-borda bg-superficie p-8 text-sm text-texto-secundario">
              Nenhuma obra cadastrada no catálogo ainda.
            </div>
          ) : (
            <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3">
              {obras.map((obra) => (
                <Link
                  key={obra.id}
                  href={`/obras/${obra.slug}`}
                  className="group rounded-xl border border-borda-sutil bg-superficie p-2.5 transition hover:border-marca/60 hover:bg-superficie-elevada"
                >
                  <div className="aspect-[2/3] overflow-hidden rounded-lg bg-superficie-elevada">
                    <CapaObra obra={obra} />
                  </div>
                  <h3 className="mt-3 truncate text-sm font-semibold text-texto-principal">
                    {obra.titulo}
                  </h3>
                  <p className="mt-0.5 text-xs text-texto-suave">{obra.tipo}</p>
                  <span className="mt-2 inline-block rounded-full bg-marca-suave px-2.5 py-0.5 text-[11px] font-medium text-marca-hover">
                    {formatarStatusObra(obra.status)}
                  </span>
                </Link>
              ))}
            </div>
          )}
        </div>

        <aside id="atualizados" className="lg:col-span-4">
          <div className="flex items-end justify-between">
            <div>
              <h2 className="font-editorial text-2xl font-semibold text-texto-principal">
                Atualizados recentemente
              </h2>
              <p className="mt-1 text-xs uppercase tracking-[0.16em] text-texto-suave">
                Novos capítulos, novas emoções.
              </p>
            </div>
          </div>

          <div className="mt-6 divide-y divide-borda-sutil rounded-xl border border-borda-sutil bg-superficie">
            {obras.length === 0 ? (
              <p className="p-6 text-sm text-texto-secundario">
                As atualizações aparecerão aqui assim que obras forem publicadas.
              </p>
            ) : (
              obras.slice(0, 4).map((obra) => (
                <Link
                  key={obra.id}
                  href={`/obras/${obra.slug}`}
                  className="flex items-center justify-between gap-3 p-3.5 transition hover:bg-superficie-elevada"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="h-12 w-9 shrink-0 overflow-hidden rounded bg-superficie-elevada">
                      <CapaObra obra={obra} />
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-texto-principal">
                        {obra.titulo}
                      </p>
                      <p className="truncate text-xs text-texto-suave">
                        {obra.autor ?? obra.tipo}
                      </p>
                    </div>
                  </div>
                  <span className="shrink-0 rounded-full bg-acento-ciano/15 px-2.5 py-0.5 text-[11px] font-medium text-acento-ciano">
                    Atualizado
                  </span>
                </Link>
              ))
            )}
          </div>
        </aside>
      </section>
    </>
  );
}

export default function Home() {
  return (
    <main>
      <Suspense
        fallback={
          <div className="mx-auto max-w-7xl px-6 py-20 text-sm text-texto-suave">
            Carregando universo Yomira...
          </div>
        }
      >
        <ConteudoHome />
      </Suspense>
    </main>
  );
}
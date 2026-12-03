import { Suspense } from "react";
import ConfettiBurst from "./components/confetti-burst";
import { getPublishedContentsCount } from "./lib/published-contents-count";

const OFFICIAL_TABNEWS_URL = "https://www.tabnews.com.br";
const PT_BR_NUMBER_FORMATTER = new Intl.NumberFormat("pt-BR");

function StatsSkeleton() {
  return (
    <div className="stats-box" aria-busy="true">
      <strong className="stats-value stats-skeleton" aria-hidden="true">
        00.000
      </strong>
      <span className="stats-label">conteúdos publicados no TabNews</span>
    </div>
  );
}

async function PublishedContentsStats() {
  const publishedContentsCount = await getPublishedContentsCount();
  if (publishedContentsCount === null) {
    return null;
  }

  const formattedCount = PT_BR_NUMBER_FORMATTER.format(publishedContentsCount);

  return (
    <div className="stats-box">
      <strong className="stats-value">{formattedCount}</strong>
      <span className="stats-label">conteúdos publicados no TabNews</span>
    </div>
  );
}

export default function HomePage() {
  return (
    <main className="page-container">
      <ConfettiBurst />

      <section className="construction-card">
        <span className="status-badge">Em construção</span>

        <h1 className="headline">
          Estamos reconstruindo o TabNews, um lugar na internet para quem
          trabalha com tecnologia e precisa consumir conteúdos com valor
          concreto.
        </h1>

        <Suspense fallback={<StatsSkeleton />}>
          <PublishedContentsStats />
        </Suspense>

        <a
          href={OFFICIAL_TABNEWS_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="official-link"
        >
          Acessar o site oficial do TabNews
          <span aria-hidden="true">↗</span>
        </a>
      </section>
    </main>
  );
}

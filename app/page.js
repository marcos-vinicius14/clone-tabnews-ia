import { Suspense } from "react";
import ConfettiBurst from "./components/confetti-burst";

const TABNEWS_CONTENTS_ENDPOINT =
  "https://www.tabnews.com.br/api/v1/contents?strategy=new&per_page=1";
const OFFICIAL_TABNEWS_URL = "https://www.tabnews.com.br";
const STATS_REVALIDATE_SECONDS = 60;

async function fetchPublishedContentsCount() {
  try {
    const response = await fetch(TABNEWS_CONTENTS_ENDPOINT, {
      next: { revalidate: STATS_REVALIDATE_SECONDS },
      signal: AbortSignal.timeout(4000),
    });

    if (!response.ok) {
      return null;
    }

    const rawTotal = response.headers.get("x-pagination-total-rows");
    if (!rawTotal) {
      return null;
    }

    const parsedTotal = Number.parseInt(rawTotal, 10);
    if (!Number.isFinite(parsedTotal) || parsedTotal < 0) {
      return null;
    }

    return parsedTotal;
  } catch {
    return null;
  }
}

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
  const publishedContentsCount = await fetchPublishedContentsCount();
  if (publishedContentsCount === null) {
    return null;
  }

  const formattedCount = new Intl.NumberFormat("pt-BR").format(
    publishedContentsCount,
  );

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

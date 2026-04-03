import Link from 'next/link';
import Layout from '@/components/Layout';
import { requirePageUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

export default function HomePage({ teamCount, playerCount, liveMatch, user }) {
  return (
    <Layout title="Overview" user={user}>
      <section className="rounded-[2rem] bg-gradient-to-br from-scoreboard-900 via-scoreboard-800 to-accent px-6 py-8 text-white shadow-card">
        <p className="text-xs uppercase tracking-[0.4em] text-pitch-100">Hamro Cricket Score</p>
        <h2 className="mt-3 text-3xl font-semibold">Build teams, score matches, and keep every account separate.</h2>
        <p className="mt-3 text-sm text-pitch-100">
          Logged in as {user.name}. Only your teams, players, and matches are visible in this workspace.
        </p>
      </section>

      <section className="mt-6 grid gap-4 md:grid-cols-3">
        <SummaryCard label="Teams" value={teamCount} />
        <SummaryCard label="Players" value={playerCount} />
        <SummaryCard label="Live Match" value={liveMatch ? '1 Active' : 'None'} />
      </section>

      <section className="mt-6 grid gap-6 lg:grid-cols-[1.2fr_0.8fr]">
        <div className="rounded-[2rem] bg-white p-6 shadow-card">
          <p className="text-sm uppercase tracking-[0.3em] text-scoreboard-700">Quick Actions</p>
          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            <Link className="rounded-2xl bg-scoreboard-900 px-5 py-4 text-center font-semibold text-white" href="/teams">
              Manage Teams
            </Link>
            <Link className="rounded-2xl bg-gradient-to-r from-scoreboard-900 to-accent px-5 py-4 text-center font-semibold text-white" href="/matches/new">
              Start Quick Match
            </Link>
          </div>
        </div>

        <div className="rounded-[2rem] bg-gradient-to-br from-scoreboard-900 to-accent p-6 text-white shadow-card">
          <p className="text-sm uppercase tracking-[0.3em] text-pitch-100">Status</p>
          {liveMatch ? (
            <div className="mt-4">
              <p className="text-2xl font-semibold">
                {liveMatch.teamA.name} vs {liveMatch.teamB.name}
              </p>
              <Link
                className="mt-4 inline-block rounded-2xl bg-white px-5 py-3 font-semibold text-scoreboard-900"
                href={'/matches/' + liveMatch.id + '/live'}
              >
                Open Scorer
              </Link>
            </div>
          ) : (
            <p className="mt-4 text-pitch-100">Create teams and start a match to begin scoring.</p>
          )}
        </div>
      </section>
    </Layout>
  );
}

function SummaryCard({ label, value }) {
  return (
    <article className="rounded-[1.75rem] bg-white p-5 shadow-card">
      <p className="text-sm uppercase tracking-[0.3em] text-scoreboard-700">{label}</p>
      <p className="mt-3 text-4xl font-semibold text-scoreboard-900">{value}</p>
    </article>
  );
}

export async function getServerSideProps(context) {
  const auth = await requirePageUser(context);

  if (auth.redirect) {
    return auth;
  }

  const teamCount = await prisma.team.count({
    where: {
      userId: auth.user.id
    }
  });
  const playerCount = await prisma.player.count({
    where: {
      team: {
        userId: auth.user.id
      }
    }
  });
  const liveMatch = await prisma.match.findFirst({
    where: {
      matchStatus: 'LIVE',
      userId: auth.user.id
    },
    include: {
      teamA: true,
      teamB: true
    },
    orderBy: {
      createdAt: 'desc'
    }
  });

  return {
    props: {
      user: {
        id: auth.user.id,
        name: auth.user.name,
        email: auth.user.email
      },
      teamCount,
      playerCount,
      liveMatch: liveMatch ? JSON.parse(JSON.stringify(liveMatch)) : null
    }
  };
}

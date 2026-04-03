import Layout from '@/components/Layout';
import LiveScorerDashboard from '@/components/LiveScorerDashboard';
import { requirePageUser } from '@/lib/auth';
import { buildMatchState } from '@/lib/matchState';
import { prisma } from '@/lib/prisma';

export default function LiveMatchPage({ match, matchContext, matchSummary, user }) {
  const tossSummary = buildTossSummary(match);

  return (
    <Layout title="Live Match" user={user}>
      <div className="mb-6 overflow-hidden rounded-[2rem] bg-white shadow-card">
        <div className="bg-gradient-to-r from-scoreboard-900 via-scoreboard-800 to-accent px-6 py-8 text-white">
          <p className="text-sm uppercase tracking-[0.4em] text-pitch-100">Match Centre</p>
          <h2 className="mt-3 text-3xl font-semibold">
            {match.teamA.name} vs {match.teamB.name}
          </h2>
          <p className="mt-3 text-sm text-pitch-100">{match.totalOvers} overs quick match</p>
          <p className="mt-2 text-sm font-medium text-pitch-50">{tossSummary}</p>
          {matchSummary.winnerText ? (
            <div className="mt-5 inline-flex rounded-full bg-white px-5 py-2 text-sm font-semibold text-scoreboard-900">
              {matchSummary.winnerText}
            </div>
          ) : null}
        </div>
      </div>
      <LiveScorerDashboard match={match} matchContext={matchContext} />
    </Layout>
  );
}

export async function getServerSideProps(context) {
  const auth = await requirePageUser(context);

  if (auth.redirect) {
    return auth;
  }

  const matchId = Number(context.params.matchId);
  const match = await prisma.match.findUnique({
    where: {
      id: matchId
    },
    include: {
      teamA: {
        include: {
          players: true
        }
      },
      teamB: {
        include: {
          players: true
        }
      },
      balls: {
        orderBy: [
          {
            inningNumber: 'asc'
          },
          {
            overNumber: 'asc'
          },
          {
            ballNumber: 'asc'
          },
          {
            id: 'asc'
          }
        ]
      }
    }
  });

  if (!match || match.userId !== auth.user.id) {
    return {
      notFound: true
    };
  }

  const firstInningsBattingTeam =
    match.battingFirstTeamId === match.teamB.id ? match.teamB : match.teamA;
  const firstInningsBowlingTeam =
    firstInningsBattingTeam.id === match.teamA.id ? match.teamB : match.teamA;
  const secondInningsBattingTeam =
    firstInningsBattingTeam.id === match.teamA.id ? match.teamB : match.teamA;
  const secondInningsBowlingTeam =
    secondInningsBattingTeam.id === match.teamA.id ? match.teamB : match.teamA;

  const firstInningsStriker =
    findPlayerById(firstInningsBattingTeam.players, match.openingStrikerId) || firstInningsBattingTeam.players[0];
  const firstInningsNonStriker =
    findPlayerById(firstInningsBattingTeam.players, match.openingNonStrikerId) ||
    firstInningsBattingTeam.players.filter(function filterPlayer(player) {
      return !firstInningsStriker || player.id !== firstInningsStriker.id;
    })[0] ||
    firstInningsStriker;
  const firstInningsBowler =
    findPlayerById(firstInningsBowlingTeam.players, match.openingBowlerId) || firstInningsBowlingTeam.players[0];

  const secondInningsStriker = secondInningsBattingTeam.players[0] || { id: 0, name: 'Select Player', role: 'BATSMAN' };
  const secondInningsNonStriker =
    secondInningsBattingTeam.players[1] ||
    secondInningsBattingTeam.players[0] ||
    { id: 0, name: 'Select Player', role: 'BATSMAN' };
  const secondInningsBowler = secondInningsBowlingTeam.players[0] || { id: 0, name: 'Select Bowler', role: 'BOWLER' };

  const summaryState = buildMatchState({
    totalOvers: match.totalOvers,
    balls: match.balls,
    firstInnings: {
      inningNumber: 1,
      battingTeamId: firstInningsBattingTeam.id,
      battingTeamName: firstInningsBattingTeam.name,
      bowlingTeamId: firstInningsBowlingTeam.id,
      bowlingTeamName: firstInningsBowlingTeam.name,
      battingPlayers: firstInningsBattingTeam.players,
      bowlingPlayers: firstInningsBowlingTeam.players,
      striker: firstInningsStriker,
      nonStriker: firstInningsNonStriker,
      bowler: firstInningsBowler
    },
    secondInnings: {
      inningNumber: 2,
      battingTeamId: secondInningsBattingTeam.id,
      battingTeamName: secondInningsBattingTeam.name,
      bowlingTeamId: secondInningsBowlingTeam.id,
      bowlingTeamName: secondInningsBowlingTeam.name,
      battingPlayers: secondInningsBattingTeam.players,
      bowlingPlayers: secondInningsBowlingTeam.players,
      striker: secondInningsStriker,
      nonStriker: secondInningsNonStriker,
      bowler: secondInningsBowler
    }
  });

  return {
    props: {
      user: {
        id: auth.user.id,
        name: auth.user.name,
        email: auth.user.email
      },
      match: JSON.parse(JSON.stringify(match)),
      matchSummary: {
        winnerText: summaryState.winnerText,
        firstInningsScore: summaryState.innings[1].totalRuns + '/' + summaryState.innings[1].wickets,
        secondInningsScore: summaryState.innings[2].totalRuns + '/' + summaryState.innings[2].wickets,
        phaseLabel: summaryState.phase === 'COMPLETED' ? 'Complete' : 'Live'
      },
      matchContext: JSON.parse(
        JSON.stringify({
          balls: match.balls,
          firstInnings: {
            inningNumber: 1,
            battingTeamId: firstInningsBattingTeam.id,
            battingTeamName: firstInningsBattingTeam.name,
            bowlingTeamId: firstInningsBowlingTeam.id,
            bowlingTeamName: firstInningsBowlingTeam.name,
            battingPlayers: firstInningsBattingTeam.players,
            bowlingPlayers: firstInningsBowlingTeam.players,
            striker: firstInningsStriker,
            nonStriker: firstInningsNonStriker,
            bowler: firstInningsBowler
          },
          secondInnings: {
            inningNumber: 2,
            battingTeamId: secondInningsBattingTeam.id,
            battingTeamName: secondInningsBattingTeam.name,
            bowlingTeamId: secondInningsBowlingTeam.id,
            bowlingTeamName: secondInningsBowlingTeam.name,
            battingPlayers: secondInningsBattingTeam.players,
            bowlingPlayers: secondInningsBowlingTeam.players,
            striker: secondInningsStriker,
            nonStriker: secondInningsNonStriker,
            bowler: secondInningsBowler
          }
        })
      )
    }
  };
}

function findPlayerById(players, playerId) {
  return players.find(function findPlayer(player) {
    return Number(player.id) === Number(playerId);
  });
}

function buildTossSummary(match) {
  if (!match.tossWinnerTeamId || !match.tossDecision) {
    return 'Quick match setup is using the saved opening lineup.';
  }

  const tossWinner =
    match.tossWinnerTeamId === match.teamB.id ? match.teamB.name : match.teamA.name;
  const decisionText = match.tossDecision === 'BOWL' ? 'elected to bowl first' : 'elected to bat first';
  return tossWinner + ' won the toss and ' + decisionText + '.';
}

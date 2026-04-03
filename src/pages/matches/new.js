import { useState } from 'react';
import { useRouter } from 'next/router';
import Layout from '@/components/Layout';
import { requirePageUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

export default function NewMatchPage({ teams, user }) {
  const router = useRouter();
  const defaultTeamAId = teams[0] ? String(teams[0].id) : '';
  const defaultTeamBId = teams[1] ? String(teams[1].id) : '';
  const [formState, setFormState] = useState({
    teamAId: defaultTeamAId,
    teamBId: defaultTeamBId,
    totalOvers: '20',
    tossWinnerTeamId: defaultTeamAId,
    tossDecision: 'BAT',
    openingStrikerId: '',
    openingNonStrikerId: '',
    openingBowlerId: ''
  });
  const [errorMessage, setErrorMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const sameTeamSelected = formState.teamAId && formState.teamAId === formState.teamBId;
  const teamA = findTeamById(teams, formState.teamAId);
  const teamB = findTeamById(teams, formState.teamBId);
  const tossWinnerTeam = findTeamById(teams, formState.tossWinnerTeamId);
  const battingFirstTeam = getBattingFirstTeam(teamA, teamB, tossWinnerTeam, formState.tossDecision);
  const bowlingFirstTeam = getBowlingFirstTeam(teamA, teamB, battingFirstTeam);
  const teamAChoices = teams.filter(function filterTeam(team) {
    return String(team.id) !== String(formState.teamBId);
  });
  const teamBChoices = teams.filter(function filterTeam(team) {
    return String(team.id) !== String(formState.teamAId);
  });

  const battingPlayers = battingFirstTeam ? battingFirstTeam.players : [];
  const bowlingPlayers = bowlingFirstTeam ? bowlingFirstTeam.players : [];
  const missingOpeningPlayers = battingPlayers.length < 2 || bowlingPlayers.length < 1;
  const incompleteSelection =
    !formState.openingStrikerId || !formState.openingNonStrikerId || !formState.openingBowlerId;
  const sameBattersSelected =
    formState.openingStrikerId &&
    formState.openingNonStrikerId &&
    formState.openingStrikerId === formState.openingNonStrikerId;

  async function createMatch(event) {
    event.preventDefault();
    setErrorMessage('');

    if (sameTeamSelected) {
      setErrorMessage('Please choose two different teams before starting the match.');
      return;
    }

    if (missingOpeningPlayers) {
      setErrorMessage('Add at least 2 batting players and 1 bowling player before starting the match.');
      return;
    }

    if (sameBattersSelected) {
      setErrorMessage('Striker and non-striker must be different players.');
      return;
    }

    if (incompleteSelection || !battingFirstTeam || !bowlingFirstTeam) {
      setErrorMessage('Please finish the toss and opening player setup.');
      return;
    }

    setIsSubmitting(true);

    try {
      const response = await fetch('/api/matches', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          teamAId: Number(formState.teamAId),
          teamBId: Number(formState.teamBId),
          totalOvers: Number(formState.totalOvers),
          tossWinnerTeamId: Number(formState.tossWinnerTeamId),
          tossDecision: formState.tossDecision,
          battingFirstTeamId: battingFirstTeam.id,
          bowlingFirstTeamId: bowlingFirstTeam.id,
          openingStrikerId: Number(formState.openingStrikerId),
          openingNonStrikerId: Number(formState.openingNonStrikerId),
          openingBowlerId: Number(formState.openingBowlerId)
        })
      });

      const data = await response.json();

      if (!response.ok) {
        setErrorMessage(data.message || 'Could not create the match.');
        return;
      }

      router.push('/matches/' + data.id + '/live');
    } catch (error) {
      setErrorMessage(error.message || 'Could not create the match.');
    } finally {
      setIsSubmitting(false);
    }
  }

  function updateTeams(nextState) {
    const nextTeamA = findTeamById(teams, nextState.teamAId);
    const nextTeamB = findTeamById(teams, nextState.teamBId);
    const availableTeams = [nextTeamA, nextTeamB].filter(Boolean);
    const nextTossWinner = availableTeams.some(function checkTeam(team) {
      return String(team.id) === nextState.tossWinnerTeamId;
    })
      ? nextState.tossWinnerTeamId
      : availableTeams[0]
        ? String(availableTeams[0].id)
        : '';

    setFormState({
      teamAId: nextState.teamAId,
      teamBId: nextState.teamBId,
      totalOvers: nextState.totalOvers,
      tossWinnerTeamId: nextTossWinner,
      tossDecision: nextState.tossDecision,
      openingStrikerId: '',
      openingNonStrikerId: '',
      openingBowlerId: ''
    });
    setErrorMessage('');
  }

  return (
    <Layout title="Quick Match" user={user}>
      <section className="rounded-3xl bg-white p-6 shadow-card">
        <p className="text-sm uppercase tracking-[0.3em] text-scoreboard-700">Start Match</p>
        <form className="mt-6 space-y-6" onSubmit={createMatch}>
          <div className="grid gap-4 md:grid-cols-2">
            <FieldLabel label="Team A">
              <select
                className="rounded-2xl border border-pitch-100 px-4 py-3"
                value={formState.teamAId}
                onChange={function onChange(event) {
                  updateTeams({
                    ...formState,
                    teamAId: event.target.value
                  });
                }}
              >
                {teamAChoices.map(function mapTeam(team) {
                  return (
                    <option key={team.id} value={team.id}>
                      {team.name}
                    </option>
                  );
                })}
              </select>
            </FieldLabel>

            <FieldLabel label="Team B">
              <select
                className="rounded-2xl border border-pitch-100 px-4 py-3"
                value={formState.teamBId}
                onChange={function onChange(event) {
                  updateTeams({
                    ...formState,
                    teamBId: event.target.value
                  });
                }}
              >
                {teamBChoices.map(function mapTeam(team) {
                  return (
                    <option key={team.id} value={team.id}>
                      {team.name}
                    </option>
                  );
                })}
              </select>
            </FieldLabel>
          </div>

          <div className="grid gap-4 md:grid-cols-3">
            <FieldLabel label="Overs">
              <input
                className="rounded-2xl border border-pitch-100 px-4 py-3"
                min="1"
                type="number"
                value={formState.totalOvers}
                onChange={function onChange(event) {
                  setFormState({
                    ...formState,
                    totalOvers: event.target.value
                  });
                }}
              />
            </FieldLabel>

            <FieldLabel label="Toss Winner">
              <select
                className="rounded-2xl border border-pitch-100 px-4 py-3"
                value={formState.tossWinnerTeamId}
                onChange={function onChange(event) {
                  setFormState({
                    ...formState,
                    tossWinnerTeamId: event.target.value,
                    openingStrikerId: '',
                    openingNonStrikerId: '',
                    openingBowlerId: ''
                  });
                  setErrorMessage('');
                }}
              >
                {[teamA, teamB].filter(Boolean).map(function mapTeam(team) {
                  return (
                    <option key={team.id} value={team.id}>
                      {team.name}
                    </option>
                  );
                })}
              </select>
            </FieldLabel>

            <FieldLabel label="Toss Decision">
              <select
                className="rounded-2xl border border-pitch-100 px-4 py-3"
                value={formState.tossDecision}
                onChange={function onChange(event) {
                  setFormState({
                    ...formState,
                    tossDecision: event.target.value,
                    openingStrikerId: '',
                    openingNonStrikerId: '',
                    openingBowlerId: ''
                  });
                  setErrorMessage('');
                }}
              >
                <option value="BAT">Bat First</option>
                <option value="BOWL">Bowl First</option>
              </select>
            </FieldLabel>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <div className="rounded-3xl bg-pitch-50 p-5">
              <p className="text-sm uppercase tracking-[0.3em] text-scoreboard-700">First Innings</p>
              <h2 className="mt-2 text-2xl font-semibold text-scoreboard-900">
                {battingFirstTeam ? battingFirstTeam.name : 'Select teams'}
              </h2>
              <p className="mt-2 text-sm text-slate-600">
                {battingFirstTeam && bowlingFirstTeam
                  ? battingFirstTeam.name + ' will bat first and ' + bowlingFirstTeam.name + ' will bowl first.'
                  : 'Complete the toss setup to confirm innings order.'}
              </p>
            </div>

            <div className="rounded-3xl bg-scoreboard-900 p-5 text-white">
              <p className="text-sm uppercase tracking-[0.3em] text-pitch-200">Opening XI Setup</p>
              <p className="mt-2 text-sm text-pitch-100">
                Pick the two opening batters and the starting bowler before opening the scorer.
              </p>
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-3">
            <FieldLabel label="Opening Striker">
              <p className="mb-2 text-xs uppercase tracking-[0.2em] text-scoreboard-700">
                Batting Team: {battingFirstTeam ? battingFirstTeam.name : 'Not selected'}
              </p>
              <select
                key={'striker-' + (battingFirstTeam ? battingFirstTeam.id : 'none')}
                className="rounded-2xl border border-pitch-100 px-4 py-3"
                value={formState.openingStrikerId}
                onChange={function onChange(event) {
                  setFormState({
                    ...formState,
                    openingStrikerId: event.target.value
                  });
                  setErrorMessage('');
                }}
                disabled={!battingPlayers.length}
              >
                <option value="">Select striker</option>
                {battingPlayers.map(function mapPlayer(player) {
                  return (
                    <option key={player.id} value={player.id}>
                      {player.name} ({formatRole(player.role)})
                    </option>
                  );
                })}
              </select>
            </FieldLabel>

            <FieldLabel label="Opening Non-Striker">
              <p className="mb-2 text-xs uppercase tracking-[0.2em] text-scoreboard-700">
                Batting Team: {battingFirstTeam ? battingFirstTeam.name : 'Not selected'}
              </p>
              <select
                key={'non-striker-' + (battingFirstTeam ? battingFirstTeam.id : 'none')}
                className="rounded-2xl border border-pitch-100 px-4 py-3"
                value={formState.openingNonStrikerId}
                onChange={function onChange(event) {
                  setFormState({
                    ...formState,
                    openingNonStrikerId: event.target.value
                  });
                  setErrorMessage('');
                }}
                disabled={!battingPlayers.length}
              >
                <option value="">Select non-striker</option>
                {battingPlayers.map(function mapPlayer(player) {
                  return (
                    <option key={player.id} value={player.id}>
                      {player.name} ({formatRole(player.role)})
                    </option>
                  );
                })}
              </select>
            </FieldLabel>

            <FieldLabel label="Opening Bowler">
              <p className="mb-2 text-xs uppercase tracking-[0.2em] text-scoreboard-700">
                Bowling Team: {bowlingFirstTeam ? bowlingFirstTeam.name : 'Not selected'}
              </p>
              <select
                key={'bowler-' + (bowlingFirstTeam ? bowlingFirstTeam.id : 'none')}
                className="rounded-2xl border border-pitch-100 px-4 py-3"
                value={formState.openingBowlerId}
                onChange={function onChange(event) {
                  setFormState({
                    ...formState,
                    openingBowlerId: event.target.value
                  });
                  setErrorMessage('');
                }}
                disabled={!bowlingPlayers.length}
              >
                <option value="">Select bowler</option>
                {bowlingPlayers.map(function mapPlayer(player) {
                  return (
                    <option key={player.id} value={player.id}>
                      {player.name} ({formatRole(player.role)})
                    </option>
                  );
                })}
              </select>
            </FieldLabel>
          </div>

          {errorMessage ? <p className="text-sm text-red-600">{errorMessage}</p> : null}
          {missingOpeningPlayers ? (
            <p className="text-sm text-amber-700">
              The batting side needs at least 2 players and the bowling side needs at least 1 player.
            </p>
          ) : null}

          <button
            className="w-full rounded-2xl bg-scoreboard-900 px-5 py-3 font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60"
            type="submit"
            disabled={isSubmitting}
          >
            {isSubmitting ? 'Opening Match...' : 'Open Live Scorer'}
          </button>
        </form>
      </section>
    </Layout>
  );
}

function FieldLabel({ label, children }) {
  return (
    <label className="block">
      <span className="mb-2 block text-sm font-medium text-scoreboard-900">{label}</span>
      {children}
    </label>
  );
}

function findTeamById(teams, teamId) {
  return teams.find(function findTeam(team) {
    return String(team.id) === String(teamId);
  });
}

function formatRole(role) {
  return role.replace('_', '-');
}

function getBattingFirstTeam(teamA, teamB, tossWinnerTeam, tossDecision) {
  if (!teamA || !teamB || !tossWinnerTeam) {
    return null;
  }

  if (tossDecision === 'BAT') {
    return tossWinnerTeam;
  }

  return tossWinnerTeam.id === teamA.id ? teamB : teamA;
}

function getBowlingFirstTeam(teamA, teamB, battingFirstTeam) {
  if (!teamA || !teamB || !battingFirstTeam) {
    return null;
  }

  return battingFirstTeam.id === teamA.id ? teamB : teamA;
}

export async function getServerSideProps(context) {
  const auth = await requirePageUser(context);

  if (auth.redirect) {
    return auth;
  }

  const teams = await prisma.team.findMany({
    where: {
      userId: auth.user.id
    },
    include: {
      players: {
        orderBy: {
          createdAt: 'asc'
        }
      }
    },
    orderBy: {
      name: 'asc'
    }
  });

  return {
    props: {
      user: {
        id: auth.user.id,
        name: auth.user.name,
        email: auth.user.email
      },
      teams: JSON.parse(JSON.stringify(teams))
    }
  };
}

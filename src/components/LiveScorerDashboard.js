import { useMemo, useState } from 'react';
import {
  applyBallEvent,
  buildMatchState,
  setIncomingBatterForCurrentInning,
  startSecondInnings
} from '@/lib/matchState';

const scoringButtons = [
  { label: '0', runsScored: 0 },
  { label: '1', runsScored: 1 },
  { label: '2', runsScored: 2 },
  { label: '3', runsScored: 3 },
  { label: '4', runsScored: 4 },
  { label: '6', runsScored: 6 },
  { label: 'Wide', runsScored: 0, extraType: 'WIDE' },
  { label: 'No Ball', runsScored: 0, extraType: 'NO_BALL' },
  { label: 'Leg Bye', action: 'LEG_BYE' },
  { label: 'Wicket', runsScored: 0, isWicket: true, wicketType: 'BOWLED' }
];

export default function LiveScorerDashboard({ match, matchContext }) {
  const [scoreState, setScoreState] = useState(
    buildMatchState({
      totalOvers: match.totalOvers,
      balls: matchContext.balls,
      firstInnings: matchContext.firstInnings,
      secondInnings: matchContext.secondInnings
    })
  );
  const [saving, setSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [secondInningsSetup, setSecondInningsSetup] = useState({
    strikerId: String(matchContext.secondInnings.striker.id || ''),
    nonStrikerId: String(matchContext.secondInnings.nonStriker.id || ''),
    bowlerId: String(matchContext.secondInnings.bowler.id || '')
  });
  const [nextBowlerId, setNextBowlerId] = useState('');
  const [nextBatterId, setNextBatterId] = useState('');
  const [legByeRuns, setLegByeRuns] = useState('');
  const [showLegByePicker, setShowLegByePicker] = useState(false);
  const [showSummary, setShowSummary] = useState(false);

  const activeInnings = scoreState.innings[scoreState.currentInningNumber];
  const firstInnings = scoreState.innings[1];
  const secondInnings = scoreState.innings[2];
  const canScore =
    !saving &&
    scoreState.phase === 'LIVE' &&
    !scoreState.needsBowlerChange &&
    !activeInnings.needsNewBatter;
  const availableNextBowlers = activeInnings.bowlingPlayers.filter(function filterPlayer(player) {
    return player.id !== activeInnings.bowler.id;
  });
  const availableIncomingBatters = activeInnings.battingPlayers.filter(function filterPlayer(player) {
    const dismissed = activeInnings.dismissedPlayerIds.some(function hasDismissal(playerId) {
      return Number(playerId) === Number(player.id);
    });
    return !dismissed && Number(player.id) !== Number(activeInnings.nonStriker.id);
  });
  const targetText = scoreState.target ? 'Target ' + scoreState.target : 'Setting a target';
  const chaseText =
    scoreState.currentInningNumber === 2 && scoreState.target
      ? Math.max(scoreState.target - activeInnings.totalRuns, 0) +
        ' runs needed from ' +
        getBallsRemaining(activeInnings, scoreState.totalOvers) +
        ' balls'
      : activeInnings.battingTeamName + ' batting';
  const displayedRecentBalls = activeInnings.recentBalls.length ? activeInnings.recentBalls : firstInnings.recentBalls;
  const battingRows = getVisibleBattingRows(activeInnings);
  const bowlingRows = getVisibleBowlingRows(activeInnings);
  const currentRunRate = calculateRate(activeInnings.totalRuns, activeInnings.legalBallsBowled);
  const requiredRunRate =
    scoreState.currentInningNumber === 2 && scoreState.target
      ? calculateRequiredRate(activeInnings.totalRuns, scoreState.target, activeInnings.legalBallsBowled, scoreState.totalOvers)
      : null;
  const matchSummary = useMemo(function buildSummary() {
    return buildMatchSummary(firstInnings, secondInnings, scoreState.winnerText);
  }, [firstInnings, secondInnings, scoreState.winnerText]);

  async function handleBallClick(buttonConfig) {
    if (buttonConfig.action === 'LEG_BYE') {
      setShowLegByePicker(true);
      setLegByeRuns('');
      return;
    }

    await saveBallEvent(buttonConfig);
  }

  async function saveBallEvent(buttonConfig) {
    if (!canScore) {
      return;
    }

    const payload = {
      matchId: match.id,
      inningNumber: scoreState.currentInningNumber,
      overNumber: activeInnings.completedOvers,
      ballNumber: activeInnings.ballsInOver + 1,
      bowlerId: activeInnings.bowler.id,
      batsmanId: activeInnings.striker.id,
      runsScored: buttonConfig.runsScored,
      extraType: buttonConfig.extraType || null,
      isWicket: Boolean(buttonConfig.isWicket),
      wicketType: buttonConfig.wicketType || null
    };

    const optimisticNextState = applyBallEvent(scoreState, payload);
    setScoreState(optimisticNextState);
    setSaving(true);
    setErrorMessage('');

    try {
      const response = await fetch('/api/balls', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(payload)
      });
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || 'Could not save the ball.');
      }
    } catch (error) {
      setScoreState(scoreState);
      setErrorMessage(error.message);
    } finally {
      setSaving(false);
    }
  }

  function confirmLegBye() {
    if (!legByeRuns) {
      setErrorMessage('Choose leg bye runs before continuing.');
      return;
    }

    setShowLegByePicker(false);
    setErrorMessage('');
    saveBallEvent({
      runsScored: Number(legByeRuns),
      extraType: 'LEG_BYE'
    });
  }

  function confirmNextBowler() {
    if (!nextBowlerId) {
      return;
    }

    setScoreState(setNextBowler(scoreState, Number(nextBowlerId)));
    setNextBowlerId('');
  }

  function confirmIncomingBatter() {
    if (!nextBatterId) {
      setErrorMessage('Please choose the next batter after the wicket.');
      return;
    }

    setScoreState(setIncomingBatterForCurrentInning(scoreState, Number(nextBatterId)));
    setNextBatterId('');
    setErrorMessage('');
  }

  function confirmSecondInnings() {
    if (
      !secondInningsSetup.strikerId ||
      !secondInningsSetup.nonStrikerId ||
      !secondInningsSetup.bowlerId ||
      secondInningsSetup.strikerId === secondInningsSetup.nonStrikerId
    ) {
      setErrorMessage('Please select two different opening batters and one opening bowler for the chase.');
      return;
    }

    setScoreState(
      startSecondInnings(scoreState, {
        strikerId: Number(secondInningsSetup.strikerId),
        nonStrikerId: Number(secondInningsSetup.nonStrikerId),
        bowlerId: Number(secondInningsSetup.bowlerId)
      })
    );
    setErrorMessage('');
  }

  return (
    <>
      <section className="mb-6">
        <div className="flex items-center gap-4">
          <div className="h-px flex-1 bg-gradient-to-r from-transparent via-scoreboard-700/40 to-transparent" />
          <p className="text-3xl font-semibold uppercase tracking-[0.2em] text-scoreboard-900">Summary</p>
          <div className="h-px flex-1 bg-gradient-to-r from-transparent via-scoreboard-700/40 to-transparent" />
        </div>
      </section>

      <section className="mb-6 grid gap-4 md:grid-cols-3">
        <SummaryCard
          label="1st Innings"
          value={firstInnings.totalRuns + '/' + firstInnings.wickets}
          helper={formatOvers(firstInnings) + ' | CRR ' + calculateRate(firstInnings.totalRuns, firstInnings.legalBallsBowled)}
          tone="light"
        />
        <SummaryCard
          label="2nd Innings"
          value={secondInnings.totalRuns + '/' + secondInnings.wickets}
          helper={
            formatOvers(secondInnings) +
            ' | CRR ' +
            calculateRate(secondInnings.totalRuns, secondInnings.legalBallsBowled) +
            (requiredRunRate ? ' | RRR ' + requiredRunRate : '')
          }
          tone="light"
        />
        <SummaryCard
          label="Match State"
          value={scoreState.phase === 'COMPLETED' ? 'Complete' : targetText}
          helper={scoreState.phase === 'COMPLETED' ? scoreState.winnerText : chaseText}
          tone="light"
        />
      </section>

      <section className="grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">
        <div className="rounded-[2rem] bg-scoreboard-900 p-6 text-white shadow-card">
          <div className="flex items-start justify-between border-b border-white/10 pb-5">
            <div>
              <p className="text-sm uppercase tracking-[0.35em] text-pitch-200">
                Innings {scoreState.currentInningNumber} - {activeInnings.battingTeamName}
              </p>
              <h2 className="mt-2 text-5xl font-semibold">
                {activeInnings.totalRuns}/{activeInnings.wickets}
              </h2>
              <p className="mt-2 text-sm text-pitch-100">{chaseText}</p>
            </div>
            <div className="rounded-3xl bg-white/8 px-5 py-4 text-right">
              <p className="text-xs uppercase tracking-[0.35em] text-pitch-200">Overs</p>
              <p className="mt-2 text-4xl font-semibold">{formatOvers(activeInnings)}</p>
            </div>
          </div>

          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            <StatPill label="CRR" value={currentRunRate} />
            {requiredRunRate ? <StatPill label="RRR" value={requiredRunRate} /> : <StatPill label="Status" value="Setting target" />}
          </div>

          <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-5">
            {scoringButtons.map(function mapButton(button) {
              return (
                <button
                  key={button.label}
                  type="button"
                  onClick={function onClick() {
                    handleBallClick(button);
                  }}
                  className="rounded-2xl bg-white/95 px-4 py-4 text-sm font-semibold text-scoreboard-900 transition hover:-translate-y-0.5 hover:bg-pitch-100 disabled:cursor-not-allowed disabled:bg-white/40 disabled:text-scoreboard-700"
                  disabled={!canScore}
                >
                  {button.label}
                </button>
              );
            })}
          </div>

          {scoreState.needsBowlerChange ? (
            <p className="mt-4 text-sm text-accent">Over complete. Choose a different bowler to continue.</p>
          ) : null}
          {activeInnings.needsNewBatter ? (
            <p className="mt-4 text-sm text-accent">Wicket fell. Select the next batter before the next ball.</p>
          ) : null}
          {scoreState.phase === 'INNINGS_BREAK' ? (
            <p className="mt-4 text-sm text-accent">
              First innings complete. Set the chase lineup before starting innings 2.
            </p>
          ) : null}
          {scoreState.phase === 'COMPLETED' ? (
            <div className="mt-5 rounded-[1.5rem] bg-gradient-to-r from-emerald-400 to-lime-300 px-5 py-4 text-scoreboard-900 animate-victory-pop">
              <p className="text-xs uppercase tracking-[0.35em]">Match Result</p>
              <p className="mt-2 text-2xl font-semibold">{scoreState.winnerText}</p>
              <button
                className="mt-4 rounded-2xl bg-scoreboard-900 px-5 py-3 text-sm font-semibold text-white"
                type="button"
                onClick={function onClick() {
                  setShowSummary(true);
                }}
              >
                View Summary
              </button>
            </div>
          ) : null}
          {errorMessage ? <p className="mt-4 text-sm text-red-300">{errorMessage}</p> : null}

          <section className="mt-6 rounded-[1.5rem] bg-sky-700 px-5 py-5">
            <p className="text-xs uppercase tracking-[0.35em] text-sky-100">Match Flow</p>
            <div className="mt-4 space-y-2 text-base font-medium text-white">
              {displayedRecentBalls.length ? (
                displayedRecentBalls.slice(0, 4).map(function mapBall(ball, index) {
                  return (
                    <p key={ball.inningNumber + '-' + ball.over + '-' + ball.ball + '-' + index}>
                      Over {ball.over}.{ball.ball}: {ball.label}
                    </p>
                  );
                })
              ) : (
                <p>No deliveries recorded yet.</p>
              )}
            </div>
          </section>
        </div>

        <aside className="grid gap-6">
          <ScoreTable
            title="Batting"
            columns={['Batter', 'R', 'B', '4s', '6s', 'SR']}
            rows={battingRows.map(function mapRow(row) {
              return [
                row.name + (row.isStriker ? ' *' : ''),
                String(row.runs),
                String(row.balls),
                String(row.fours),
                String(row.sixes),
                formatStrikeRate(row.runs, row.balls)
              ];
            })}
            emptyMessage="No batting action yet."
          />

          <ScoreTable
            title="Bowling"
            columns={['Bowler', 'O', 'M', 'R', 'W', 'WD', 'NB', 'Econ']}
            rows={bowlingRows.map(function mapRow(row) {
              return [
                row.name,
                formatBallsAsOvers(row.legalBalls),
                String(row.maidens),
                String(row.runsConceded),
                String(row.wickets),
                String(row.wides),
                String(row.noBalls),
                formatEconomy(row.runsConceded, row.legalBalls)
              ];
            })}
            emptyMessage="No bowling figures yet."
          />

          <section className="rounded-[2rem] border border-pitch-100 bg-white p-6 shadow-card">
            <p className="text-sm uppercase tracking-[0.35em] text-scoreboard-700">Recent Balls</p>
            <div className="mt-4 flex flex-wrap gap-3">
              {displayedRecentBalls.length ? (
                displayedRecentBalls.map(function mapBall(ball, index) {
                  return (
                    <div
                      key={ball.inningNumber + '-' + ball.over + '-' + ball.ball + '-' + index}
                      className="rounded-2xl border border-pitch-100 bg-pitch-50 px-4 py-3"
                    >
                      <p className="text-xs text-scoreboard-700">
                        {ball.over}.{ball.ball}
                      </p>
                      <p className="text-xl font-semibold text-scoreboard-900">{ball.label}</p>
                    </div>
                  );
                })
              ) : (
                <p className="text-sm text-slate-500">No deliveries recorded yet.</p>
              )}
            </div>
          </section>
        </aside>
      </section>

      {showLegByePicker ? (
        <OverlayCard
          title="Leg Bye Runs"
          description="Leg byes count to the team total, not to the batter. Choose how many completed leg-bye runs were taken."
        >
          <div className="grid grid-cols-4 gap-3">
            {[1, 2, 3, 4].map(function mapRun(run) {
              return (
                <button
                  key={run}
                  className={
                    'rounded-2xl px-4 py-4 font-semibold ' +
                    (String(run) === legByeRuns ? 'bg-scoreboard-900 text-white' : 'bg-pitch-50 text-scoreboard-900')
                  }
                  type="button"
                  onClick={function onClick() {
                    setLegByeRuns(String(run));
                  }}
                >
                  {run}
                </button>
              );
            })}
          </div>
          <button className="mt-4 w-full rounded-2xl bg-scoreboard-900 px-5 py-3 font-semibold text-white" type="button" onClick={confirmLegBye}>
            Add Leg Bye
          </button>
        </OverlayCard>
      ) : null}

      {scoreState.needsBowlerChange ? (
        <OverlayCard title="Choose Next Bowler" description="A bowler cannot bowl two consecutive overs, so pick a different bowler for the new over.">
          {availableNextBowlers.length ? (
            <>
              <select
                className="w-full rounded-2xl border border-pitch-100 px-4 py-3"
                value={nextBowlerId}
                onChange={function onChange(event) {
                  setNextBowlerId(event.target.value);
                }}
              >
                <option value="">Select next bowler</option>
                {availableNextBowlers.map(function mapPlayer(player) {
                  return (
                    <option key={player.id} value={player.id}>
                      {player.name} ({formatRole(player.role)})
                    </option>
                  );
                })}
              </select>
              <button className="mt-4 w-full rounded-2xl bg-scoreboard-900 px-5 py-3 font-semibold text-white" type="button" onClick={confirmNextBowler}>
                Confirm Bowler
              </button>
            </>
          ) : (
            <p className="text-sm text-red-600">Add another player to the bowling team so the over can continue with a different bowler.</p>
          )}
        </OverlayCard>
      ) : null}

      {activeInnings.needsNewBatter ? (
        <OverlayCard title="Choose New Batter" description="A wicket has fallen. Select the incoming batter before scoring the next delivery.">
          {availableIncomingBatters.length ? (
            <>
              <select
                className="w-full rounded-2xl border border-pitch-100 px-4 py-3"
                value={nextBatterId}
                onChange={function onChange(event) {
                  setNextBatterId(event.target.value);
                }}
              >
                <option value="">Select incoming batter</option>
                {availableIncomingBatters.map(function mapPlayer(player) {
                  return (
                    <option key={player.id} value={player.id}>
                      {player.name} ({formatRole(player.role)})
                    </option>
                  );
                })}
              </select>
              <button className="mt-4 w-full rounded-2xl bg-scoreboard-900 px-5 py-3 font-semibold text-white" type="button" onClick={confirmIncomingBatter}>
                Confirm Batter
              </button>
            </>
          ) : (
            <p className="text-sm text-red-600">No batting players remain available. This innings should be complete.</p>
          )}
        </OverlayCard>
      ) : null}

      {scoreState.phase === 'INNINGS_BREAK' ? (
        <OverlayCard
          title="Start Second Innings"
          description={
            matchContext.secondInnings.battingTeamName +
            ' are chasing ' +
            scoreState.target +
            '. Choose the opening batters and bowler before play resumes.'
          }
        >
          <div className="grid gap-5">
            <div>
              <p className="text-sm uppercase tracking-[0.25em] text-scoreboard-700">Batting Team</p>
              <p className="mt-2 font-semibold text-scoreboard-900">{matchContext.secondInnings.battingTeamName}</p>
              <div className="mt-3 grid gap-3">
                <select
                  className="rounded-2xl border border-pitch-100 px-4 py-3"
                  value={secondInningsSetup.strikerId}
                  onChange={function onChange(event) {
                    setSecondInningsSetup({
                      ...secondInningsSetup,
                      strikerId: event.target.value
                    });
                  }}
                >
                  <option value="">Opening striker</option>
                  {matchContext.secondInnings.battingPlayers.map(function mapPlayer(player) {
                    return (
                      <option key={player.id} value={player.id}>
                        {player.name} ({formatRole(player.role)})
                      </option>
                    );
                  })}
                </select>
                <select
                  className="rounded-2xl border border-pitch-100 px-4 py-3"
                  value={secondInningsSetup.nonStrikerId}
                  onChange={function onChange(event) {
                    setSecondInningsSetup({
                      ...secondInningsSetup,
                      nonStrikerId: event.target.value
                    });
                  }}
                >
                  <option value="">Opening non-striker</option>
                  {matchContext.secondInnings.battingPlayers.map(function mapPlayer(player) {
                    return (
                      <option key={player.id} value={player.id}>
                        {player.name} ({formatRole(player.role)})
                      </option>
                    );
                  })}
                </select>
              </div>
            </div>

            <div className="border-t border-dashed border-pitch-200" />

            <div>
              <p className="text-sm uppercase tracking-[0.25em] text-scoreboard-700">Bowling Team</p>
              <p className="mt-2 font-semibold text-scoreboard-900">{matchContext.secondInnings.bowlingTeamName}</p>
              <div className="mt-3">
                <select
                  className="w-full rounded-2xl border border-pitch-100 px-4 py-3"
                  value={secondInningsSetup.bowlerId}
                  onChange={function onChange(event) {
                    setSecondInningsSetup({
                      ...secondInningsSetup,
                      bowlerId: event.target.value
                    });
                  }}
                >
                  <option value="">Opening bowler</option>
                  {matchContext.secondInnings.bowlingPlayers.map(function mapPlayer(player) {
                    return (
                      <option key={player.id} value={player.id}>
                        {player.name} ({formatRole(player.role)})
                      </option>
                    );
                  })}
                </select>
              </div>
            </div>
          </div>
          <button className="mt-4 w-full rounded-2xl bg-scoreboard-900 px-5 py-3 font-semibold text-white" type="button" onClick={confirmSecondInnings}>
            Start Second Innings
          </button>
        </OverlayCard>
      ) : null}

      {showSummary ? (
        <OverlayCard title="Match Summary" description="Top performers and final result from this match.">
          <div className="space-y-5">
            <div className="rounded-2xl bg-gradient-to-r from-scoreboard-900 to-pitch-700 px-5 py-4 text-white">
              <p className="text-xs uppercase tracking-[0.35em] text-pitch-100">Winner</p>
              <p className="mt-2 text-2xl font-semibold">{scoreState.winnerText}</p>
            </div>

            {matchSummary.teamSummaries.map(function mapTeam(teamSummary) {
              return (
                <div key={teamSummary.teamName} className="rounded-2xl border border-pitch-100 bg-pitch-50 p-4">
                  <p className="text-sm uppercase tracking-[0.25em] text-scoreboard-700">{teamSummary.teamName}</p>
                  <div className="mt-3 grid gap-3 sm:grid-cols-2">
                    <div className="rounded-2xl bg-white px-4 py-4">
                      <p className="text-xs uppercase tracking-[0.25em] text-scoreboard-700">Top Batter</p>
                      <p className="mt-2 text-lg font-semibold text-scoreboard-900">{teamSummary.topBatter.name}</p>
                      <p className="mt-1 text-sm text-slate-600">
                        {teamSummary.topBatter.runs} runs off {teamSummary.topBatter.balls} balls
                      </p>
                    </div>
                    <div className="rounded-2xl bg-white px-4 py-4">
                      <p className="text-xs uppercase tracking-[0.25em] text-scoreboard-700">Top Bowler</p>
                      <p className="mt-2 text-lg font-semibold text-scoreboard-900">{teamSummary.topBowler.name}</p>
                      <p className="mt-1 text-sm text-slate-600">
                        {teamSummary.topBowler.wickets} wickets for {teamSummary.topBowler.runsConceded} runs
                      </p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
          <button className="mt-4 w-full rounded-2xl bg-scoreboard-900 px-5 py-3 font-semibold text-white" type="button" onClick={function onClick() {
            setShowSummary(false);
          }}>
            Close Summary
          </button>
        </OverlayCard>
      ) : null}
    </>
  );
}

function StatPill({ label, value }) {
  return (
    <div className="rounded-2xl bg-white/8 px-4 py-3">
      <p className="text-xs uppercase tracking-[0.35em] text-pitch-200">{label}</p>
      <p className="mt-2 text-2xl font-semibold text-white">{value}</p>
    </div>
  );
}

function SummaryCard({ label, value, helper, tone }) {
  const cardClass = tone === 'light' ? 'bg-white' : 'bg-scoreboard-900 text-white';
  const labelClass = tone === 'light' ? 'text-scoreboard-700' : 'text-pitch-200';
  const helperClass = tone === 'light' ? 'text-slate-600' : 'text-pitch-100';

  return (
    <article className={'rounded-[1.75rem] p-5 shadow-card ' + cardClass}>
      <p className={'text-sm uppercase tracking-[0.3em] ' + labelClass}>{label}</p>
      <p className="mt-2 text-3xl font-semibold">{value}</p>
      <p className={'mt-2 text-sm ' + helperClass}>{helper}</p>
    </article>
  );
}

function ScoreTable({ title, columns, rows, emptyMessage }) {
  return (
    <section className="rounded-[2rem] border border-pitch-100 bg-white p-6 shadow-card">
      <p className="text-sm uppercase tracking-[0.35em] text-scoreboard-700">{title}</p>
      {rows.length ? (
        <div className="mt-4 overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead>
              <tr className="border-b border-pitch-100 text-left text-scoreboard-700">
                {columns.map(function mapColumn(column) {
                  return (
                    <th key={column} className="px-2 py-2 font-medium">
                      {column}
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {rows.map(function mapRow(row, index) {
                return (
                  <tr key={title + '-' + index} className="border-b border-pitch-50 text-scoreboard-900 last:border-b-0">
                    {row.map(function mapCell(cell, cellIndex) {
                      return (
                        <td key={index + '-' + cellIndex} className="px-2 py-3">
                          {cell}
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="mt-4 text-sm text-slate-500">{emptyMessage}</p>
      )}
    </section>
  );
}

function OverlayCard({ title, description, children }) {
  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-scoreboard-900/55 px-4">
      <div className="w-full max-w-lg rounded-[2rem] bg-white p-6 shadow-card">
        <p className="text-sm uppercase tracking-[0.35em] text-scoreboard-700">{title}</p>
        <p className="mt-3 text-sm text-slate-600">{description}</p>
        <div className="mt-5">{children}</div>
      </div>
    </div>
  );
}

function getVisibleBattingRows(innings) {
  return Object.keys(innings.batterStats)
    .map(function mapStats(key) {
      return innings.batterStats[key];
    })
    .filter(function filterStats(stats) {
      return (
        stats.isOut ||
        Number(stats.playerId) === Number(innings.striker.id) ||
        Number(stats.playerId) === Number(innings.nonStriker.id)
      );
    })
    .map(function mapStats(stats) {
      return {
        name: stats.name,
        runs: stats.runs,
        balls: stats.balls,
        fours: stats.fours,
        sixes: stats.sixes,
        isStriker: Number(stats.playerId) === Number(innings.striker.id)
      };
    });
}

function getVisibleBowlingRows(innings) {
  return Object.keys(innings.bowlerStats)
    .map(function mapStats(key) {
      return innings.bowlerStats[key];
    })
    .filter(function filterStats(stats) {
      return stats.legalBalls > 0 || stats.runsConceded > 0 || stats.wickets > 0;
    });
}

function setNextBowler(state, bowlerId) {
  const clonedState = JSON.parse(JSON.stringify(state));
  const innings = clonedState.innings[clonedState.currentInningNumber];
  const bowler = innings.bowlingPlayers.find(function findPlayer(player) {
    return Number(player.id) === Number(bowlerId);
  });

  if (bowler) {
    innings.bowler = bowler;
    clonedState.needsBowlerChange = false;
  }

  return clonedState;
}

function buildMatchSummary(firstInnings, secondInnings, winnerText) {
  return {
    winnerText: winnerText,
    teamSummaries: [
      {
        teamName: firstInnings.battingTeamName,
        topBatter: findTopBatter(firstInnings.batterStats),
        topBowler: findTopBowler(secondInnings.bowlerStats)
      },
      {
        teamName: secondInnings.battingTeamName,
        topBatter: findTopBatter(secondInnings.batterStats),
        topBowler: findTopBowler(firstInnings.bowlerStats)
      }
    ]
  };
}

function findTopBatter(statsMap) {
  const stats = Object.keys(statsMap).map(function mapKey(key) {
    return statsMap[key];
  });

  return stats.sort(function sortStats(left, right) {
    if (right.runs !== left.runs) {
      return right.runs - left.runs;
    }

    return left.balls - right.balls;
  })[0] || { name: 'No score', runs: 0, balls: 0 };
}

function findTopBowler(statsMap) {
  const stats = Object.keys(statsMap).map(function mapKey(key) {
    return statsMap[key];
  });

  return stats.sort(function sortStats(left, right) {
    if (right.wickets !== left.wickets) {
      return right.wickets - left.wickets;
    }

    return left.runsConceded - right.runsConceded;
  })[0] || { name: 'No spell', wickets: 0, runsConceded: 0 };
}

function getBallsRemaining(innings, totalOvers) {
  return Math.max(totalOvers * 6 - innings.legalBallsBowled, 0);
}

function calculateRate(runs, legalBalls) {
  if (!legalBalls) {
    return '0.00';
  }

  return ((runs * 6) / legalBalls).toFixed(2);
}

function calculateRequiredRate(runs, target, legalBalls, totalOvers) {
  const remainingBalls = getBallsRemaining({ legalBallsBowled: legalBalls }, totalOvers);
  const remainingRuns = Math.max(target - runs, 0);

  if (!remainingBalls) {
    return '0.00';
  }

  return ((remainingRuns * 6) / remainingBalls).toFixed(2);
}

function formatRole(role) {
  return role.replace('_', '-');
}

function formatOvers(innings) {
  return innings.completedOvers + '.' + innings.ballsInOver;
}

function formatBallsAsOvers(legalBalls) {
  return Math.floor(legalBalls / 6) + '.' + (legalBalls % 6);
}

function formatStrikeRate(runs, balls) {
  if (!balls) {
    return '0.00';
  }

  return ((runs / balls) * 100).toFixed(2);
}

function formatEconomy(runs, legalBalls) {
  if (!legalBalls) {
    return '0.00';
  }

  return ((runs * 6) / legalBalls).toFixed(2);
}

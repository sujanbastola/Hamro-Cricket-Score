function formatBallLabel(ball) {
  if (ball.extraType === 'WIDE') {
    return 'Wd';
  }

  if (ball.extraType === 'NO_BALL') {
    return 'Nb';
  }

  if (ball.extraType === 'LEG_BYE') {
    return 'Lb' + String(ball.runsScored);
  }

  if (ball.isWicket) {
    return 'W';
  }

  return String(ball.runsScored);
}

function isLegalBall(extraType) {
  return extraType !== 'WIDE' && extraType !== 'NO_BALL';
}

function findPlayerById(players, playerId) {
  return players.find(function findPlayer(player) {
    return Number(player.id) === Number(playerId);
  });
}

function clonePlayer(player, fallbackRole) {
  if (!player) {
    return {
      id: 0,
      name: 'Select Player',
      role: fallbackRole || 'BATSMAN'
    };
  }

  return {
    id: player.id,
    name: player.name,
    role: player.role
  };
}

function createBatterStats(players) {
  return players.reduce(function reducePlayers(result, player) {
    result[player.id] = {
      playerId: player.id,
      name: player.name,
      runs: 0,
      balls: 0,
      fours: 0,
      sixes: 0,
      isOut: false
    };
    return result;
  }, {});
}

function createBowlerStats(players) {
  return players.reduce(function reducePlayers(result, player) {
    result[player.id] = {
      playerId: player.id,
      name: player.name,
      legalBalls: 0,
      maidens: 0,
      runsConceded: 0,
      wickets: 0,
      wides: 0,
      noBalls: 0,
      currentOverRuns: 0
    };
    return result;
  }, {});
}

function createInningsState(config) {
  return {
    inningNumber: config.inningNumber,
    battingTeamId: config.battingTeamId,
    battingTeamName: config.battingTeamName,
    bowlingTeamId: config.bowlingTeamId,
    bowlingTeamName: config.bowlingTeamName,
    battingPlayers: config.battingPlayers,
    bowlingPlayers: config.bowlingPlayers,
    totalRuns: 0,
    wickets: 0,
    completedOvers: 0,
    ballsInOver: 0,
    legalBallsBowled: 0,
    hasStarted: config.inningNumber === 1,
    striker: clonePlayer(config.striker, 'BATSMAN'),
    nonStriker: clonePlayer(config.nonStriker, 'BATSMAN'),
    bowler: clonePlayer(config.bowler, 'BOWLER'),
    recentBalls: [],
    dismissedPlayerIds: [],
    batterStats: createBatterStats(config.battingPlayers),
    bowlerStats: createBowlerStats(config.bowlingPlayers),
    needsNewBatter: false
  };
}

function createInitialMatchState(config) {
  return {
    totalOvers: config.totalOvers,
    currentInningNumber: 1,
    target: null,
    phase: 'LIVE',
    winnerText: '',
    needsBowlerChange: false,
    innings: {
      1: createInningsState(config.firstInnings),
      2: createInningsState(config.secondInnings)
    }
  };
}

function buildMatchState(config) {
  const state = createInitialMatchState(config);
  const sortedBalls = config.balls.slice(0).sort(function sortBalls(left, right) {
    if (left.inningNumber !== right.inningNumber) {
      return left.inningNumber - right.inningNumber;
    }

    if (left.overNumber !== right.overNumber) {
      return left.overNumber - right.overNumber;
    }

    if (left.ballNumber !== right.ballNumber) {
      return left.ballNumber - right.ballNumber;
    }

    return left.id - right.id;
  });

  sortedBalls.forEach(function eachBall(ball) {
    applyBallToMatchState(state, ball);
  });

  refreshMatchPhase(state);
  return state;
}

function applyBallEvent(previousState, event) {
  const nextState = cloneMatchState(previousState);
  applyBallToMatchState(nextState, event);
  refreshMatchPhase(nextState);
  return nextState;
}

function applyBallToMatchState(state, event) {
  state.currentInningNumber = Number(event.inningNumber);
  const innings = state.innings[state.currentInningNumber];
  innings.hasStarted = true;

  syncSelectionsFromEvent(innings, event);

  const legalBall = isLegalBall(event.extraType);
  const totalRunsFromBall =
    Number(event.runsScored) + (event.extraType === 'WIDE' || event.extraType === 'NO_BALL' ? 1 : 0);
  // Leg-byes add to the innings total without crediting the batter or charging the bowler.
  const batterGetsRuns = !event.extraType || event.extraType === 'NO_BALL';
  const bowlerConcedesRuns =
    !event.extraType || event.extraType === 'WIDE' || event.extraType === 'NO_BALL';

  const displayOver = Number(event.overNumber);
  const displayBall = Number(event.ballNumber);
  const batterStats = innings.batterStats[event.batsmanId];
  const bowlerStats = innings.bowlerStats[event.bowlerId];

  innings.totalRuns += totalRunsFromBall;

  if (batterStats && batterGetsRuns) {
    batterStats.runs += Number(event.runsScored);

    if (Number(event.runsScored) === 4) {
      batterStats.fours += 1;
    }

    if (Number(event.runsScored) === 6) {
      batterStats.sixes += 1;
    }
  }

  if (batterStats && legalBall) {
    batterStats.balls += 1;
  }

  if (bowlerStats) {
    if (bowlerConcedesRuns) {
      bowlerStats.runsConceded += totalRunsFromBall;
      bowlerStats.currentOverRuns += totalRunsFromBall;
    }

    if (legalBall) {
      bowlerStats.legalBalls += 1;
    }

    if (event.extraType === 'WIDE') {
      bowlerStats.wides += 1;
    }

    if (event.extraType === 'NO_BALL') {
      bowlerStats.noBalls += 1;
    }
  }

  if (event.isWicket) {
    innings.wickets += 1;

    if (batterStats) {
      batterStats.isOut = true;
    }

    if (bowlerStats && event.wicketType !== 'RUN_OUT') {
      bowlerStats.wickets += 1;
    }

    if (!innings.dismissedPlayerIds.some(function hasPlayer(playerId) {
      return Number(playerId) === Number(event.batsmanId);
    })) {
      innings.dismissedPlayerIds.push(Number(event.batsmanId));
    }
  }

  if (legalBall) {
    innings.ballsInOver += 1;
    innings.legalBallsBowled += 1;
  }

  if (!event.isWicket && Number(event.runsScored) % 2 === 1) {
    swapBatters(innings);
  }

  if (event.isWicket && !isInningsComplete(innings, state.totalOvers, state.target)) {
    innings.needsNewBatter = true;
    innings.striker = createIncomingBatterPlaceholder();
  }

  if (innings.ballsInOver === 6) {
    innings.completedOvers += 1;
    innings.ballsInOver = 0;
    swapBatters(innings);

    if (bowlerStats && bowlerStats.currentOverRuns === 0) {
      bowlerStats.maidens += 1;
    }

    if (bowlerStats) {
      bowlerStats.currentOverRuns = 0;
    }
  }

  innings.recentBalls.unshift({
    label: formatBallLabel(event),
    over: displayOver,
    ball: displayBall,
    inningNumber: innings.inningNumber
  });
  innings.recentBalls = innings.recentBalls.slice(0, 12);
}

function setBowlerForCurrentInning(previousState, bowlerId) {
  const nextState = cloneMatchState(previousState);
  const innings = nextState.innings[nextState.currentInningNumber];
  const bowler = findPlayerById(innings.bowlingPlayers, bowlerId);

  if (bowler) {
    innings.bowler = clonePlayer(bowler, 'BOWLER');
    nextState.needsBowlerChange = false;
  }

  return nextState;
}

function setBattersForCurrentInning(previousState, strikerId, nonStrikerId) {
  const nextState = cloneMatchState(previousState);
  const innings = nextState.innings[nextState.currentInningNumber];
  const striker = findPlayerById(innings.battingPlayers, strikerId);
  const nonStriker = findPlayerById(innings.battingPlayers, nonStrikerId);

  if (striker && nonStriker && striker.id !== nonStriker.id) {
    innings.striker = clonePlayer(striker, 'BATSMAN');
    innings.nonStriker = clonePlayer(nonStriker, 'BATSMAN');
  }

  return nextState;
}

function setIncomingBatterForCurrentInning(previousState, batterId) {
  const nextState = cloneMatchState(previousState);
  const innings = nextState.innings[nextState.currentInningNumber];
  const batter = findPlayerById(innings.battingPlayers, batterId);

  if (
    batter &&
    Number(batter.id) !== Number(innings.nonStriker.id) &&
    !innings.dismissedPlayerIds.some(function hasPlayer(playerId) {
      return Number(playerId) === Number(batter.id);
    })
  ) {
    innings.striker = clonePlayer(batter, 'BATSMAN');
    innings.needsNewBatter = false;
  }

  refreshMatchPhase(nextState);
  return nextState;
}

function startSecondInnings(previousState, config) {
  const nextState = cloneMatchState(previousState);
  const innings = nextState.innings[2];
  const striker = findPlayerById(innings.battingPlayers, config.strikerId);
  const nonStriker = findPlayerById(innings.battingPlayers, config.nonStrikerId);
  const bowler = findPlayerById(innings.bowlingPlayers, config.bowlerId);

  if (striker && nonStriker && bowler && striker.id !== nonStriker.id) {
    innings.striker = clonePlayer(striker, 'BATSMAN');
    innings.nonStriker = clonePlayer(nonStriker, 'BATSMAN');
    innings.bowler = clonePlayer(bowler, 'BOWLER');
    innings.needsNewBatter = false;
    innings.hasStarted = true;
    nextState.currentInningNumber = 2;
    nextState.phase = 'LIVE';
    nextState.needsBowlerChange = false;
  }

  refreshMatchPhase(nextState);
  return nextState;
}

function refreshMatchPhase(state) {
  const firstInnings = state.innings[1];
  const secondInnings = state.innings[2];
  const firstInningsComplete = isInningsComplete(firstInnings, state.totalOvers, null);

  if (!firstInningsComplete) {
    state.currentInningNumber = 1;
    state.phase = firstInnings.needsNewBatter ? 'WICKET_BREAK' : 'LIVE';
    state.target = null;
    state.winnerText = '';
    state.needsBowlerChange = shouldForceBowlerChange(firstInnings, state.totalOvers, null);
    return;
  }

  state.target = firstInnings.totalRuns + 1;

  const secondInningsComplete = isInningsComplete(secondInnings, state.totalOvers, state.target);
  if (!secondInningsComplete) {
    state.currentInningNumber = 2;
    if (!secondInnings.hasStarted) {
      state.phase = 'INNINGS_BREAK';
    } else {
      state.phase = secondInnings.needsNewBatter ? 'WICKET_BREAK' : 'LIVE';
    }
    state.winnerText = '';
    state.needsBowlerChange = shouldForceBowlerChange(secondInnings, state.totalOvers, state.target);
    return;
  }

  state.currentInningNumber = 2;
  state.phase = 'COMPLETED';
  state.needsBowlerChange = false;
  state.winnerText = buildWinnerText(firstInnings, secondInnings, state.target);
}

function isInningsComplete(innings, totalOvers, target) {
  const allOut = innings.wickets >= Math.max(innings.battingPlayers.length - 1, 0);
  const oversExhausted = innings.legalBallsBowled >= totalOvers * 6;
  const chaseCompleted = target && innings.totalRuns >= target;
  return Boolean(allOut || oversExhausted || chaseCompleted);
}

function shouldForceBowlerChange(innings, totalOvers, target) {
  const inningComplete = isInningsComplete(innings, totalOvers, target);
  const overBoundaryReached = innings.legalBallsBowled > 0 && innings.ballsInOver === 0;
  return Boolean(!inningComplete && !innings.needsNewBatter && overBoundaryReached);
}

function buildWinnerText(firstInnings, secondInnings, target) {
  if (secondInnings.totalRuns >= target) {
    const wicketsRemaining = Math.max(secondInnings.battingPlayers.length - 1 - secondInnings.wickets, 0);
    return secondInnings.battingTeamName + ' won by ' + wicketsRemaining + ' wickets.';
  }

  if (secondInnings.totalRuns === firstInnings.totalRuns) {
    return 'Match tied.';
  }

  return firstInnings.battingTeamName + ' won by ' + (firstInnings.totalRuns - secondInnings.totalRuns) + ' runs.';
}

function syncSelectionsFromEvent(innings, event) {
  const eventBowler = findPlayerById(innings.bowlingPlayers, event.bowlerId);
  const eventBatsman = findPlayerById(innings.battingPlayers, event.batsmanId);

  if (eventBowler) {
    innings.bowler = clonePlayer(eventBowler, 'BOWLER');
  }

  if (!eventBatsman) {
    return;
  }

  if (Number(innings.striker.id) === Number(eventBatsman.id)) {
    return;
  }

  if (Number(innings.nonStriker.id) === Number(eventBatsman.id)) {
    swapBatters(innings);
    return;
  }

  innings.striker = clonePlayer(eventBatsman, 'BATSMAN');
  innings.needsNewBatter = false;
}

function createIncomingBatterPlaceholder() {
  return {
    id: 0,
    name: 'Select New Batter',
    role: 'BATSMAN'
  };
}

function swapBatters(innings) {
  const oldStriker = innings.striker;
  innings.striker = innings.nonStriker;
  innings.nonStriker = oldStriker;
}

function cloneMatchState(state) {
  return {
    totalOvers: state.totalOvers,
    currentInningNumber: state.currentInningNumber,
    target: state.target,
    phase: state.phase,
    winnerText: state.winnerText,
    needsBowlerChange: state.needsBowlerChange,
    innings: {
      1: cloneInningsState(state.innings[1]),
      2: cloneInningsState(state.innings[2])
    }
  };
}

function cloneInningsState(innings) {
  return {
    inningNumber: innings.inningNumber,
    battingTeamId: innings.battingTeamId,
    battingTeamName: innings.battingTeamName,
    bowlingTeamId: innings.bowlingTeamId,
    bowlingTeamName: innings.bowlingTeamName,
    battingPlayers: innings.battingPlayers.slice(0),
    bowlingPlayers: innings.bowlingPlayers.slice(0),
    totalRuns: innings.totalRuns,
    wickets: innings.wickets,
    completedOvers: innings.completedOvers,
    ballsInOver: innings.ballsInOver,
    legalBallsBowled: innings.legalBallsBowled,
    hasStarted: innings.hasStarted,
    striker: clonePlayer(innings.striker, 'BATSMAN'),
    nonStriker: clonePlayer(innings.nonStriker, 'BATSMAN'),
    bowler: clonePlayer(innings.bowler, 'BOWLER'),
    recentBalls: innings.recentBalls.slice(0),
    dismissedPlayerIds: innings.dismissedPlayerIds.slice(0),
    batterStats: cloneStatsMap(innings.batterStats),
    bowlerStats: cloneStatsMap(innings.bowlerStats),
    needsNewBatter: innings.needsNewBatter
  };
}

function cloneStatsMap(stats) {
  return Object.keys(stats).reduce(function reduceStats(result, key) {
    result[key] = Object.assign({}, stats[key]);
    return result;
  }, {});
}

module.exports = {
  applyBallEvent,
  buildMatchState,
  createInitialMatchState,
  findPlayerById,
  isLegalBall,
  setBattersForCurrentInning,
  setBowlerForCurrentInning,
  setIncomingBatterForCurrentInning,
  startSecondInnings
};

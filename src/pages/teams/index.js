import { useState } from 'react';
import Layout from '@/components/Layout';
import { requirePageUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

const playerRoles = [
  { label: 'Batsman', value: 'BATSMAN' },
  { label: 'Bowler', value: 'BOWLER' },
  { label: 'All-rounder', value: 'ALL_ROUNDER' }
];

export default function TeamsPage({ teams, user }) {
  const [teamForm, setTeamForm] = useState({ name: '', logoUrl: '', logoName: '' });
  const [playerForms, setPlayerForms] = useState({});
  const [editingTeamId, setEditingTeamId] = useState(null);
  const [teamEditForms, setTeamEditForms] = useState(buildTeamEditForms(teams));
  const [playerEditForms, setPlayerEditForms] = useState(buildPlayerEditForms(teams));
  const [editingPlayerIds, setEditingPlayerIds] = useState({});
  const [pageMessage, setPageMessage] = useState('');

  async function createTeam(event) {
    event.preventDefault();

    const response = await fetch('/api/teams', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        name: teamForm.name,
        logoUrl: teamForm.logoUrl
      })
    });
    const data = await response.json();

    if (!response.ok) {
      setPageMessage(data.message || 'Could not create the team.');
      return;
    }

    window.location.reload();
  }

  async function saveTeamEdit(event, teamId) {
    event.preventDefault();

    const response = await fetch('/api/teams/' + teamId, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        name: teamEditForms[teamId].name,
        logoUrl: teamEditForms[teamId].logoUrl
      })
    });
    const data = await response.json();

    if (!response.ok) {
      setPageMessage(data.message || 'Could not update the team.');
      return;
    }

    setEditingTeamId(null);
    window.location.reload();
  }

  async function addPlayer(event, teamId) {
    event.preventDefault();

    const response = await fetch('/api/players', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        teamId: teamId,
        name: playerForms[teamId].name,
        role: playerForms[teamId].role
      })
    });
    const data = await response.json();

    if (!response.ok) {
      setPageMessage(data.message || 'Could not add the player.');
      return;
    }

    window.location.reload();
  }

  async function savePlayerEdit(event, playerId) {
    event.preventDefault();

    const response = await fetch('/api/players/' + playerId, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(playerEditForms[playerId])
    });
    const data = await response.json();

    if (!response.ok) {
      setPageMessage(data.message || 'Could not update the player.');
      return;
    }

    setEditingPlayerIds({
      ...editingPlayerIds,
      [playerId]: false
    });
    window.location.reload();
  }

  async function handleCreateLogoChange(event) {
    const file = event.target.files && event.target.files[0];

    if (!file) {
      return;
    }

    const fileDataUrl = await readFileAsDataUrl(file);
    setTeamForm({
      name: teamForm.name,
      logoUrl: fileDataUrl,
      logoName: file.name
    });
  }

  async function handleEditLogoChange(event, teamId) {
    const file = event.target.files && event.target.files[0];

    if (!file) {
      return;
    }

    const fileDataUrl = await readFileAsDataUrl(file);
    setTeamEditForms({
      ...teamEditForms,
      [teamId]: {
        name: teamEditForms[teamId].name,
        logoUrl: fileDataUrl,
        logoName: file.name
      }
    });
  }

  return (
    <Layout title="Manage Teams" user={user}>
      <section className="rounded-3xl bg-white p-6 shadow-card">
        <p className="text-sm uppercase tracking-[0.3em] text-scoreboard-700">Create Team</p>
        <form className="mt-5 grid gap-4" onSubmit={createTeam}>
          <input
            className="rounded-2xl border border-pitch-100 px-4 py-3"
            placeholder="Team name"
            value={teamForm.name}
            onChange={function onChange(event) {
              setTeamForm({
                name: event.target.value,
                logoUrl: teamForm.logoUrl,
                logoName: teamForm.logoName
              });
            }}
            required
          />
          <label className="block rounded-2xl border border-dashed border-pitch-200 p-4">
            <span className="mb-2 block text-sm font-medium text-scoreboard-900">Team Logo</span>
            <input className="block w-full text-sm" type="file" accept="image/*" onChange={handleCreateLogoChange} />
            <span className="mt-2 block text-xs text-slate-500">
              {teamForm.logoName ? teamForm.logoName : 'Choose a logo image from your gallery.'}
            </span>
          </label>
          {teamForm.logoUrl ? (
            <img alt="Team logo preview" className="h-20 w-20 rounded-2xl object-cover" src={teamForm.logoUrl} />
          ) : null}
          <button className="rounded-2xl bg-scoreboard-900 px-5 py-3 font-semibold text-white" type="submit">
            Save Team
          </button>
        </form>
        {pageMessage ? <p className="mt-4 text-sm text-red-600">{pageMessage}</p> : null}
      </section>

      <section className="mt-8 grid gap-6 lg:grid-cols-2">
        {teams.map(function mapTeam(team) {
          const playerForm = playerForms[team.id] || { name: '', role: 'BATSMAN' };
          const isEditingTeam = editingTeamId === team.id;
          const teamEditForm = teamEditForms[team.id];

          return (
            <article key={team.id} className="rounded-3xl bg-white p-6 shadow-card">
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-center gap-4">
                  <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-pitch-100">
                    {team.logoUrl ? (
                      <img alt={team.name} className="h-12 w-12 rounded-xl object-cover" src={team.logoUrl} />
                    ) : (
                      <span className="text-xl font-semibold text-scoreboard-900">{team.name.slice(0, 2).toUpperCase()}</span>
                    )}
                  </div>
                  <div>
                    <h2 className="text-2xl font-semibold text-scoreboard-900">{team.name}</h2>
                    <p className="text-sm text-slate-500">{team.players.length} players</p>
                  </div>
                </div>
                <button
                  className="rounded-2xl border border-scoreboard-900 px-4 py-2 text-sm font-semibold text-scoreboard-900"
                  type="button"
                  onClick={function onClick() {
                    setEditingTeamId(isEditingTeam ? null : team.id);
                    setPageMessage('');
                  }}
                >
                  {isEditingTeam ? 'Cancel Edit' : 'Edit Team'}
                </button>
              </div>

              {isEditingTeam ? (
                <form
                  className="mt-5 grid gap-3"
                  onSubmit={function onSubmit(event) {
                    saveTeamEdit(event, team.id);
                  }}
                >
                  <input
                    className="rounded-2xl border border-pitch-100 px-4 py-3"
                    value={teamEditForm.name}
                    onChange={function onChange(event) {
                      setTeamEditForms({
                        ...teamEditForms,
                        [team.id]: {
                          name: event.target.value,
                          logoUrl: teamEditForm.logoUrl,
                          logoName: teamEditForm.logoName
                        }
                      });
                    }}
                    required
                  />
                  <label className="block rounded-2xl border border-dashed border-pitch-200 p-4">
                    <span className="mb-2 block text-sm font-medium text-scoreboard-900">Change Logo</span>
                    <input
                      className="block w-full text-sm"
                      type="file"
                      accept="image/*"
                      onChange={function onChange(event) {
                        handleEditLogoChange(event, team.id);
                      }}
                    />
                    <span className="mt-2 block text-xs text-slate-500">
                      {teamEditForm.logoName ? teamEditForm.logoName : 'Choose a new image or keep the current logo.'}
                    </span>
                  </label>
                  {teamEditForm.logoUrl ? (
                    <img alt="Team logo preview" className="h-20 w-20 rounded-2xl object-cover" src={teamEditForm.logoUrl} />
                  ) : null}
                  <button className="rounded-2xl bg-scoreboard-900 px-5 py-3 font-semibold text-white" type="submit">
                    Update Team
                  </button>
                </form>
              ) : null}

              <div className="mt-6">
                <p className="text-sm uppercase tracking-[0.3em] text-scoreboard-700">Squad</p>
                <div className="mt-4 space-y-3">
                  {team.players.length ? (
                    team.players.map(function mapPlayer(player) {
                      const isEditingPlayer = Boolean(editingPlayerIds[player.id]);
                      const playerEditForm = playerEditForms[player.id];

                      if (isEditingPlayer) {
                        return (
                          <form
                            key={player.id}
                            className="grid gap-3 rounded-2xl bg-pitch-50 p-4"
                            onSubmit={function onSubmit(event) {
                              savePlayerEdit(event, player.id);
                            }}
                          >
                            <input
                              className="rounded-2xl border border-pitch-100 px-4 py-3"
                              value={playerEditForm.name}
                              onChange={function onChange(event) {
                                setPlayerEditForms({
                                  ...playerEditForms,
                                  [player.id]: {
                                    ...playerEditForm,
                                    name: event.target.value
                                  }
                                });
                              }}
                              required
                            />
                            <div className="grid gap-3 sm:grid-cols-2">
                              <select
                                className="rounded-2xl border border-pitch-100 px-4 py-3"
                                value={playerEditForm.role}
                                onChange={function onChange(event) {
                                  setPlayerEditForms({
                                    ...playerEditForms,
                                    [player.id]: {
                                      ...playerEditForm,
                                      role: event.target.value
                                    }
                                  });
                                }}
                              >
                                {playerRoles.map(function mapRole(role) {
                                  return (
                                    <option key={role.value} value={role.value}>
                                      {role.label}
                                    </option>
                                  );
                                })}
                              </select>
                              <select
                                className="rounded-2xl border border-pitch-100 px-4 py-3"
                                value={playerEditForm.teamId}
                                onChange={function onChange(event) {
                                  setPlayerEditForms({
                                    ...playerEditForms,
                                    [player.id]: {
                                      ...playerEditForm,
                                      teamId: event.target.value
                                    }
                                  });
                                }}
                              >
                                {teams.map(function mapMoveTeam(optionTeam) {
                                  return (
                                    <option key={optionTeam.id} value={optionTeam.id}>
                                      {optionTeam.name}
                                    </option>
                                  );
                                })}
                              </select>
                            </div>
                            <div className="flex gap-3">
                              <button className="rounded-2xl bg-scoreboard-900 px-5 py-3 font-semibold text-white" type="submit">
                                Save Player
                              </button>
                              <button
                                className="rounded-2xl border border-scoreboard-900 px-5 py-3 font-semibold text-scoreboard-900"
                                type="button"
                                onClick={function onClick() {
                                  setEditingPlayerIds({
                                    ...editingPlayerIds,
                                    [player.id]: false
                                  });
                                }}
                              >
                                Cancel
                              </button>
                            </div>
                          </form>
                        );
                      }

                      return (
                        <div key={player.id} className="rounded-2xl bg-pitch-50 px-4 py-3">
                          <div className="flex items-center justify-between gap-3">
                            <div>
                              <p className="font-medium text-scoreboard-900">{player.name}</p>
                              <p className="text-sm text-scoreboard-700">{player.role.replace('_', '-')}</p>
                            </div>
                            <button
                              className="rounded-2xl border border-scoreboard-900 px-4 py-2 text-sm font-semibold text-scoreboard-900"
                              type="button"
                              onClick={function onClick() {
                                setEditingPlayerIds({
                                  ...editingPlayerIds,
                                  [player.id]: true
                                });
                                setPageMessage('');
                              }}
                            >
                              Edit Player
                            </button>
                          </div>
                        </div>
                      );
                    })
                  ) : (
                    <p className="text-sm text-slate-500">Add players to prepare this team for a quick match.</p>
                  )}
                </div>
              </div>

              <form
                className="mt-6 grid gap-3 sm:grid-cols-[1fr_180px_auto]"
                onSubmit={function onSubmit(event) {
                  addPlayer(event, team.id);
                }}
              >
                <input
                  className="rounded-2xl border border-pitch-100 px-4 py-3"
                  placeholder="Player name"
                  value={playerForm.name}
                  onChange={function onChange(event) {
                    setPlayerForms({
                      ...playerForms,
                      [team.id]: {
                        name: event.target.value,
                        role: playerForm.role
                      }
                    });
                  }}
                  required
                />
                <select
                  className="rounded-2xl border border-pitch-100 px-4 py-3"
                  value={playerForm.role}
                  onChange={function onChange(event) {
                    setPlayerForms({
                      ...playerForms,
                      [team.id]: {
                        name: playerForm.name,
                        role: event.target.value
                      }
                    });
                  }}
                >
                  {playerRoles.map(function mapRole(role) {
                    return (
                      <option key={role.value} value={role.value}>
                        {role.label}
                      </option>
                    );
                  })}
                </select>
                <button className="rounded-2xl bg-accent px-5 py-3 font-semibold text-scoreboard-900" type="submit">
                  Add Player
                </button>
              </form>
            </article>
          );
        })}
      </section>
    </Layout>
  );
}

function buildTeamEditForms(teams) {
  return teams.reduce(function reduceTeams(result, team) {
    result[team.id] = {
      name: team.name,
      logoUrl: team.logoUrl || '',
      logoName: ''
    };
    return result;
  }, {});
}

function buildPlayerEditForms(teams) {
  return teams.reduce(function reduceTeams(result, team) {
    team.players.forEach(function eachPlayer(player) {
      result[player.id] = {
        name: player.name,
        role: player.role,
        teamId: String(player.teamId)
      };
    });
    return result;
  }, {});
}

function readFileAsDataUrl(file) {
  return new Promise(function buildPromise(resolve, reject) {
    const reader = new FileReader();

    reader.onload = function onLoad() {
      resolve(reader.result);
    };

    reader.onerror = function onError() {
      reject(new Error('Could not read the selected image.'));
    };

    reader.readAsDataURL(file);
  });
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
      teams: JSON.parse(JSON.stringify(teams))
    }
  };
}

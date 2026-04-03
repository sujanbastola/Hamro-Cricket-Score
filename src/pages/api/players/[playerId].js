import { requireApiUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

export default async function handler(request, response) {
  const playerId = Number(request.query.playerId);

  if (!playerId) {
    response.status(400).json({ message: 'A valid player id is required.' });
    return;
  }

  try {
    const user = await requireApiUser(request, response);

    if (!user) {
      return;
    }

    if (request.method === 'PUT') {
      const existingPlayer = await prisma.player.findFirst({
        where: {
          id: playerId,
          team: {
            userId: user.id
          }
        }
      });

      if (!existingPlayer) {
        response.status(404).json({ message: 'Player not found.' });
        return;
      }

      const targetTeam = await prisma.team.findFirst({
        where: {
          id: Number(request.body.teamId),
          userId: user.id
        }
      });

      if (!targetTeam) {
        response.status(404).json({ message: 'Target team not found.' });
        return;
      }

      const player = await prisma.player.update({
        where: {
          id: playerId
        },
        data: {
          name: request.body.name,
          role: request.body.role,
          teamId: targetTeam.id
        }
      });

      response.status(200).json(player);
      return;
    }
  } catch (error) {
    response.status(500).json({ message: error.message || 'Could not update the player.' });
    return;
  }

  response.setHeader('Allow', ['PUT']);
  response.status(405).json({ message: 'Method not allowed.' });
}

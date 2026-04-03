import { requireApiUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

export default async function handler(request, response) {
  const teamId = Number(request.query.teamId);

  if (!teamId) {
    response.status(400).json({ message: 'A valid team id is required.' });
    return;
  }

  try {
    const user = await requireApiUser(request, response);

    if (!user) {
      return;
    }

    if (request.method === 'PUT') {
      const existingTeam = await prisma.team.findFirst({
        where: {
          id: teamId,
          userId: user.id
        }
      });

      if (!existingTeam) {
        response.status(404).json({ message: 'Team not found.' });
        return;
      }

      const team = await prisma.team.update({
        where: {
          id: teamId
        },
        data: {
          name: request.body.name,
          logoUrl: request.body.logoUrl || null
        }
      });

      response.status(200).json(team);
      return;
    }
  } catch (error) {
    response.status(500).json({ message: error.message || 'Could not update the team.' });
    return;
  }

  response.setHeader('Allow', ['PUT']);
  response.status(405).json({ message: 'Method not allowed.' });
}

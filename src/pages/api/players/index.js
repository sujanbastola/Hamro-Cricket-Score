import { requireApiUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

export default async function handler(request, response) {
  if (request.method !== 'POST') {
    response.setHeader('Allow', ['POST']);
    response.status(405).json({ message: 'Method not allowed.' });
    return;
  }

  const user = await requireApiUser(request, response);

  if (!user) {
    return;
  }

  const team = await prisma.team.findFirst({
    where: {
      id: Number(request.body.teamId),
      userId: user.id
    }
  });

  if (!team) {
    response.status(404).json({ message: 'Team not found.' });
    return;
  }

  const player = await prisma.player.create({
    data: {
      name: request.body.name,
      role: request.body.role,
      teamId: team.id
    }
  });

  response.status(201).json(player);
}

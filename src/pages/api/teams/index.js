import { requireApiUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

export default async function handler(request, response) {
  try {
    const user = await requireApiUser(request, response);

    if (!user) {
      return;
    }

    if (request.method === 'GET') {
      const teams = await prisma.team.findMany({
        where: {
          userId: user.id
        },
        include: {
          players: true
        },
        orderBy: {
          createdAt: 'desc'
        }
      });

      response.status(200).json(teams);
      return;
    }

    if (request.method === 'POST') {
      const team = await prisma.team.create({
        data: {
          userId: user.id,
          name: request.body.name,
          logoUrl: request.body.logoUrl || null
        }
      });

      response.status(201).json(team);
      return;
    }
  } catch (error) {
    response.status(500).json({ message: error.message || 'Could not complete the team request.' });
    return;
  }

  response.setHeader('Allow', ['GET', 'POST']);
  response.status(405).json({ message: 'Method not allowed.' });
}

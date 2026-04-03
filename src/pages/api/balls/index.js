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

  const match = await prisma.match.findFirst({
    where: {
      id: Number(request.body.matchId),
      userId: user.id
    }
  });

  if (!match) {
    response.status(404).json({ message: 'Match not found.' });
    return;
  }

  const ball = await prisma.ballByBall.create({
    data: {
      matchId: match.id,
      inningNumber: Number(request.body.inningNumber),
      overNumber: Number(request.body.overNumber),
      ballNumber: Number(request.body.ballNumber),
      bowlerId: Number(request.body.bowlerId),
      batsmanId: Number(request.body.batsmanId),
      runsScored: Number(request.body.runsScored),
      extraType: request.body.extraType,
      isWicket: Boolean(request.body.isWicket),
      wicketType: request.body.wicketType,
      wicketPlayerId: request.body.wicketPlayerId ? Number(request.body.wicketPlayerId) : null
    }
  });

  response.status(201).json(ball);
}

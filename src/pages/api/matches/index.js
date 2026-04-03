import { requireApiUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

export default async function handler(request, response) {
  try {
    const user = await requireApiUser(request, response);

    if (!user) {
      return;
    }

    if (request.method === 'GET') {
      const matches = await prisma.match.findMany({
        where: {
          userId: user.id
        },
        include: {
          teamA: true,
          teamB: true
        },
        orderBy: {
          createdAt: 'desc'
        }
      });

      response.status(200).json(matches);
      return;
    }

    if (request.method === 'POST') {
      if (request.body.teamAId === request.body.teamBId) {
        response.status(400).json({ message: 'Team A and Team B must be different.' });
        return;
      }

      if (request.body.openingStrikerId === request.body.openingNonStrikerId) {
        response.status(400).json({ message: 'Striker and non-striker must be different.' });
        return;
      }

      const requiredIds = [
        request.body.teamAId,
        request.body.teamBId,
        request.body.tossWinnerTeamId,
        request.body.battingFirstTeamId,
        request.body.bowlingFirstTeamId,
        request.body.openingStrikerId,
        request.body.openingNonStrikerId,
        request.body.openingBowlerId
      ];
      const hasMissingNumber = requiredIds.some(function checkValue(value) {
        return !Number(value);
      });

      if (hasMissingNumber || !request.body.totalOvers) {
        response.status(400).json({ message: 'Please complete the toss and opening player setup.' });
        return;
      }

      const teams = await prisma.team.findMany({
        where: {
          userId: user.id,
          id: {
            in: [Number(request.body.teamAId), Number(request.body.teamBId)]
          }
        },
        include: {
          players: true
        }
      });

      if (teams.length !== 2) {
        response.status(404).json({ message: 'Both teams must belong to your account.' });
        return;
      }

      const match = await prisma.match.create({
        data: {
          userId: user.id,
          teamAId: Number(request.body.teamAId),
          teamBId: Number(request.body.teamBId),
          totalOvers: Number(request.body.totalOvers),
          tossWinnerTeamId: Number(request.body.tossWinnerTeamId),
          tossDecision: request.body.tossDecision,
          battingFirstTeamId: Number(request.body.battingFirstTeamId),
          bowlingFirstTeamId: Number(request.body.bowlingFirstTeamId),
          openingStrikerId: Number(request.body.openingStrikerId),
          openingNonStrikerId: Number(request.body.openingNonStrikerId),
          openingBowlerId: Number(request.body.openingBowlerId),
          matchStatus: 'LIVE'
        }
      });

      response.status(201).json(match);
      return;
    }
  } catch (error) {
    response.status(500).json({ message: error.message || 'Could not create the match.' });
    return;
  }

  response.setHeader('Allow', ['GET', 'POST']);
  response.status(405).json({ message: 'Method not allowed.' });
}

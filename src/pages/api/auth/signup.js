import { hashPassword, createSession } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

export default async function handler(request, response) {
  if (request.method !== 'POST') {
    response.setHeader('Allow', ['POST']);
    response.status(405).json({ message: 'Method not allowed.' });
    return;
  }

  if (!request.body.email || !request.body.password || !request.body.name) {
    response.status(400).json({ message: 'Name, email, and password are required.' });
    return;
  }

  try {
    const existingUser = await prisma.user.findUnique({
      where: {
        email: request.body.email.toLowerCase()
      }
    });

    if (existingUser) {
      response.status(400).json({ message: 'An account with this email already exists.' });
      return;
    }

    const user = await prisma.user.create({
      data: {
        email: request.body.email.toLowerCase(),
        name: request.body.name,
        passwordHash: await hashPassword(request.body.password)
      }
    });

    await createSession(response, user.id);
    response.status(201).json({
      id: user.id,
      name: user.name,
      email: user.email
    });
  } catch (error) {
    response.status(500).json({ message: error.message || 'Could not create the account.' });
  }
}

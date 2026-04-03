import { createSession, verifyPassword } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

export default async function handler(request, response) {
  if (request.method !== 'POST') {
    response.setHeader('Allow', ['POST']);
    response.status(405).json({ message: 'Method not allowed.' });
    return;
  }

  if (!request.body.email || !request.body.password) {
    response.status(400).json({ message: 'Email and password are required.' });
    return;
  }

  try {
    const user = await prisma.user.findUnique({
      where: {
        email: request.body.email.toLowerCase()
      }
    });

    if (!user) {
      response.status(400).json({ message: 'Invalid email or password.' });
      return;
    }

    const isValid = await verifyPassword(request.body.password, user.passwordHash);

    if (!isValid) {
      response.status(400).json({ message: 'Invalid email or password.' });
      return;
    }

    await createSession(response, user.id);
    response.status(200).json({
      id: user.id,
      name: user.name,
      email: user.email
    });
  } catch (error) {
    response.status(500).json({ message: error.message || 'Could not log in.' });
  }
}

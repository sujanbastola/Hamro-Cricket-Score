import { getSessionUser } from '@/lib/auth';

export default async function handler(request, response) {
  if (request.method !== 'GET') {
    response.setHeader('Allow', ['GET']);
    response.status(405).json({ message: 'Method not allowed.' });
    return;
  }

  const user = await getSessionUser(request);
  response.status(200).json({
    user: user
      ? {
          id: user.id,
          name: user.name,
          email: user.email
        }
      : null
  });
}

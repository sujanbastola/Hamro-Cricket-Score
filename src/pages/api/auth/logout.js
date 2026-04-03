import { clearSession } from '@/lib/auth';

export default async function handler(request, response) {
  if (request.method !== 'POST') {
    response.setHeader('Allow', ['POST']);
    response.status(405).json({ message: 'Method not allowed.' });
    return;
  }

  await clearSession(request, response);
  response.status(200).json({ ok: true });
}

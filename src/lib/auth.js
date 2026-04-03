import crypto from 'crypto';
import { prisma } from '@/lib/prisma';

const SESSION_COOKIE_NAME = 'cricket_sid';
const SESSION_DURATION_MS = 1000 * 60 * 60 * 24 * 7;

export async function hashPassword(password) {
  return new Promise(function buildPromise(resolve, reject) {
    const salt = crypto.randomBytes(16).toString('hex');

    crypto.scrypt(password, salt, 64, function onHash(error, derivedKey) {
      if (error) {
        reject(error);
        return;
      }

      resolve(salt + ':' + derivedKey.toString('hex'));
    });
  });
}

export async function verifyPassword(password, storedHash) {
  const parts = storedHash.split(':');
  const salt = parts[0];
  const originalHash = parts[1];

  return new Promise(function buildPromise(resolve, reject) {
    crypto.scrypt(password, salt, 64, function onHash(error, derivedKey) {
      if (error) {
        reject(error);
        return;
      }

      resolve(crypto.timingSafeEqual(Buffer.from(originalHash, 'hex'), Buffer.from(derivedKey.toString('hex'), 'hex')));
    });
  });
}

export async function createSession(response, userId) {
  const token = crypto.randomBytes(32).toString('hex');
  const expiresAt = new Date(Date.now() + SESSION_DURATION_MS);

  await prisma.session.create({
    data: {
      token: token,
      userId: userId,
      expiresAt: expiresAt
    }
  });

  setSessionCookie(response, token, expiresAt);
}

export async function clearSession(request, response) {
  const token = getSessionTokenFromRequest(request);

  if (token) {
    await prisma.session.deleteMany({
      where: {
        token: token
      }
    });
  }

  response.setHeader('Set-Cookie', buildExpiredCookie());
}

export async function getSessionUser(request) {
  const token = getSessionTokenFromRequest(request);

  if (!token) {
    return null;
  }

  const session = await prisma.session.findUnique({
    where: {
      token: token
    },
    include: {
      user: true
    }
  });

  if (!session) {
    return null;
  }

  if (session.expiresAt.getTime() < Date.now()) {
    await prisma.session.delete({
      where: {
        token: token
      }
    });
    return null;
  }

  return session.user;
}

export async function requireApiUser(request, response) {
  const user = await getSessionUser(request);

  if (!user) {
    response.status(401).json({ message: 'Please log in first.' });
    return null;
  }

  return user;
}

export async function requirePageUser(context) {
  const user = await getSessionUser(context.req);

  if (!user) {
    return {
      redirect: {
        destination: '/login',
        permanent: false
      }
    };
  }

  return {
    user: user
  };
}

export async function redirectIfAuthenticated(context) {
  const user = await getSessionUser(context.req);

  if (user) {
    return {
      redirect: {
        destination: '/',
        permanent: false
      }
    };
  }

  return null;
}

function getSessionTokenFromRequest(request) {
  const cookieHeader = request.headers.cookie || '';
  const cookies = cookieHeader.split(';').map(function trimCookie(cookie) {
    return cookie.trim();
  });
  const sessionCookie = cookies.find(function findCookie(cookie) {
    return cookie.indexOf(SESSION_COOKIE_NAME + '=') === 0;
  });

  if (!sessionCookie) {
    return '';
  }

  return sessionCookie.slice((SESSION_COOKIE_NAME + '=').length);
}

function setSessionCookie(response, token, expiresAt) {
  response.setHeader(
    'Set-Cookie',
    SESSION_COOKIE_NAME +
      '=' +
      token +
      '; Path=/; HttpOnly; SameSite=Lax; Expires=' +
      expiresAt.toUTCString()
  );
}

function buildExpiredCookie() {
  return SESSION_COOKIE_NAME + '=; Path=/; HttpOnly; SameSite=Lax; Expires=Thu, 01 Jan 1970 00:00:00 GMT';
}

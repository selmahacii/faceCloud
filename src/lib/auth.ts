/**
 * Authentication utilities for FaceCloud.
 * JWT + bcrypt password hashing.
 * 
 * JWT strategy:
 * - Access token: 30 min, returned in JSON response body
 * - Short access token: If stolen, expires quickly
 * 
 * bcrypt cost factor 12:
 * - ~200ms per hash — slow enough to defeat brute force
 */

import bcrypt from 'bcryptjs'
import { SignJWT, jwtVerify } from 'jose'

const JWT_SECRET = new TextEncoder().encode(
  process.env.JWT_SECRET || 'facecloud-secret-key-change-in-production'
)

const JWT_ALG = 'HS256'
const ACCESS_TOKEN_EXPIRY = '30m'

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 12)
}

export async function verifyPassword(plain: string, hashed: string): Promise<boolean> {
  return bcrypt.compare(plain, hashed)
}

export async function createAccessToken(userId: string): Promise<string> {
  return new SignJWT({ sub: userId, type: 'access' })
    .setProtectedHeader({ alg: JWT_ALG })
    .setIssuedAt()
    .setExpirationTime(ACCESS_TOKEN_EXPIRY)
    .sign(JWT_SECRET)
}

export async function verifyAccessToken(token: string): Promise<{ userId: string } | null> {
  try {
    const { payload } = await jwtVerify(token, JWT_SECRET, {
      algorithms: [JWT_ALG],
    })
    if (payload.sub && payload.type === 'access') {
      return { userId: payload.sub }
    }
    return null
  } catch {
    return null
  }
}

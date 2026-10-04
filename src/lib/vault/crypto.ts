import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto'
import { isInviteToken } from './tokens'

const VERSION = 'v1'
const IV_LENGTH = 12
const TAG_LENGTH = 16

export function getMasterKey(): Buffer {
    const raw = process.env.VAULT_ENCRYPTION_KEY
    if (!raw) {
        throw new Error('VAULT_ENCRYPTION_KEY is not set')
    }

    const key = Buffer.from(raw, 'base64')
    if (key.length !== 32) {
        throw new Error('VAULT_ENCRYPTION_KEY must be 32 bytes, base64-encoded')
    }
    return key
}

export function encryptBytes(plaintext: Buffer, key: Buffer): Buffer {
    if (key.length !== 32) {
        throw new Error('Encryption key must be 32 bytes')
    }

    const iv = randomBytes(IV_LENGTH)
    const cipher = createCipheriv('aes-256-gcm', key, iv)
    const ciphertext = Buffer.concat([cipher.update(plaintext), cipher.final()])
    const tag = cipher.getAuthTag()
    return Buffer.concat([iv, tag, ciphertext])
}

export function decryptBytes(packed: Buffer, key: Buffer): Buffer {
    if (key.length !== 32) {
        throw new Error('Encryption key must be 32 bytes')
    }
    if (packed.length < IV_LENGTH + TAG_LENGTH + 1) {
        throw new Error('Encrypted payload is invalid')
    }

    const iv = packed.subarray(0, IV_LENGTH)
    const tag = packed.subarray(IV_LENGTH, IV_LENGTH + TAG_LENGTH)
    const ciphertext = packed.subarray(IV_LENGTH + TAG_LENGTH)
    const decipher = createDecipheriv('aes-256-gcm', key, iv)
    decipher.setAuthTag(tag)
    return Buffer.concat([decipher.update(ciphertext), decipher.final()])
}

/** Wrap a per-file key with the server master key. The result is not a usable file key. */
export function wrapKey(dataKey: Buffer, masterKey: Buffer): string {
    return `${VERSION}.${encryptBytes(dataKey, masterKey).toString('base64')}`
}

export function unwrapKey(wrapped: string, masterKey: Buffer): Buffer {
    if (!wrapped.startsWith(`${VERSION}.`)) {
        throw new Error('Unsupported encryption key format')
    }
    const dataKey = decryptBytes(Buffer.from(wrapped.slice(VERSION.length + 1), 'base64'), masterKey)
    if (dataKey.length !== 32) {
        throw new Error('Unwrapped key is invalid')
    }
    return dataKey
}

export function encryptFile(plaintext: Buffer, masterKey: Buffer): { body: Buffer; wrappedKey: string } {
    const dataKey = randomBytes(32)
    return {
        body: encryptBytes(plaintext, dataKey),
        wrappedKey: wrapKey(dataKey, masterKey),
    }
}

export function decryptFile(body: Buffer, wrappedKey: string, masterKey: Buffer): Buffer {
    return decryptBytes(body, unwrapKey(wrappedKey, masterKey))
}

export function encryptSecret(plaintext: string, masterKey: Buffer): string {
    return `${VERSION}.${encryptBytes(Buffer.from(plaintext, 'utf8'), masterKey).toString('base64')}`
}

export function decryptSecret(payload: string, masterKey: Buffer): string {
    if (!payload.startsWith(`${VERSION}.`)) {
        throw new Error('Secret is not server-encrypted')
    }
    return decryptBytes(Buffer.from(payload.slice(VERSION.length + 1), 'base64'), masterKey).toString('utf8')
}

export function isServerEncrypted(payload: string): boolean {
    return payload.startsWith(`${VERSION}.`)
}

export function createInviteToken(): string {
    const token = randomBytes(32).toString('base64url')
    if (!isInviteToken(token)) {
        throw new Error('Failed to create invitation token')
    }
    return token
}

export function hashInviteToken(token: string): string {
    if (!isInviteToken(token)) {
        throw new Error('Invalid invitation token')
    }
    return createHash('sha256').update(token, 'utf8').digest('hex')
}

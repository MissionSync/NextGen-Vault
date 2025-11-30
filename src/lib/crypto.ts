export async function generateKey(): Promise<CryptoKey> {
    return window.crypto.subtle.generateKey(
        {
            name: "AES-GCM",
            length: 256,
        },
        true,
        ["encrypt", "decrypt"]
    );
}

export async function encryptData(key: CryptoKey, data: BufferSource): Promise<{ iv: Uint8Array; ciphertext: ArrayBuffer }> {
    const iv = window.crypto.getRandomValues(new Uint8Array(12));
    const ciphertext = await window.crypto.subtle.encrypt(
        {
            name: "AES-GCM",
            iv: iv,
        },
        key,
        data
    );
    return { iv, ciphertext };
}

export async function decryptData(key: CryptoKey, iv: Uint8Array, ciphertext: BufferSource): Promise<ArrayBuffer> {
    return window.crypto.subtle.decrypt(
        {
            name: "AES-GCM",
            iv: iv as BufferSource,
        },
        key,
        ciphertext
    );
}

export async function exportKey(key: CryptoKey): Promise<string> {
    const exported = await window.crypto.subtle.exportKey("jwk", key);
    return JSON.stringify(exported);
}

export async function importKey(jwk: string): Promise<CryptoKey> {
    return window.crypto.subtle.importKey(
        "jwk",
        JSON.parse(jwk),
        {
            name: "AES-GCM",
            length: 256,
        },
        true,
        ["encrypt", "decrypt"]
    );
}

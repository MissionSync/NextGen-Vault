import { webcrypto } from 'node:crypto'
import { generateKey, encryptData, decryptData, exportKey, importKey } from './crypto'

// Polyfill window.crypto for Node.js environment
if (typeof window === 'undefined') {
    (global as any).window = {
        crypto: webcrypto
    }
}

async function runTests() {
    console.log('Running Crypto Tests...')

    try {
        // Test 1: Generate Key
        console.log('Test 1: Generate Key')
        const key = await generateKey()
        if (!key) throw new Error('Key generation failed')
        console.log('✅ Passed')

        // Test 2: Encrypt/Decrypt
        console.log('Test 2: Encrypt/Decrypt')
        const data = new TextEncoder().encode('Hello World')
        const { iv, ciphertext } = await encryptData(key, data)
        const decrypted = await decryptData(key, iv, ciphertext)
        const decryptedText = new TextDecoder().decode(decrypted)

        if (decryptedText !== 'Hello World') throw new Error('Decryption mismatch')
        console.log('✅ Passed')

        // Test 3: Export/Import Key
        console.log('Test 3: Export/Import Key')
        const exported = await exportKey(key)
        const importedKey = await importKey(exported)

        // Verify imported key works
        const { iv: iv2, ciphertext: cipher2 } = await encryptData(importedKey, data)
        const decrypted2 = await decryptData(importedKey, iv2, cipher2)
        const decryptedText2 = new TextDecoder().decode(decrypted2)

        if (decryptedText2 !== 'Hello World') throw new Error('Imported key failed')
        console.log('✅ Passed')

        console.log('All tests passed! 🎉')

    } catch (error) {
        console.error('❌ Test failed:', error)
        process.exit(1)
    }
}

runTests()

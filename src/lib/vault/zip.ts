/** Stored ZIP (method 0, no compression). Suitable for one in-request export, not a multi-gigabyte job. */

const CRC_TABLE = (() => {
    const table = new Uint32Array(256)
    for (let n = 0; n < 256; n += 1) {
        let crc = n
        for (let k = 0; k < 8; k += 1) {
            crc = (crc & 1) ? (0xedb88320 ^ (crc >>> 1)) : (crc >>> 1)
        }
        table[n] = crc >>> 0
    }
    return table
})()

export function crc32(data: Uint8Array): number {
    let crc = 0xffffffff
    for (let i = 0; i < data.length; i += 1) {
        crc = CRC_TABLE[(crc ^ data[i]) & 0xff] ^ (crc >>> 8)
    }
    return (crc ^ 0xffffffff) >>> 0
}

interface ZipEntry {
    name: string
    data: Uint8Array
}

function dosDateTime(date: Date): { time: number; date: number } {
    const time = (date.getUTCHours() << 11) | (date.getUTCMinutes() << 5) | (date.getUTCSeconds() >> 1)
    const day = ((date.getUTCFullYear() - 1980) << 9) | ((date.getUTCMonth() + 1) << 5) | date.getUTCDate()
    return { time, date: day }
}

export function buildStoredZip(entries: ZipEntry[], modified = new Date('2026-01-01T00:00:00Z')): Buffer {
    const stamp = dosDateTime(modified)
    const locals: Buffer[] = []
    const centrals: Buffer[] = []
    let offset = 0

    for (const entry of entries) {
        const name = Buffer.from(entry.name, 'utf8')
        if (name.length > 0xffff) throw new Error('ZIP entry name is too long')
        const crc = crc32(entry.data)
        const size = entry.data.length
        const local = Buffer.alloc(30 + name.length)
        local.writeUInt32LE(0x04034b50, 0)
        local.writeUInt16LE(20, 4)
        local.writeUInt16LE(0x0800, 6)
        local.writeUInt16LE(0, 8)
        local.writeUInt16LE(stamp.time, 10)
        local.writeUInt16LE(stamp.date, 12)
        local.writeUInt32LE(crc, 14)
        local.writeUInt32LE(size, 18)
        local.writeUInt32LE(size, 22)
        local.writeUInt16LE(name.length, 26)
        local.writeUInt16LE(0, 28)
        name.copy(local, 30)

        const central = Buffer.alloc(46 + name.length)
        central.writeUInt32LE(0x02014b50, 0)
        central.writeUInt16LE(20, 4)
        central.writeUInt16LE(20, 6)
        central.writeUInt16LE(0x0800, 8)
        central.writeUInt16LE(0, 10)
        central.writeUInt16LE(stamp.time, 12)
        central.writeUInt16LE(stamp.date, 14)
        central.writeUInt32LE(crc, 16)
        central.writeUInt32LE(size, 20)
        central.writeUInt32LE(size, 24)
        central.writeUInt16LE(name.length, 28)
        central.writeUInt16LE(0, 30)
        central.writeUInt16LE(0, 32)
        central.writeUInt16LE(0, 34)
        central.writeUInt16LE(0, 36)
        central.writeUInt32LE(0, 38)
        central.writeUInt32LE(offset, 42)
        name.copy(central, 46)

        locals.push(local, Buffer.from(entry.data))
        centrals.push(central)
        offset += local.length + size
    }

    const centralDir = Buffer.concat(centrals)
    const end = Buffer.alloc(22)
    end.writeUInt32LE(0x06054b50, 0)
    end.writeUInt16LE(0, 4)
    end.writeUInt16LE(0, 6)
    end.writeUInt16LE(entries.length, 8)
    end.writeUInt16LE(entries.length, 10)
    end.writeUInt32LE(centralDir.length, 12)
    end.writeUInt32LE(offset, 16)
    end.writeUInt16LE(0, 20)
    return Buffer.concat([...locals, centralDir, end])
}

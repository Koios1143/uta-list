// 查詢結果暫存在記憶體與 localStorage，減少 Apple（每分鐘約 20 次）與 MusicBrainz（每秒 1 次）的查詢。
// localStorage 在私密瀏覽或被清除時可能不可用，所有存取都包在 try/catch，失敗時只用記憶體。

export const HOUR = 3_600_000
export const DAY = 24 * HOUR
const MAX_AGE = 7 * DAY
const PREFIX = 'uta-cache:v1:'

interface Entry {
  t: number
  data: unknown
}

const memory = new Map<string, Entry>()

function readStored(key: string): Entry | null {
  try {
    const raw = localStorage.getItem(PREFIX + key)
    return raw ? (JSON.parse(raw) as Entry) : null
  } catch {
    return null
  }
}

function forEachStoredKey(fn: (key: string) => void) {
  try {
    const keys: string[] = []
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i)
      if (k?.startsWith(PREFIX)) keys.push(k)
    }
    keys.forEach(fn)
  } catch {
    // localStorage 不可用
  }
}

function store(key: string, entry: Entry) {
  memory.set(key, entry)
  const raw = JSON.stringify(entry)
  try {
    localStorage.setItem(PREFIX + key, raw)
  } catch {
    // 空間滿了：清掉全部暫存再試一次，仍失敗就只留在記憶體。
    forEachStoredKey((k) => localStorage.removeItem(k))
    try {
      localStorage.setItem(PREFIX + key, raw)
    } catch {
      // 放棄寫入
    }
  }
}

export async function cached<T>(key: string, ttl: number, load: () => Promise<T>): Promise<T> {
  const hit = memory.get(key) ?? readStored(key)
  if (hit && Date.now() - hit.t < ttl) {
    memory.set(key, hit)
    return hit.data as T
  }
  const data = await load()
  store(key, { t: Date.now(), data })
  return data
}

// 啟動時清掉超過保存期限的舊資料，避免 localStorage 越積越多。
forEachStoredKey((k) => {
  const entry = readStored(k.slice(PREFIX.length))
  if (!entry || Date.now() - entry.t > MAX_AGE) localStorage.removeItem(k)
})

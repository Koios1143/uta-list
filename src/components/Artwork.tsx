import { useState } from 'react'
import Icon from './Icon'

export default function Artwork({ url, size }: { url: string | null; size: number }) {
  // Cover Art Archive 不一定有封面，載入失敗時改顯示預設圖示。
  const [failed, setFailed] = useState<string | null>(null)
  return url && url !== failed ? (
    <img className="artwork" src={url} width={size} height={size} alt="" loading="lazy" onError={() => setFailed(url)} />
  ) : (
    <div className="artwork placeholder" style={{ width: size, height: size }}>
      <Icon name="music" size={Math.round(size * 0.4)} />
    </div>
  )
}

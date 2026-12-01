import Icon from './Icon'

export default function Artwork({ url, size }: { url: string | null; size: number }) {
  return url ? (
    <img className="artwork" src={url} width={size} height={size} alt="" loading="lazy" />
  ) : (
    <div className="artwork placeholder" style={{ width: size, height: size }}>
      <Icon name="music" size={Math.round(size * 0.4)} />
    </div>
  )
}

import { setLocale, useLocale } from '../lib/i18n'

// 顯示另一種語言的名稱，看不懂目前語言的人也找得到。
export default function LanguageToggle({ className }: { className: string }) {
  const next = useLocale() === 'zh' ? 'ja' : 'zh'
  return (
    <button type="button" className={className} lang={next === 'ja' ? 'ja' : 'zh-Hant'} onClick={() => setLocale(next)}>
      {next === 'ja' ? '日本語' : '中文'}
    </button>
  )
}

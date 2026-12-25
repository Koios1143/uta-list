// 介面文字。新增文字時加在 zh，ja 少了任何一條都無法通過編譯。
// 採點項目、機種等官方名稱本來就是日文，也是資料庫裡存的值，不放在這裡。
import { useSyncExternalStore } from 'react'

const zh = {
  // 共用
  loading: '載入中',
  back: '返回',
  cancel: '取消',
  save: '儲存',
  saving: '儲存中…',
  listSeparator: '、',
  errorSeparator: '；',
  title: '歌名',
  artist: '歌手',
  album: '專輯',
  songs: '歌曲',
  lyrics: '歌詞',
  preview: '試聽',
  brandGroup: '機台品牌',
  originalKey: '原調',
  songCount: (n: number) => `${n} 首`,

  // 頁首與導覽
  signOut: '登出',
  confirmSignOut: '確定要登出嗎？',
  addSongs: '新增歌曲',
  addOneSong: '新增一首歌',
  searchArtistOrSong: '搜尋歌手或歌曲',

  // 登入
  signIn: '登入',
  signUp: '註冊',
  resetPassword: '重設密碼',
  googleSignIn: '使用 Google 帳號登入',
  googleSignUp: '使用 Google 帳號註冊',
  orUseEmail: '或使用 email',
  email: 'Email',
  password: '密碼',
  processing: '處理中…',
  createAccount: '建立帳號',
  forgotPassword: '忘記密碼',
  backToSignIn: '← 回到登入',
  signUpSent: '驗證信已寄出，請到信箱點連結完成註冊，再回來登入。若這個 email 已經註冊過，請直接登入或重設密碼。',
  resetSent: '如果這個 email 有註冊，重設密碼的信已經寄出。點信中的連結即可設定新密碼。',
  setNewPassword: '設定新密碼',
  newPassword: '新密碼',
  // 鍵是 Supabase Auth 回傳的英文訊息。
  authErrors: {
    'Invalid login credentials': 'Email 或密碼錯誤',
    'Email not confirmed': '還沒完成 email 驗證，請先點驗證信裡的連結',
    'Email link is invalid or has expired': '連結已失效或過期，請重新申請',
    'Email rate limit exceeded': '寄信次數暫時達到上限，請過一陣子再試',
    'User already registered': '這個 email 已經註冊過，請直接登入',
    'Unsupported provider: provider is not enabled': 'Google 登入尚未啟用',
  },

  // 歌單
  searchSongs: '搜尋歌曲',
  searchSongsHint: '歌名、歌手、標籤、一句歌詞…',
  all: '全部',
  sort: '排序',
  sortRecent: '最近新增',
  sortTitle: '依歌名',
  sortArtist: '依歌手',
  machine: '機種',
  onAnyMachine: (brand: string) => `${brand} 任一機種有收錄`,
  onMachine: (machine: string) => `${machine} 有收錄`,
  emptyList: '還沒有歌。把會唱的歌加進來，下次點歌就不用想了。',
  addFirstSong: '新增第一首',
  noMatches: '沒有符合條件的歌',
  onlyAvailableShown: '只會列出標記為「有收錄」的歌',

  // 批次更新收錄狀況
  bulkRunning: (current: number, total: number) => `正在更新收錄狀況 ${current} / ${total}`,
  bulkStop: '停止',
  bulkKeepOpen: '請保持 app 開啟，可以切換到其他頁面。',
  bulkFinished: (updated: number, total: number, stopped: boolean) => `${stopped ? '已停止，' : ''}更新了 ${updated} / ${total} 首`,
  bulkClose: '關閉',
  bulkFailed: (titles: string) => `查詢失敗，標記沒有變動：${titles}`,
  bulkConfirm: (count: number, minutes: number) =>
    `要重新查詢 ${count} 首歌的收錄狀況嗎？\n\n` +
    `有機台記為「無」或「?」的歌，會用官網結果覆蓋標記；只是缺少某些機台紀錄的歌，只補上缺的機台。官網找不到的歌，原本的標記不變。\n\n` +
    `一首一首查，大約需要 ${minutes} 分鐘，期間請保持 app 開啟。`,
  bulkPending: (count: number) => `${count} 首歌有機台記為「無」、「?」或還沒查過`,
  bulkStart: '重新查詢',

  // 搜尋與歌手、專輯清單
  search: '搜尋',
  searchHint: '歌手或歌名',
  searching: '搜尋中',
  notFound: (term: string) => `找不到「${term}」`,
  fromMusicBrainz: 'Apple Music 找不到或暫時無法使用，以下來自 MusicBrainz',
  seeAllSongs: '看這位歌手的所有歌',
  browseCount: (total: number, inList: number) => `${total} 首 · 歌單裡有 ${inList} 首`,
  sourceMusicBrainz: '資料來源：MusicBrainz（Apple Music 找不到或暫時無法使用）',
  filterSongs: '篩選歌曲',
  filterSongsHint: '篩選歌名或專輯',
  artistNotFound: '在 Apple Music 找不到這個歌手',
  albumNotFound: '在 Apple Music 找不到這個專輯',
  openSong: (title: string) => `打開 ${title}`,
  viewAndAddSong: (title: string) => `查看並新增 ${title}`,
  openAddedSong: (title: string) => `${title} 已在歌單，打開`,
  added: '已加入',
  addToList: (title: string) => `把 ${title} 加入歌單`,

  // 新增、編輯歌曲
  newSong: '新增歌曲',
  editSong: '編輯歌曲',
  noPreview: '這首沒有試聽音訊',
  year: '年份',
  suitableKey: '適合的 Key',
  tags: '標籤（逗號分隔）',
  tagsHint: '動畫, 抒情',
  notes: '備註',
  fetchingLyrics: '抓取歌詞中…',
  lyricsNotFound: '找不到歌詞，可以自己貼上',
  confirmReplaceLyrics: '要用抓到的歌詞取代目前的內容嗎？',
  refetchLyrics: '重新抓取',
  fetchLyrics: '自動抓取',
  pickerSearching: '搜尋中…',
  pickerNotFound: '找不到，請手動填寫',
  pickerLabel: '搜尋歌曲資料',
  pickerHint: '輸入歌名、歌手，自動帶入資料',
  pickerHintEditing: '重新搜尋並帶入資料',

  // 歌曲頁
  confirmDeleteSong: (title: string) => `確定刪除「${title}」？分數紀錄也會一起刪除。`,
  deleteSong: '刪除這首歌',

  // 收錄狀況
  availability: '收錄狀況',
  statusYes: '有',
  statusNo: '無',
  statusUnknown: '未確認',
  machinesAvailable: (n: number) => `${n} 台有`,
  checkingShort: '正在查詢官網…',
  checking: '正在查詢 DAM 與 JOYSOUND 官網…',
  checked: '已依官網結果更新',
  checkIdle: '可以手動標記，或重新向官網查詢',
  recheck: '重新查詢官網',
  officialSongPage: '官網歌曲頁',
  officialSearch: '到官網查詢',
  machineAvailability: (machine: string) => `${machine} 收錄狀況`,
  lookupFound: (brand: string) => `${brand} 官網有這首歌`,
  lookupMismatch: (brand: string, n: number) => `${brand} 官網搜尋到 ${n} 筆，但歌名或歌手對不上`,
  lookupEmpty: (brand: string) => `${brand} 官網搜尋沒有任何結果`,
  lookupError: (brand: string, message: string) => `${brand} 查詢失敗：${message}`,

  // 分數
  scores: '分數',
  score: '分數',
  noScores: '還沒有紀錄。唱完把分數記下來，就能看到進步。',
  scoreTrend: '分數趨勢',
  confirmDeleteScore: '刪除這筆分數？',
  deleteScore: (date: string, score: number) => `刪除 ${date} 的 ${score} 分`,
  scoreDetails: '詳細項目',
  scoreDetailsOptional: '詳細項目（可略）',
  addScore: '新增分數',
  scoringSystem: '採點',
  scoreHint: '例：91.234',
  date: '日期',
  keyAtTheTime: '當時的 Key',
  recordScore: '記錄分數',
  scoreOutOfRange: (max: number) => `分數需在 0 到 ${max} 之間`,
  fieldOutOfRange: (label: string, min: number, max: number, whole: boolean) =>
    `${label} 需在 ${min} 到 ${max} 之間${whole ? '的整數' : ''}`,
  times: '次數',
  timesValue: (n: number | string) => `${n} 次`,
  totalSeconds: '合計秒數',

  // 輸入元件
  key: (value: string) => `Key ${value}`,
  keyAdjust: 'Key 調整',
  keyDown: '降 Key',
  keyUp: '升 Key',
  keyReset: '點一下回到原調',
  vibratoAxes: (label: string) => `${label}：橫向速度、縱向深度`,
  notSelected: '未選',
  decrease: (label: string) => `${label} 降低`,
  increase: (label: string) => `${label} 提高`,

  // 錯誤
  noData: '查無資料',
  appleRateLimited: 'Apple 暫時限制查詢次數，請過一分鐘再試',
  appleFailed: (status: number) => `iTunes 查詢失敗 (${status})`,
  musicBrainzBusy: 'MusicBrainz 暫時忙碌，請稍後再試',
  musicBrainzFailed: (status: number) => `MusicBrainz 查詢失敗 (${status})`,
  lyricsFailed: (status: number) => `歌詞搜尋失敗 (${status})`,
  signInAgain: '登入已失效，請重新登入',
  availabilityFailed: (status: number) => `收錄查詢失敗 (${status})`,
}

type Messages = typeof zh

const ja: Messages = {
  loading: '読み込み中',
  back: '戻る',
  cancel: 'キャンセル',
  save: '保存',
  saving: '保存中…',
  listSeparator: '、',
  errorSeparator: '／',
  title: '曲名',
  artist: '歌手',
  album: 'アルバム',
  songs: '曲',
  lyrics: '歌詞',
  preview: '試聴',
  brandGroup: 'カラオケ機種',
  originalKey: '原キー',
  songCount: (n) => `${n}曲`,

  signOut: 'ログアウト',
  confirmSignOut: 'ログアウトしますか？',
  addSongs: '曲を追加',
  addOneSong: '曲を追加',
  searchArtistOrSong: '歌手・曲を検索',

  signIn: 'ログイン',
  signUp: '新規登録',
  resetPassword: 'パスワードを再設定',
  googleSignIn: 'Googleでログイン',
  googleSignUp: 'Googleで登録',
  orUseEmail: 'またはメールアドレスで',
  email: 'メールアドレス',
  password: 'パスワード',
  processing: '処理中…',
  createAccount: 'アカウントを作成',
  forgotPassword: 'パスワードを忘れた方',
  backToSignIn: '← ログインに戻る',
  signUpSent:
    '確認メールを送信しました。メール内のリンクを開いて登録を完了してから、ログインしてください。登録済みのメールアドレスの場合は、そのままログインするか、パスワードを再設定してください。',
  resetSent: 'このメールアドレスが登録されていれば、再設定用のメールが届きます。メール内のリンクから新しいパスワードを設定してください。',
  setNewPassword: '新しいパスワードを設定',
  newPassword: '新しいパスワード',
  authErrors: {
    'Invalid login credentials': 'メールアドレスまたはパスワードが正しくありません',
    'Email not confirmed': 'メールアドレスの確認が完了していません。確認メール内のリンクを開いてください',
    'Email link is invalid or has expired': 'リンクが無効か、有効期限が切れています。もう一度お試しください',
    'Email rate limit exceeded': 'メールの送信回数が上限に達しました。しばらくしてからお試しください',
    'User already registered': 'このメールアドレスは登録済みです。ログインしてください',
    'Unsupported provider: provider is not enabled': 'Googleログインは現在利用できません',
  },

  searchSongs: '曲を検索',
  searchSongsHint: '曲名・歌手・タグ・歌詞の一節…',
  all: 'すべて',
  sort: '並び替え',
  sortRecent: '追加が新しい順',
  sortTitle: '曲名順',
  sortArtist: '歌手順',
  machine: '機種',
  onAnyMachine: (brand) => `${brand}のいずれかの機種で配信`,
  onMachine: (machine) => `${machine}で配信`,
  emptyList: 'まだ曲がありません。歌える曲を登録しておけば、次のカラオケで選曲に迷いません。',
  addFirstSong: '最初の曲を追加',
  noMatches: '条件に合う曲がありません',
  onlyAvailableShown: '配信「あり」の曲だけを表示しています',

  bulkRunning: (current, total) => `配信状況を更新中 ${current} / ${total}`,
  bulkStop: '停止',
  bulkKeepOpen: 'アプリを開いたままにしてください。ほかの画面に移動しても続きます。',
  bulkFinished: (updated, total, stopped) => `${stopped ? '停止しました。' : ''}${total}曲中${updated}曲を更新しました`,
  bulkClose: '閉じる',
  bulkFailed: (titles) => `確認できなかった曲（変更なし）：${titles}`,
  bulkConfirm: (count, minutes) =>
    `${count}曲の配信状況を確認し直しますか？\n\n` +
    `「なし」または「?」の機種がある曲は、公式サイトの結果で上書きします。未確認の機種があるだけの曲は、その機種の分だけ追加します。公式サイトで見つからない曲は変更しません。\n\n` +
    `1曲ずつ確認するため、約${minutes}分かかります。その間はアプリを開いたままにしてください。`,
  bulkPending: (count) => `「なし」「?」または未確認の機種がある曲：${count}曲`,
  bulkStart: '再確認',

  search: '検索',
  searchHint: '歌手名または曲名',
  searching: '検索中',
  notFound: (term) => `「${term}」は見つかりませんでした`,
  fromMusicBrainz: 'Apple Musicで見つからないか、一時的に利用できないため、MusicBrainzの結果を表示しています',
  seeAllSongs: 'この歌手の曲をすべて見る',
  browseCount: (total, inList) => `${total}曲 · リストに${inList}曲`,
  sourceMusicBrainz: '出典：MusicBrainz（Apple Musicで見つからないか、一時的に利用できません）',
  filterSongs: '曲を絞り込む',
  filterSongsHint: '曲名・アルバムで絞り込む',
  artistNotFound: 'Apple Musicでこの歌手が見つかりませんでした',
  albumNotFound: 'Apple Musicでこのアルバムが見つかりませんでした',
  openSong: (title) => `${title}を開く`,
  viewAndAddSong: (title) => `${title}を確認して追加`,
  openAddedSong: (title) => `${title}は追加済み。開く`,
  added: '追加済み',
  addToList: (title) => `${title}をリストに追加`,

  newSong: '曲を追加',
  editSong: '曲を編集',
  noPreview: 'この曲は試聴できません',
  year: '年',
  suitableKey: '自分に合うキー',
  tags: 'タグ（カンマ区切り）',
  tagsHint: 'アニソン, バラード',
  notes: 'メモ',
  fetchingLyrics: '歌詞を取得中…',
  lyricsNotFound: '歌詞が見つかりませんでした。自分で貼り付けることもできます',
  confirmReplaceLyrics: '現在の歌詞を、取得した歌詞で置き換えますか？',
  refetchLyrics: '再取得',
  fetchLyrics: '自動取得',
  pickerSearching: '検索中…',
  pickerNotFound: '見つかりませんでした。手動で入力してください',
  pickerLabel: '曲の情報を検索',
  pickerHint: '曲名・歌手名から自動入力',
  pickerHintEditing: '検索して情報を入れ直す',

  confirmDeleteSong: (title) => `「${title}」を削除しますか？採点の記録もすべて削除されます。`,
  deleteSong: 'この曲を削除',

  availability: '配信状況',
  statusYes: 'あり',
  statusNo: 'なし',
  statusUnknown: '未確認',
  machinesAvailable: (n) => `${n}機種`,
  checkingShort: '公式サイトを確認中…',
  checking: 'DAMとJOYSOUNDの公式サイトを確認中…',
  checked: '公式サイトの結果を反映しました',
  checkIdle: '手動で変更するか、公式サイトで再確認できます',
  recheck: '公式サイトで再確認',
  officialSongPage: '公式の曲ページ',
  officialSearch: '公式サイトで検索',
  machineAvailability: (machine) => `${machine}の配信状況`,
  lookupFound: (brand) => `${brand}の公式サイトにこの曲があります`,
  lookupMismatch: (brand, n) => `${brand}の公式サイトで${n}件見つかりましたが、曲名または歌手名が一致しません`,
  lookupEmpty: (brand) => `${brand}の公式サイトでは見つかりませんでした`,
  lookupError: (brand, message) => `${brand}の確認に失敗しました：${message}`,

  scores: '採点の記録',
  score: '得点',
  noScores: 'まだ記録がありません。歌った後に得点を記録すると、上達が見えてきます。',
  scoreTrend: '得点の推移',
  confirmDeleteScore: 'この記録を削除しますか？',
  deleteScore: (date, score) => `${date}の${score}点を削除`,
  scoreDetails: '詳細',
  scoreDetailsOptional: '詳細（任意）',
  addScore: '得点を追加',
  scoringSystem: '採点モード',
  scoreHint: '例：91.234',
  date: '日付',
  keyAtTheTime: '歌ったときのキー',
  recordScore: '得点を記録',
  scoreOutOfRange: (max) => `得点は0から${max}の範囲で入力してください`,
  fieldOutOfRange: (label, min, max, whole) => `${label}は${min}から${max}の${whole ? '整数' : '範囲'}で入力してください`,
  times: '回数',
  timesValue: (n) => `${n}回`,
  totalSeconds: '合計秒数',

  key: (value) => `キー ${value}`,
  keyAdjust: 'キーの調整',
  keyDown: 'キーを下げる',
  keyUp: 'キーを上げる',
  keyReset: 'タップで原キーに戻す',
  vibratoAxes: (label) => `${label}：横は速さ、縦は深さ`,
  notSelected: '未選択',
  decrease: (label) => `${label}を下げる`,
  increase: (label) => `${label}を上げる`,

  noData: 'データが見つかりません',
  appleRateLimited: 'Appleの検索回数の上限に達しました。1分ほど待ってからお試しください',
  appleFailed: (status) => `iTunesの検索に失敗しました (${status})`,
  musicBrainzBusy: 'MusicBrainzが混み合っています。しばらくしてからお試しください',
  musicBrainzFailed: (status) => `MusicBrainzの検索に失敗しました (${status})`,
  lyricsFailed: (status) => `歌詞の検索に失敗しました (${status})`,
  signInAgain: 'ログインの有効期限が切れました。もう一度ログインしてください',
  availabilityFailed: (status) => `配信状況の確認に失敗しました (${status})`,
}

const MESSAGES = { zh, ja }
export type Locale = keyof typeof MESSAGES

const STORAGE_KEY = 'uta-locale'

// 沒選過語言時依瀏覽器的偏好順序決定；中文、日文都不在裡面時用中文。
function initialLocale(): Locale {
  try {
    const saved = localStorage.getItem(STORAGE_KEY)
    if (saved === 'zh' || saved === 'ja') return saved
  } catch {
    // localStorage 不可用
  }
  const preferred = navigator.languages.map((l) => l.slice(0, 2).toLowerCase())
  return preferred.find((l) => l === 'zh' || l === 'ja') ?? 'zh'
}

let locale = initialLocale()
const listeners = new Set<() => void>()

// 目前語言的文字，元件與一般模組都直接讀。
// 切換語言時整個換掉，所以要在使用當下讀取，不要在模組載入時存成常數。
export let msg: Messages = MESSAGES[locale]

export function setLocale(next: Locale) {
  locale = next
  msg = MESSAGES[next]
  try {
    localStorage.setItem(STORAGE_KEY, next)
  } catch {
    // 無法保存時，只在這次開啟期間有效
  }
  listeners.forEach((l) => l())
}

// App 在最上層訂閱，切換語言時整個畫面重新 render，輸入中的內容不會消失。
export function useLocale(): Locale {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    () => locale,
  )
}

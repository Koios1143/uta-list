import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_ANON_KEY

if (!url || !key) {
  throw new Error('缺少 VITE_SUPABASE_URL 或 VITE_SUPABASE_ANON_KEY，請參考 .env.example')
}

// 必須在 createClient 之前讀：client 初始化時會清掉 URL hash，
// 而且 PASSWORD_RECOVERY 事件會在 App 訂閱之前就送出。
const redirect = new URLSearchParams(location.hash.slice(1))
export const authRedirect = {
  recovery: redirect.get('type') === 'recovery',
  error: redirect.get('error_description'),
}

// 驗證信與重設密碼信的連結會導回這裡；需等於 Supabase 的 Site URL 或列在 Redirect URLs。
export const appUrl = location.origin + location.pathname

export const supabase = createClient(url, key)

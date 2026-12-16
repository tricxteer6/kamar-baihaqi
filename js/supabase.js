const SUPABASE_URL = "https://tvcxwjtgqlmzxafkqelg.supabase.co";

const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_HU6aQeWx2Ogq0yK8ENvAdQ_lwc7Ebai";

window.supabaseClient = null;

if (window.supabase) {
  window.supabaseClient = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_PUBLISHABLE_KEY
  );
}
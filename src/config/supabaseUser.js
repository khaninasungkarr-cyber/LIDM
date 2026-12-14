const { createClient } = require("@supabase/supabase-js");

const createUserSupabaseClient = (accessToken) => {
  return createClient(process.env.SUPABASE_URL, process.env.SUPABASE_KEY, {
    global: {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    },
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
};

module.exports = createUserSupabaseClient;

/**
 * The session cookie's name, pinned. By default supabase-js derives it from the
 * first label of the Supabase hostname, so moving to another host would look for
 * a cookie nobody has and sign everyone out. This is the name already in users'
 * browsers: keep it when the host changes.
 */
export const SUPABASE_COOKIE = { name: 'sb-velkhnpgivmayfalrnlb-auth-token' };

import { createClient } from '@supabase/supabase-js';

const supabaseUrl = 'https://hcibtzumowmrlujwewhy.supabase.co';
const supabaseAnonKey = 'sb_publishable_enFn7VIb1n3HkV_0HReTDA_aZi_hQS9';

export const supabase = createClient(
    supabaseUrl,
    supabaseAnonKey
);

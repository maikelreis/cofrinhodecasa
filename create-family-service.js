require('dotenv').config();
const { createClient } = require('@supabase/supabase-js');

// Use service role key to bypass RLS
const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imh1Z25zbWxqaGt2YWhxYW5sa3dhIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc2MDc5NzI5NSwiZXhwIjoyMDc2MzczMjk1fQ.ROnJKsF8Z85VB69v3mJ1g5hjdUAIWgHNc08SQQlhWE4';

const supabase = createClient(supabaseUrl, supabaseServiceKey, {
  auth: {
    autoRefreshToken: false,
    persistSession: false
  }
});

async function createFamily() {
  try {
    console.log('Generating invite code...');
    const { data: inviteCode, error: codeError } = await supabase.rpc('generate_invite_code');

    if (codeError) {
      console.error('Error generating invite code:', codeError);
      return;
    }

    console.log('Generated invite code:', inviteCode);

    console.log('Creating family...');
    const { data: familyData, error: familyError } = await supabase
      .from('families')
      .insert({
        name: 'Carissimi Reis',
        invite_code: inviteCode,
        admin_id: '71fb76ba-28e4-4f59-920d-6ab0aa270130'
      })
      .select()
      .single();

    if (familyError) {
      console.error('Error creating family:', familyError);
      return;
    }

    console.log('Family created:', familyData);

    console.log('Updating user profile...');
    const { data: profileData, error: profileError } = await supabase
      .from('profiles')
      .update({
        family_id: familyData.id,
        is_admin: true,
        account_type: 'admin'
      })
      .eq('id', '71fb76ba-28e4-4f59-920d-6ab0aa270130')
      .select();

    if (profileError) {
      console.error('Error updating profile:', profileError);
      return;
    }

    console.log('Profile updated:', profileData);
    console.log('\n=== SUCCESS ===');
    console.log('Family Name: Carissimi Reis');
    console.log('Family ID:', familyData.id);
    console.log('Invite Code:', inviteCode);
    console.log('Admin ID: 71fb76ba-28e4-4f59-920d-6ab0aa270130');

  } catch (error) {
    console.error('Unexpected error:', error);
  }
}

createFamily();

require('dotenv').config();
const { createClient } = require('@supabase/supabase-js');

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

const supabase = createClient(supabaseUrl, supabaseAnonKey);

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

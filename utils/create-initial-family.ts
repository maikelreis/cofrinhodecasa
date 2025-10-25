import { supabase } from '@/lib/supabase';

export async function createInitialFamily(userId: string) {
  try {
    console.log('Generating invite code...');
    const { data: inviteCode, error: codeError } = await supabase.rpc('generate_invite_code');

    if (codeError) {
      console.error('Error generating invite code:', codeError);
      throw codeError;
    }

    console.log('Generated invite code:', inviteCode);

    console.log('Creating family...');
    const { data: familyData, error: familyError } = await supabase
      .from('families')
      .insert({
        name: 'Carissimi Reis',
        invite_code: inviteCode,
        admin_id: userId
      })
      .select()
      .single();

    if (familyError) {
      console.error('Error creating family:', familyError);
      throw familyError;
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
      .eq('id', userId)
      .select();

    if (profileError) {
      console.error('Error updating profile:', profileError);
      throw profileError;
    }

    console.log('Profile updated:', profileData);

    return {
      familyId: familyData.id,
      familyName: familyData.name,
      inviteCode: inviteCode
    };

  } catch (error) {
    console.error('Unexpected error:', error);
    throw error;
  }
}

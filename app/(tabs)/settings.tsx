import { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Switch,
  TouchableOpacity,
  TextInput,
  ScrollView,
  Clipboard,
} from 'react-native';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/lib/supabase';
import { useRouter } from 'expo-router';
import { Copy } from 'lucide-react-native';

type AlertSettings = {
  id?: string;
  email_enabled: boolean;
  push_enabled: boolean;
  telegram_enabled: boolean;
  telegram_chat_id: string;
  threshold_70: boolean;
  threshold_85: boolean;
  threshold_95: boolean;
};

type Profile = {
  is_admin: boolean;
  family_id: string;
};

type Family = {
  name: string;
  invite_code: string;
  billing_cycle_day: number;
};

export default function Settings() {
  const { user, signOut } = useAuth();
  const router = useRouter();
  const [settings, setSettings] = useState<AlertSettings>({
    email_enabled: true,
    push_enabled: false,
    telegram_enabled: false,
    telegram_chat_id: '',
    threshold_70: true,
    threshold_85: true,
    threshold_95: true,
  });
  const [profile, setProfile] = useState<Profile | null>(null);
  const [family, setFamily] = useState<Family | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [testingNotification, setTestingNotification] = useState(false);
  const [notificationMessage, setNotificationMessage] = useState('');

  useEffect(() => {
    loadSettings();
    loadProfile();
  }, []);

  const loadSettings = async () => {
    try {
      const { data, error } = await supabase
        .from('alert_settings')
        .select('*')
        .eq('user_id', user?.id)
        .maybeSingle();

      if (error) throw error;

      if (data) {
        setSettings({
          id: data.id,
          email_enabled: data.email_enabled,
          push_enabled: data.push_enabled,
          telegram_enabled: data.telegram_enabled,
          telegram_chat_id: data.telegram_chat_id || '',
          threshold_70: data.threshold_70,
          threshold_85: data.threshold_85,
          threshold_95: data.threshold_95,
        });
      }
    } catch (error: any) {
      console.error('Error loading settings:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadProfile = async () => {
    try {
      const { data: profileData, error: profileError } = await supabase
        .from('profiles')
        .select('is_admin, family_id')
        .eq('id', user?.id)
        .maybeSingle();

      if (profileError) throw profileError;
      setProfile(profileData);

      if (profileData?.family_id) {
        const { data: familyData, error: familyError } = await supabase
          .from('families')
          .select('name, invite_code, billing_cycle_day')
          .eq('id', profileData.family_id)
          .maybeSingle();

        if (familyError) throw familyError;
        setFamily(familyData);
      }
    } catch (error: any) {
      console.error('Error loading profile:', error);
    }
  };

  const copyInviteCode = () => {
    if (family?.invite_code) {
      Clipboard.setString(family.invite_code);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2000);
    }
  };

  const regenerateInviteCode = async () => {
    try {
      const newCode = await supabase.rpc('generate_invite_code');

      const { error } = await supabase
        .from('families')
        .update({ invite_code: newCode.data })
        .eq('id', profile?.family_id);

      if (error) throw error;
      await loadProfile();
    } catch (error: any) {
      console.error('Error regenerating invite code:', error);
    }
  };

  const updateBillingCycleDay = async (day: number) => {
    try {
      const { error } = await supabase
        .from('families')
        .update({ billing_cycle_day: day })
        .eq('id', profile?.family_id);

      if (error) throw error;
      await loadProfile();
    } catch (error: any) {
      console.error('Error updating billing cycle day:', error);
    }
  };

  const saveSettings = async () => {
    setSaving(true);

    try {
      if (settings.id) {
        const { error } = await supabase
          .from('alert_settings')
          .update({
            email_enabled: settings.email_enabled,
            push_enabled: settings.push_enabled,
            telegram_enabled: settings.telegram_enabled,
            telegram_chat_id: settings.telegram_chat_id || null,
            threshold_70: settings.threshold_70,
            threshold_85: settings.threshold_85,
            threshold_95: settings.threshold_95,
          })
          .eq('id', settings.id);

        if (error) throw error;
      } else {
        const { error } = await supabase.from('alert_settings').insert({
          user_id: user?.id,
          email_enabled: settings.email_enabled,
          push_enabled: settings.push_enabled,
          telegram_enabled: settings.telegram_enabled,
          telegram_chat_id: settings.telegram_chat_id || null,
          threshold_70: settings.threshold_70,
          threshold_85: settings.threshold_85,
          threshold_95: settings.threshold_95,
        });

        if (error) throw error;
      }

      await loadSettings();
    } catch (error: any) {
      console.error('Error saving settings:', error);
    } finally {
      setSaving(false);
    }
  };

  const handleSignOut = async () => {
    await signOut();
    router.replace('/auth');
  };

  const testNotification = async () => {
    setTestingNotification(true);
    setNotificationMessage('');

    try {
      const { data: { session } } = await supabase.auth.getSession();

      if (!session) {
        throw new Error('No active session');
      }

      const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
      const apiUrl = `${supabaseUrl}/functions/v1/send-telegram-notification`;

      const testMessage = `🧪 *Test Notification*\n\nThis is a test message from Family Expense Tracker.\n\nYour notifications are working correctly!`;

      const response = await fetch(apiUrl, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${session.access_token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          chatId: settings.telegram_chat_id,
          message: testMessage,
          isTest: true,
        }),
      });

      const result = await response.json();

      if (result.success) {
        setNotificationMessage('✅ Notification sent successfully!');
        await loadSettings();
      } else {
        throw new Error(result.error || 'Failed to send notification');
      }
    } catch (error: any) {
      console.error('Error testing notification:', error);
      setNotificationMessage('❌ Failed to send notification: ' + error.message);
    } finally {
      setTestingNotification(false);
      setTimeout(() => setNotificationMessage(''), 5000);
    }
  };

  return (
    <ScrollView style={styles.container}>
      <View style={styles.content}>
        {profile?.is_admin && family && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Family Management</Text>
            <Text style={styles.sectionSubtitle}>Invite family members to join</Text>

            <View style={styles.familyInfo}>
              <Text style={styles.familyLabel}>Family Name</Text>
              <Text style={styles.familyValue}>{family.name}</Text>
            </View>

            <View style={styles.familyInfo}>
              <Text style={styles.familyLabel}>Invite Code</Text>
              <View style={styles.inviteCodeRow}>
                <Text style={styles.inviteCode}>{family.invite_code}</Text>
                <TouchableOpacity onPress={copyInviteCode} style={styles.copyButton}>
                  <Copy size={20} color="#22c55e" />
                  {copiedCode && <Text style={styles.copiedText}>Copied!</Text>}
                </TouchableOpacity>
              </View>
            </View>

            <TouchableOpacity style={styles.regenerateButton} onPress={regenerateInviteCode}>
              <Text style={styles.regenerateButtonText}>Regenerate Invite Code</Text>
            </TouchableOpacity>

            <View style={styles.billingCycleSection}>
              <Text style={styles.familyLabel}>Fechamento Cartão (Dia do Mês)</Text>
              <Text style={styles.helpText}>Expenses will be shown from this day of previous month until this day of current month</Text>
              <View style={styles.daySelector}>
                {[...Array(28)].map((_, i) => {
                  const day = i + 1;
                  return (
                    <TouchableOpacity
                      key={day}
                      style={[
                        styles.dayButton,
                        family.billing_cycle_day === day && styles.dayButtonSelected,
                      ]}
                      onPress={() => updateBillingCycleDay(day)}
                    >
                      <Text
                        style={[
                          styles.dayButtonText,
                          family.billing_cycle_day === day && styles.dayButtonTextSelected,
                        ]}
                      >
                        {day}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>
          </View>
        )}

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Alert Channels</Text>
          <Text style={styles.sectionSubtitle}>Choose where to receive budget alerts</Text>

          <View style={styles.settingRow}>
            <Text style={styles.settingLabel}>Email Notifications</Text>
            <Switch
              value={settings.email_enabled}
              onValueChange={(value) => setSettings({ ...settings, email_enabled: value })}
              trackColor={{ false: '#333', true: '#22c55e' }}
              thumbColor="#fff"
            />
          </View>

          <View style={styles.settingRow}>
            <Text style={styles.settingLabel}>Push Notifications</Text>
            <Switch
              value={settings.push_enabled}
              onValueChange={(value) => setSettings({ ...settings, push_enabled: value })}
              trackColor={{ false: '#333', true: '#22c55e' }}
              thumbColor="#fff"
            />
          </View>

          <View style={styles.settingRow}>
            <Text style={styles.settingLabel}>Telegram Notifications</Text>
            <Switch
              value={settings.telegram_enabled}
              onValueChange={(value) => setSettings({ ...settings, telegram_enabled: value })}
              trackColor={{ false: '#333', true: '#22c55e' }}
              thumbColor="#fff"
            />
          </View>

          {settings.telegram_enabled && (
            <View>
              <TextInput
                style={styles.input}
                placeholder="Telegram Chat ID"
                placeholderTextColor="#666"
                value={settings.telegram_chat_id}
                onChangeText={(text) => setSettings({ ...settings, telegram_chat_id: text })}
              />
              <Text style={styles.helpText}>
                To get your Chat ID, message @userinfobot on Telegram
              </Text>
              {settings.telegram_chat_id && (
                <TouchableOpacity
                  style={[styles.testButton, testingNotification && styles.testButtonDisabled]}
                  onPress={testNotification}
                  disabled={testingNotification}
                >
                  <Text style={styles.testButtonText}>
                    {testingNotification ? 'Sending...' : 'Test Notification'}
                  </Text>
                </TouchableOpacity>
              )}
              {notificationMessage && (
                <Text style={styles.notificationMessage}>{notificationMessage}</Text>
              )}
            </View>
          )}
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Alert Thresholds</Text>
          <Text style={styles.sectionSubtitle}>Get notified at these budget levels</Text>

          <View style={styles.settingRow}>
            <Text style={styles.settingLabel}>70% Warning</Text>
            <Switch
              value={settings.threshold_70}
              onValueChange={(value) => setSettings({ ...settings, threshold_70: value })}
              trackColor={{ false: '#333', true: '#22c55e' }}
              thumbColor="#fff"
            />
          </View>

          <View style={styles.settingRow}>
            <Text style={styles.settingLabel}>85% High Alert</Text>
            <Switch
              value={settings.threshold_85}
              onValueChange={(value) => setSettings({ ...settings, threshold_85: value })}
              trackColor={{ false: '#333', true: '#22c55e' }}
              thumbColor="#fff"
            />
          </View>

          <View style={styles.settingRow}>
            <Text style={styles.settingLabel}>95% Critical Alert</Text>
            <Switch
              value={settings.threshold_95}
              onValueChange={(value) => setSettings({ ...settings, threshold_95: value })}
              trackColor={{ false: '#333', true: '#22c55e' }}
              thumbColor="#fff"
            />
          </View>
        </View>

        <TouchableOpacity
          style={[styles.saveButton, saving && styles.saveButtonDisabled]}
          onPress={saveSettings}
          disabled={saving}
        >
          <Text style={styles.saveButtonText}>{saving ? 'Saving...' : 'Save Settings'}</Text>
        </TouchableOpacity>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Account</Text>
          <Text style={styles.accountInfo}>Logged in as: {user?.email}</Text>

          <TouchableOpacity style={styles.signOutButton} onPress={handleSignOut}>
            <Text style={styles.signOutButtonText}>Sign Out</Text>
          </TouchableOpacity>
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000000',
  },
  content: {
    padding: 16,
  },
  section: {
    backgroundColor: '#1a1a1a',
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
  },
  sectionTitle: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '600',
    marginBottom: 4,
  },
  sectionSubtitle: {
    color: '#666',
    fontSize: 14,
    marginBottom: 16,
  },
  settingRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#333',
  },
  settingLabel: {
    color: '#fff',
    fontSize: 16,
  },
  input: {
    backgroundColor: '#0a0a0a',
    borderWidth: 1,
    borderColor: '#333',
    borderRadius: 8,
    padding: 12,
    marginTop: 12,
    fontSize: 16,
    color: '#fff',
  },
  saveButton: {
    backgroundColor: '#22c55e',
    borderRadius: 8,
    padding: 16,
    alignItems: 'center',
    marginBottom: 16,
  },
  saveButtonDisabled: {
    opacity: 0.5,
  },
  saveButtonText: {
    color: '#000',
    fontSize: 16,
    fontWeight: 'bold',
  },
  accountInfo: {
    color: '#999',
    fontSize: 14,
    marginBottom: 16,
  },
  signOutButton: {
    backgroundColor: '#1a1a1a',
    borderWidth: 1,
    borderColor: '#ef4444',
    borderRadius: 8,
    padding: 16,
    alignItems: 'center',
  },
  signOutButtonText: {
    color: '#ef4444',
    fontSize: 16,
    fontWeight: 'bold',
  },
  familyInfo: {
    marginBottom: 16,
  },
  familyLabel: {
    color: '#999',
    fontSize: 14,
    marginBottom: 4,
  },
  familyValue: {
    color: '#fff',
    fontSize: 16,
  },
  inviteCodeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  inviteCode: {
    color: '#22c55e',
    fontSize: 24,
    fontWeight: 'bold',
    letterSpacing: 2,
  },
  copyButton: {
    padding: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  copiedText: {
    color: '#22c55e',
    fontSize: 12,
    marginLeft: 4,
  },
  regenerateButton: {
    backgroundColor: '#0a0a0a',
    borderWidth: 1,
    borderColor: '#22c55e',
    borderRadius: 8,
    padding: 12,
    alignItems: 'center',
  },
  regenerateButtonText: {
    color: '#22c55e',
    fontSize: 14,
    fontWeight: '600',
  },
  helpText: {
    color: '#666',
    fontSize: 12,
    marginTop: 8,
    fontStyle: 'italic',
  },
  testButton: {
    backgroundColor: '#0a0a0a',
    borderWidth: 1,
    borderColor: '#22c55e',
    borderRadius: 8,
    padding: 12,
    alignItems: 'center',
    marginTop: 12,
  },
  testButtonDisabled: {
    opacity: 0.5,
  },
  testButtonText: {
    color: '#22c55e',
    fontSize: 14,
    fontWeight: '600',
  },
  notificationMessage: {
    color: '#22c55e',
    fontSize: 14,
    marginTop: 8,
    textAlign: 'center',
  },
  billingCycleSection: {
    marginTop: 24,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: '#333',
  },
  daySelector: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 12,
  },
  dayButton: {
    width: 44,
    height: 44,
    backgroundColor: '#0a0a0a',
    borderWidth: 1,
    borderColor: '#333',
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayButtonSelected: {
    backgroundColor: '#22c55e',
    borderColor: '#22c55e',
  },
  dayButtonText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  dayButtonTextSelected: {
    color: '#000',
  },
});

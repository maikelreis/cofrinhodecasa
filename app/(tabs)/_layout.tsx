import { Tabs } from 'expo-router';
import { Home, PlusCircle, PieChart, Settings, FolderOpen, PiggyBank } from 'lucide-react-native';
import { Image, View, StyleSheet, TouchableOpacity, Platform } from 'react-native';
import { useLanguage } from '@/contexts/LanguageContext';

export default function TabLayout() {
  const { language, setLanguage, t } = useLanguage();

  return (
    <Tabs
      screenOptions={{
        headerShown: true,
        headerStyle: {
          backgroundColor: '#000000',
        },
        headerTintColor: '#22c55e',
        headerRight: () => (
          <View style={styles.headerRight}>
            <TouchableOpacity
              style={[styles.flagButton, language === 'en' && styles.flagButtonActive]}
              onPress={() => setLanguage('en')}
            >
              {Platform.OS === 'web' ? (
                <img
                  src={require('@/assets/images/Flag_of_the_United_States.svg')}
                  width={32}
                  height={20}
                  alt="US Flag"
                />
              ) : (
                <Image
                  source={require('@/assets/images/Flag_of_the_United_States.svg')}
                  style={styles.flagImage}
                />
              )}
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.flagButton, language === 'pt' && styles.flagButtonActive]}
              onPress={() => setLanguage('pt')}
            >
              {Platform.OS === 'web' ? (
                <img
                  src={require('@/assets/images/Flag_of_Brazil.svg')}
                  width={32}
                  height={20}
                  alt="Brazil Flag"
                />
              ) : (
                <Image
                  source={require('@/assets/images/Flag_of_Brazil.svg')}
                  style={styles.flagImage}
                />
              )}
            </TouchableOpacity>
            <Image
              source={require('@/assets/images/Cofrinhodecasa_favicon.png')}
              style={styles.favicon}
              resizeMode="contain"
            />
          </View>
        ),
        tabBarStyle: {
          backgroundColor: '#000000',
          borderTopColor: '#22c55e',
          borderTopWidth: 1,
        },
        tabBarActiveTintColor: '#22c55e',
        tabBarInactiveTintColor: '#666',
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: t('tabs.home'),
          tabBarIcon: ({ size, color }) => <Home size={size} color={color} />,
        }}
      />
      <Tabs.Screen
        name="add-expense"
        options={{
          title: t('tabs.addExpense'),
          tabBarIcon: ({ size, color }) => <PlusCircle size={size} color={color} />,
        }}
      />
      <Tabs.Screen
        name="reports"
        options={{
          title: t('tabs.reports'),
          tabBarIcon: ({ size, color }) => <PieChart size={size} color={color} />,
        }}
      />
      <Tabs.Screen
        name="categories"
        options={{
          title: t('tabs.categories'),
          tabBarIcon: ({ size, color }) => <FolderOpen size={size} color={color} />,
        }}
      />
      <Tabs.Screen
        name="cofrinho"
        options={{
          title: t('tabs.cofrinho'),
          tabBarIcon: ({ size, color }) => <PiggyBank size={size} color={color} />,
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          title: t('tabs.settings'),
          tabBarIcon: ({ size, color }) => <Settings size={size} color={color} />,
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  headerRight: {
    marginRight: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  flagButton: {
    padding: 6,
    borderRadius: 4,
    borderWidth: 2,
    borderColor: 'transparent',
    backgroundColor: '#1a1a1a',
  },
  flagButtonActive: {
    borderColor: '#22c55e',
  },
  flagImage: {
    width: 32,
    height: 20,
  },
  favicon: {
    width: 40,
    height: 40,
    marginLeft: 8,
  },
});

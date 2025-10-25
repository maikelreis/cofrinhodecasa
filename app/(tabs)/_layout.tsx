import { Tabs } from 'expo-router';
import { Home, PlusCircle, PieChart, Settings, FolderOpen, PiggyBank } from 'lucide-react-native';
import { Image, View, StyleSheet } from 'react-native';

export default function TabLayout() {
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
          title: 'Home',
          tabBarIcon: ({ size, color }) => <Home size={size} color={color} />,
        }}
      />
      <Tabs.Screen
        name="add-expense"
        options={{
          title: 'Add Expense',
          tabBarIcon: ({ size, color }) => <PlusCircle size={size} color={color} />,
        }}
      />
      <Tabs.Screen
        name="reports"
        options={{
          title: 'Reports',
          tabBarIcon: ({ size, color }) => <PieChart size={size} color={color} />,
        }}
      />
      <Tabs.Screen
        name="categories"
        options={{
          title: 'Categories',
          tabBarIcon: ({ size, color }) => <FolderOpen size={size} color={color} />,
        }}
      />
      <Tabs.Screen
        name="cofrinho"
        options={{
          title: 'Cofrinho',
          tabBarIcon: ({ size, color }) => <PiggyBank size={size} color={color} />,
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          title: 'Settings',
          tabBarIcon: ({ size, color }) => <Settings size={size} color={color} />,
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  headerRight: {
    marginRight: 16,
  },
  favicon: {
    width: 40,
    height: 40,
  },
});

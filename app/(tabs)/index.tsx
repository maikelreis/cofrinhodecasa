import { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  RefreshControl,
} from 'react-native';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { supabase } from '@/lib/supabase';
import { format } from 'date-fns';
import { Trash2 } from 'lucide-react-native';
import { useFocusEffect } from '@react-navigation/native';

type Expense = {
  id: string;
  description: string;
  amount: number;
  expense_date: string;
  category: { name: string; color: string };
  profiles: { full_name: string };
};

export default function Home() {
  const { user } = useAuth();
  const { t } = useLanguage();
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [billingCycleDay, setBillingCycleDay] = useState<number>(1);

  const loadExpenses = async () => {
    try {
      const { data: profileData } = await supabase
        .from('profiles')
        .select('family_id')
        .eq('id', user?.id)
        .maybeSingle();

      if (profileData?.family_id) {
        const { data: familyData } = await supabase
          .from('families')
          .select('billing_cycle_day')
          .eq('id', profileData.family_id)
          .maybeSingle();

        if (familyData?.billing_cycle_day) {
          setBillingCycleDay(familyData.billing_cycle_day);
        }
      }

      const today = new Date();
      const currentDay = today.getDate();
      const currentMonth = today.getMonth();
      const currentYear = today.getFullYear();

      let startDate: Date;
      let endDate: Date;

      if (currentDay >= billingCycleDay) {
        startDate = new Date(currentYear, currentMonth, billingCycleDay);
        endDate = new Date(currentYear, currentMonth + 1, billingCycleDay - 1);
      } else {
        startDate = new Date(currentYear, currentMonth - 1, billingCycleDay);
        endDate = new Date(currentYear, currentMonth, billingCycleDay - 1);
      }

      const startDateStr = startDate.toISOString().split('T')[0];
      const endDateStr = endDate.toISOString().split('T')[0];

      const { data, error } = await supabase
        .from('expenses')
        .select(
          `
          id,
          description,
          amount,
          expense_date,
          category:categories(name, color),
          profiles:created_by(full_name)
        `
        )
        .gte('expense_date', startDateStr)
        .lte('expense_date', endDateStr)
        .order('expense_date', { ascending: false });

      if (error) throw error;
      setExpenses(data || []);
    } catch (error: any) {
      console.error('Error loading expenses:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      loadExpenses();
    }, [])
  );

  const onRefresh = () => {
    setRefreshing(true);
    loadExpenses();
  };

  const deleteExpense = async (id: string, createdBy: string) => {
    if (user?.id !== createdBy) return;

    try {
      const { error } = await supabase.from('expenses').delete().eq('id', id);
      if (error) throw error;
      loadExpenses();
    } catch (error: any) {
      console.error('Error deleting expense:', error);
    }
  };

  const renderExpense = ({ item }: { item: Expense }) => (
    <View style={styles.expenseItem}>
      <View style={styles.expenseLeft}>
        <View style={[styles.categoryDot, { backgroundColor: item.category?.color }]} />
        <View style={styles.expenseInfo}>
          <Text style={styles.expenseDescription}>{item.description}</Text>
          <Text style={styles.expenseCategory}>{item.category?.name}</Text>
          <Text style={styles.expenseMeta}>
            {item.profiles?.full_name} • {format(new Date(item.expense_date), 'MMM dd, yyyy')}
          </Text>
        </View>
      </View>
      <View style={styles.expenseRight}>
        <Text style={styles.expenseAmount}>R$ {Number(item.amount).toFixed(2)}</Text>
        <TouchableOpacity
          onPress={() => deleteExpense(item.id, item.profiles as any)}
          style={styles.deleteButton}
        >
          <Trash2 size={18} color="#ef4444" />
        </TouchableOpacity>
      </View>
    </View>
  );

  return (
    <View style={styles.container}>
      {loading ? (
        <View style={styles.emptyContainer}>
          <Text style={styles.emptyText}>{t('home.loading')}</Text>
        </View>
      ) : expenses.length === 0 ? (
        <View style={styles.emptyContainer}>
          <Text style={styles.emptyText}>{t('home.noExpenses')}</Text>
          <Text style={styles.emptySubtext}>{t('home.addFirst')}</Text>
        </View>
      ) : (
        <FlatList
          data={expenses}
          keyExtractor={(item) => item.id}
          renderItem={renderExpense}
          contentContainerStyle={styles.list}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000000',
  },
  list: {
    padding: 16,
  },
  expenseItem: {
    backgroundColor: '#1a1a1a',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  expenseLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  categoryDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    marginRight: 12,
  },
  expenseInfo: {
    flex: 1,
  },
  expenseDescription: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 4,
  },
  expenseCategory: {
    color: '#22c55e',
    fontSize: 14,
    marginBottom: 2,
  },
  expenseMeta: {
    color: '#666',
    fontSize: 12,
  },
  expenseRight: {
    alignItems: 'flex-end',
    gap: 8,
  },
  expenseAmount: {
    color: '#fff',
    fontSize: 18,
    fontWeight: 'bold',
  },
  deleteButton: {
    padding: 4,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 32,
  },
  emptyText: {
    color: '#666',
    fontSize: 18,
    marginBottom: 8,
  },
  emptySubtext: {
    color: '#444',
    fontSize: 14,
  },
});

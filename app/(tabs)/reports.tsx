import { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, RefreshControl } from 'react-native';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/contexts/AuthContext';

type CategoryReport = {
  category_id: string;
  category_name: string;
  category_color: string;
  category_limit: number;
  total_spent: number;
  percentage: number;
};

export default function Reports() {
  const { user } = useAuth();
  const [reports, setReports] = useState<CategoryReport[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [totalSpent, setTotalSpent] = useState(0);
  const [billingCycleDay, setBillingCycleDay] = useState<number>(1);

  const loadReports = async () => {
    try {
      let cycleDay = billingCycleDay;

      const { data: profileData } = await supabase
        .from('profiles')
        .select('family_id, id')
        .eq('id', user?.id)
        .maybeSingle();

      if (profileData?.family_id) {
        const { data: familyData } = await supabase
          .from('families')
          .select('billing_cycle_day')
          .eq('id', profileData.family_id)
          .maybeSingle();

        if (familyData?.billing_cycle_day) {
          cycleDay = familyData.billing_cycle_day;
          setBillingCycleDay(familyData.billing_cycle_day);
        }
      }

      const today = new Date();
      const currentDay = today.getDate();
      const currentMonth = today.getMonth();
      const currentYear = today.getFullYear();

      let startDate: Date;
      let endDate: Date;

      if (currentDay >= cycleDay) {
        startDate = new Date(currentYear, currentMonth, cycleDay);
        endDate = new Date(currentYear, currentMonth + 1, cycleDay - 1);
      } else {
        startDate = new Date(currentYear, currentMonth - 1, cycleDay);
        endDate = new Date(currentYear, currentMonth, cycleDay - 1);
      }

      const startDateStr = startDate.toISOString().split('T')[0];
      const endDateStr = endDate.toISOString().split('T')[0];

      const { data: categories, error: catError } = await supabase
        .from('categories')
        .select('id, name, limit_amount, color');

      if (catError) throw catError;

      const { data: expenses, error: expError } = await supabase
        .from('expenses')
        .select('category_id, amount')
        .gte('expense_date', startDateStr)
        .lte('expense_date', endDateStr);

      if (expError) throw expError;

      const categoryMap: Record<string, CategoryReport> = {};
      let total = 0;

      categories?.forEach((cat) => {
        categoryMap[cat.id] = {
          category_id: cat.id,
          category_name: cat.name,
          category_color: cat.color,
          category_limit: Number(cat.limit_amount),
          total_spent: 0,
          percentage: 0,
        };
      });

      expenses?.forEach((exp) => {
        if (categoryMap[exp.category_id]) {
          categoryMap[exp.category_id].total_spent += Number(exp.amount);
          total += Number(exp.amount);
        }
      });

      Object.values(categoryMap).forEach((report) => {
        if (report.category_limit > 0) {
          report.percentage = (report.total_spent / report.category_limit) * 100;
        }
      });

      const sortedReports = Object.values(categoryMap).sort(
        (a, b) => b.percentage - a.percentage
      );

      setReports(sortedReports);
      setTotalSpent(total);
    } catch (error: any) {
      console.error('Error loading reports:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadReports();
  }, []);

  const onRefresh = () => {
    setRefreshing(true);
    loadReports();
  };

  const getAlertLevel = (percentage: number) => {
    if (percentage >= 95) return { color: '#ef4444', label: 'CRITICAL' };
    if (percentage >= 85) return { color: '#f59e0b', label: 'HIGH' };
    if (percentage >= 70) return { color: '#eab308', label: 'WARNING' };
    return { color: '#22c55e', label: 'GOOD' };
  };

  const renderReport = (report: CategoryReport) => {
    const alert = getAlertLevel(report.percentage);
    const progressWidth = Math.min(report.percentage, 100);

    return (
      <View key={report.category_id} style={styles.reportCard}>
        <View style={styles.reportHeader}>
          <View style={styles.reportTitleRow}>
            <View style={[styles.categoryDot, { backgroundColor: report.category_color }]} />
            <Text style={styles.categoryName}>{report.category_name}</Text>
          </View>
          <View style={[styles.alertBadge, { backgroundColor: alert.color }]}>
            <Text style={styles.alertText}>{alert.label}</Text>
          </View>
        </View>

        <View style={styles.amountsRow}>
          <Text style={styles.spentText}>
            R$ {report.total_spent.toFixed(2)} / R$ {report.category_limit.toFixed(2)}
          </Text>
          <Text style={[styles.percentageText, { color: alert.color }]}>
            {report.percentage.toFixed(1)}%
          </Text>
        </View>

        <View style={styles.progressBarContainer}>
          <View
            style={[
              styles.progressBar,
              { width: `${progressWidth}%`, backgroundColor: alert.color },
            ]}
          />
        </View>

        <Text style={styles.remainingText}>
          Remaining: R$ {Math.max(0, report.category_limit - report.total_spent).toFixed(2)}
        </Text>
      </View>
    );
  };

  return (
    <ScrollView
      style={styles.container}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
    >
      <View style={styles.header}>
        <Text style={styles.totalText}>Total Spent: R$ {totalSpent.toFixed(2)}</Text>
      </View>

      <View style={styles.content}>
        {loading ? (
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyText}>Loading...</Text>
          </View>
        ) : reports.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyText}>No data available</Text>
            <Text style={styles.emptySubtext}>Add categories and expenses to see reports</Text>
          </View>
        ) : (
          <>
            <View style={styles.legendContainer}>
              <View style={styles.legendItem}>
                <View style={[styles.legendDot, { backgroundColor: '#22c55e' }]} />
                <Text style={styles.legendText}>{'<70% - Good'}</Text>
              </View>
              <View style={styles.legendItem}>
                <View style={[styles.legendDot, { backgroundColor: '#eab308' }]} />
                <Text style={styles.legendText}>70-85% - Warning</Text>
              </View>
              <View style={styles.legendItem}>
                <View style={[styles.legendDot, { backgroundColor: '#f59e0b' }]} />
                <Text style={styles.legendText}>85-95% - High</Text>
              </View>
              <View style={styles.legendItem}>
                <View style={[styles.legendDot, { backgroundColor: '#ef4444' }]} />
                <Text style={styles.legendText}>{'>=95% - Critical'}</Text>
              </View>
            </View>

            {reports.map(renderReport)}
          </>
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000000',
  },
  header: {
    padding: 16,
    backgroundColor: '#1a1a1a',
  },
  totalText: {
    fontSize: 16,
    color: '#666',
  },
  content: {
    padding: 16,
  },
  legendContainer: {
    backgroundColor: '#1a1a1a',
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  legendDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  legendText: {
    color: '#999',
    fontSize: 12,
  },
  reportCard: {
    backgroundColor: '#1a1a1a',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
  },
  reportHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  reportTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  categoryDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    marginRight: 8,
  },
  categoryName: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '600',
  },
  alertBadge: {
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
  },
  alertText: {
    color: '#000',
    fontSize: 11,
    fontWeight: 'bold',
  },
  amountsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  spentText: {
    color: '#fff',
    fontSize: 16,
  },
  percentageText: {
    fontSize: 20,
    fontWeight: 'bold',
  },
  progressBarContainer: {
    height: 8,
    backgroundColor: '#0a0a0a',
    borderRadius: 4,
    overflow: 'hidden',
    marginBottom: 8,
  },
  progressBar: {
    height: '100%',
    borderRadius: 4,
  },
  remainingText: {
    color: '#666',
    fontSize: 14,
  },
  emptyContainer: {
    padding: 32,
    alignItems: 'center',
  },
  emptyText: {
    color: '#666',
    fontSize: 18,
    marginBottom: 8,
  },
  emptySubtext: {
    color: '#444',
    fontSize: 14,
    textAlign: 'center',
  },
});

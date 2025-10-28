import { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  ScrollView,
  Modal,
} from 'react-native';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/lib/supabase';
import { Check } from 'lucide-react-native';

type Category = {
  id: string;
  name: string;
  color: string;
};

export default function AddExpense() {
  const { user } = useAuth();
  const [categories, setCategories] = useState<Category[]>([]);
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<Category | null>(null);
  const [expenseDate, setExpenseDate] = useState(() => {
    const today = new Date();
    const year = today.getFullYear();
    const month = String(today.getMonth() + 1).padStart(2, '0');
    const day = String(today.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  });
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    loadCategories();
  }, []);

  const loadCategories = async () => {
    try {
      const { data, error } = await supabase
        .from('categories')
        .select('id, name, color')
        .order('name');

      if (error) throw error;
      setCategories(data || []);
    } catch (error: any) {
      console.error('Error loading categories:', error);
    }
  };

  const handleSubmit = async () => {
    setError('');
    setSuccess(false);

    if (!description || !amount || !selectedCategory) {
      setError('Please fill in all fields');
      return;
    }

    const amountNum = parseFloat(amount);
    if (isNaN(amountNum) || amountNum <= 0) {
      setError('Please enter a valid amount');
      return;
    }

    setLoading(true);

    try {
      const { error: insertError } = await supabase.from('expenses').insert({
        description,
        amount: amountNum,
        category_id: selectedCategory.id,
        expense_date: expenseDate,
        created_by: user?.id,
      });

      if (insertError) throw insertError;

      setSuccess(true);
      setDescription('');
      setAmount('');
      setSelectedCategory(null);
      const today = new Date();
      const year = today.getFullYear();
      const month = String(today.getMonth() + 1).padStart(2, '0');
      const day = String(today.getDate()).padStart(2, '0');
      setExpenseDate(`${year}-${month}-${day}`);

      setTimeout(() => setSuccess(false), 3000);
    } catch (error: any) {
      setError(error.message || 'Failed to add expense');
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScrollView style={styles.container}>
      <View style={styles.form}>
        <Text style={styles.label}>Description</Text>
        <TextInput
          style={styles.input}
          placeholder="What did you buy?"
          placeholderTextColor="#666"
          value={description}
          onChangeText={setDescription}
        />

        <Text style={styles.label}>Amount (R$)</Text>
        <TextInput
          style={styles.input}
          placeholder="0.00"
          placeholderTextColor="#666"
          value={amount}
          onChangeText={setAmount}
          keyboardType="numeric"
        />

        <Text style={styles.label}>Date</Text>
        <TextInput
          style={styles.input}
          placeholder="YYYY-MM-DD"
          placeholderTextColor="#666"
          value={expenseDate}
          onChangeText={setExpenseDate}
        />

        <Text style={styles.label}>Category</Text>
        {categories.length === 0 ? (
          <View style={styles.noCategoriesContainer}>
            <Text style={styles.noCategoriesText}>No categories available</Text>
            <Text style={styles.noCategoriesSubtext}>
              Create a category first in the Categories tab
            </Text>
          </View>
        ) : (
          <View style={styles.categoriesGrid}>
            {categories.map((category) => (
              <TouchableOpacity
                key={category.id}
                style={[
                  styles.categoryOption,
                  selectedCategory?.id === category.id && styles.categoryOptionSelected,
                ]}
                onPress={() => setSelectedCategory(category)}
              >
                <View style={[styles.categoryDot, { backgroundColor: category.color }]} />
                <Text style={styles.categoryOptionText}>{category.name}</Text>
                {selectedCategory?.id === category.id && (
                  <Check size={20} color="#22c55e" style={styles.checkIcon} />
                )}
              </TouchableOpacity>
            ))}
          </View>
        )}

        {error ? <Text style={styles.errorText}>{error}</Text> : null}

        {success && (
          <View style={styles.successContainer}>
            <Text style={styles.successText}>Expense added successfully!</Text>
          </View>
        )}

        <TouchableOpacity
          style={[styles.submitButton, loading && styles.submitButtonDisabled]}
          onPress={handleSubmit}
          disabled={loading || categories.length === 0}
        >
          <Text style={styles.submitButtonText}>
            {loading ? 'Adding...' : 'Add Expense'}
          </Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000000',
  },
  form: {
    padding: 24,
  },
  label: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 8,
    marginTop: 16,
  },
  input: {
    backgroundColor: '#1a1a1a',
    borderWidth: 1,
    borderColor: '#333',
    borderRadius: 8,
    padding: 16,
    fontSize: 16,
    color: '#fff',
  },
  categoriesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginTop: 8,
  },
  categoryOption: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1a1a1a',
    borderWidth: 1,
    borderColor: '#333',
    borderRadius: 8,
    padding: 12,
    paddingHorizontal: 16,
  },
  categoryOptionSelected: {
    borderColor: '#22c55e',
    backgroundColor: '#0a2a0a',
  },
  categoryDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    marginRight: 8,
  },
  categoryOptionText: {
    color: '#fff',
    fontSize: 14,
    marginRight: 8,
  },
  checkIcon: {
    marginLeft: 4,
  },
  noCategoriesContainer: {
    backgroundColor: '#1a1a1a',
    borderRadius: 8,
    padding: 24,
    alignItems: 'center',
  },
  noCategoriesText: {
    color: '#666',
    fontSize: 16,
    marginBottom: 4,
  },
  noCategoriesSubtext: {
    color: '#444',
    fontSize: 14,
    textAlign: 'center',
  },
  submitButton: {
    backgroundColor: '#22c55e',
    borderRadius: 8,
    padding: 16,
    alignItems: 'center',
    marginTop: 32,
  },
  submitButtonDisabled: {
    opacity: 0.5,
  },
  submitButtonText: {
    color: '#000',
    fontSize: 16,
    fontWeight: 'bold',
  },
  errorText: {
    color: '#ef4444',
    marginTop: 16,
    textAlign: 'center',
  },
  successContainer: {
    backgroundColor: '#0a2a0a',
    borderWidth: 1,
    borderColor: '#22c55e',
    borderRadius: 8,
    padding: 16,
    marginTop: 16,
  },
  successText: {
    color: '#22c55e',
    textAlign: 'center',
    fontWeight: '600',
  },
});

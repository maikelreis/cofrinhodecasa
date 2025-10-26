import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { Send, PiggyBank } from 'lucide-react-native';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { format, startOfMonth, endOfMonth, startOfYear, endOfYear, startOfWeek, endOfWeek } from 'date-fns';

type Message = {
  id: string;
  text: string;
  isUser: boolean;
  timestamp: Date;
};

type Expense = {
  id: string;
  amount: number;
  description: string;
  date: string;
  category: string;
};

type CategoryLimit = {
  name: string;
  limit: number;
  spent: number;
};

export default function CofrinhoScreen() {
  const { user } = useAuth();
  const { t } = useLanguage();
  const [messages, setMessages] = useState<Message[]>([
    {
      id: '1',
      text: 'Olá! 👋 Eu sou o Cofrinho, seu assistente financeiro pessoal! Como posso te ajudar hoje?',
      isUser: false,
      timestamp: new Date(),
    },
  ]);
  const [inputText, setInputText] = useState('');
  const [loading, setLoading] = useState(false);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [categoryLimits, setCategoryLimits] = useState<CategoryLimit[]>([]);
  const scrollViewRef = useRef<ScrollView>(null);

  useEffect(() => {
    if (user) {
      fetchExpensesAndLimits();
    }
  }, [user]);

  const fetchExpensesAndLimits = async () => {
    try {
      const { data: profile } = await supabase
        .from('profiles')
        .select('family_id')
        .eq('id', user?.id)
        .maybeSingle();

      if (!profile?.family_id) return;

      const { data: expensesData, error: expensesError } = await supabase
        .from('expenses')
        .select('id, amount, description, expense_date, category_id, categories(name)')
        .order('expense_date', { ascending: false })
        .limit(100);

      if (expensesError) {
        console.error('Error fetching expenses:', expensesError);
      }

      const formattedExpenses: Expense[] =
        expensesData?.map((e: any) => ({
          id: e.id,
          amount: parseFloat(e.amount),
          description: e.description,
          date: e.expense_date,
          category: e.categories?.name || 'Sem categoria',
        })) || [];

      setExpenses(formattedExpenses);
      console.log('Fetched expenses:', formattedExpenses.length);

      const { data: categoriesData, error: categoriesError } = await supabase
        .from('categories')
        .select('id, name, limit_amount')
        .eq('family_id', profile.family_id);

      if (categoriesError) {
        console.error('Error fetching categories:', categoriesError);
      }

      const limits: CategoryLimit[] = (categoriesData || []).map((cat: any) => {
        const categoryExpenses = formattedExpenses.filter(
          (exp) => exp.category === cat.name
        );
        const spent = categoryExpenses.reduce((sum, exp) => sum + exp.amount, 0);

        return {
          name: cat.name,
          limit: parseFloat(cat.limit_amount) || 0,
          spent,
        };
      });

      setCategoryLimits(limits);
      console.log('Fetched category limits:', limits);
      console.log('Category limits count:', limits.length);
    } catch (error) {
      console.error('Error fetching data:', error);
    }
  };

  const sendMessage = async () => {
    if (!inputText.trim() || loading) return;

    const userMessage: Message = {
      id: Date.now().toString(),
      text: inputText,
      isUser: true,
      timestamp: new Date(),
    };

    setMessages((prev) => [...prev, userMessage]);
    const messageText = inputText;
    setInputText('');
    setLoading(true);

    try {
      const { data: profile } = await supabase
        .from('profiles')
        .select('family_id')
        .eq('id', user?.id)
        .maybeSingle();

      if (!profile?.family_id) {
        throw new Error('Family not found');
      }

      const { data: expensesData } = await supabase
        .from('expenses')
        .select('id, amount, description, expense_date, category_id, categories(name)')
        .order('expense_date', { ascending: false })
        .limit(100);

      const freshExpenses: Expense[] =
        expensesData?.map((e: any) => ({
          id: e.id,
          amount: parseFloat(e.amount),
          description: e.description,
          date: e.expense_date,
          category: e.categories?.name || 'Sem categoria',
        })) || [];

      const { data: categoriesData } = await supabase
        .from('categories')
        .select('id, name, limit_amount')
        .eq('family_id', profile.family_id);

      const freshCategoryLimits: CategoryLimit[] = (categoriesData || []).map((cat: any) => {
        const categoryExpenses = freshExpenses.filter(
          (exp) => exp.category === cat.name
        );
        const spent = categoryExpenses.reduce((sum, exp) => sum + exp.amount, 0);

        return {
          name: cat.name,
          limit: parseFloat(cat.limit_amount) || 0,
          spent,
        };
      });

      console.log('Sending to AI - Expenses count:', freshExpenses.length);
      console.log('Sending to AI - Category limits count:', freshCategoryLimits.length);
      console.log('Expenses data:', JSON.stringify(freshExpenses, null, 2));
      console.log('Category limits data:', JSON.stringify(freshCategoryLimits, null, 2));

      const apiUrl = `${process.env.EXPO_PUBLIC_SUPABASE_URL}/functions/v1/cofrinho-chat`;
      const headers = {
        Authorization: `Bearer ${process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY}`,
        'Content-Type': 'application/json',
      };

      const response = await fetch(apiUrl, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          message: messageText,
          expenses: freshExpenses,
          categoryLimits: freshCategoryLimits,
        }),
      });

      if (!response.ok) {
        throw new Error('Failed to get response from Cofrinho');
      }

      const data = await response.json();

      const aiMessage: Message = {
        id: (Date.now() + 1).toString(),
        text: data.message,
        isUser: false,
        timestamp: new Date(),
      };

      setMessages((prev) => [...prev, aiMessage]);
    } catch (error) {
      console.error('Error:', error);
      const errorMessage: Message = {
        id: (Date.now() + 1).toString(),
        text: 'Desculpe, tive um problema ao processar sua mensagem. Tente novamente! 😅',
        isUser: false,
        timestamp: new Date(),
      };
      setMessages((prev) => [...prev, errorMessage]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      keyboardVerticalOffset={100}
    >
      <View style={styles.header}>
        <PiggyBank size={32} color="#22c55e" />
        <Text style={styles.headerTitle}>{t('cofrinho.title')}</Text>
        <Text style={styles.headerSubtitle}>{t('cofrinho.subtitle')}</Text>
      </View>

      <ScrollView
        ref={scrollViewRef}
        style={styles.messagesContainer}
        contentContainerStyle={styles.messagesContent}
        onContentSizeChange={() => scrollViewRef.current?.scrollToEnd({ animated: true })}
      >
        {messages.map((message) => (
          <View
            key={message.id}
            style={[
              styles.messageBubble,
              message.isUser ? styles.userBubble : styles.aiBubble,
            ]}
          >
            <Text style={[styles.messageText, message.isUser ? styles.userText : styles.aiText]}>
              {message.text}
            </Text>
            <Text style={styles.timestamp}>
              {format(message.timestamp, 'HH:mm')}
            </Text>
          </View>
        ))}
        {loading && (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="small" color="#22c55e" />
            <Text style={styles.loadingText}>{t('cofrinho.thinking')}</Text>
          </View>
        )}
      </ScrollView>

      <View style={styles.inputContainer}>
        <TextInput
          style={styles.input}
          value={inputText}
          onChangeText={setInputText}
          placeholder={t('cofrinho.placeholder')}
          placeholderTextColor="#666"
          multiline
          maxLength={500}
          editable={!loading}
        />
        <TouchableOpacity
          style={[styles.sendButton, (!inputText.trim() || loading) && styles.sendButtonDisabled]}
          onPress={sendMessage}
          disabled={!inputText.trim() || loading}
        >
          <Send size={24} color={!inputText.trim() || loading ? '#666' : '#22c55e'} />
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000000',
  },
  header: {
    padding: 20,
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: '#22c55e',
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#22c55e',
    marginTop: 8,
  },
  headerSubtitle: {
    fontSize: 14,
    color: '#666',
    marginTop: 4,
  },
  messagesContainer: {
    flex: 1,
  },
  messagesContent: {
    padding: 16,
  },
  messageBubble: {
    maxWidth: '80%',
    padding: 12,
    borderRadius: 16,
    marginBottom: 12,
  },
  userBubble: {
    alignSelf: 'flex-end',
    backgroundColor: '#22c55e',
  },
  aiBubble: {
    alignSelf: 'flex-start',
    backgroundColor: '#1a1a1a',
    borderWidth: 1,
    borderColor: '#333',
  },
  messageText: {
    fontSize: 16,
    lineHeight: 22,
  },
  userText: {
    color: '#000000',
  },
  aiText: {
    color: '#ffffff',
  },
  timestamp: {
    fontSize: 11,
    color: '#666',
    marginTop: 4,
    alignSelf: 'flex-end',
  },
  loadingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 8,
  },
  loadingText: {
    color: '#666',
    marginLeft: 8,
    fontSize: 14,
  },
  inputContainer: {
    flexDirection: 'row',
    padding: 16,
    borderTopWidth: 1,
    borderTopColor: '#333',
    alignItems: 'flex-end',
  },
  input: {
    flex: 1,
    backgroundColor: '#1a1a1a',
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 12,
    color: '#ffffff',
    fontSize: 16,
    maxHeight: 100,
    marginRight: 8,
  },
  sendButton: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#1a1a1a',
    justifyContent: 'center',
    alignItems: 'center',
  },
  sendButtonDisabled: {
    opacity: 0.5,
  },
});

import React, { createContext, useContext, useState, useEffect } from 'react';
import { Platform } from 'react-native';

type Language = 'en' | 'pt';

interface LanguageContextType {
  language: Language;
  setLanguage: (lang: Language) => void;
  t: (key: string) => string;
}

const translations = {
  en: {
    // Auth
    'auth.title': 'Family Expense Tracker',
    'auth.subtitle': 'Track your family\'s spending together',
    'auth.fullName': 'Full Name',
    'auth.accountType': 'Account Type',
    'auth.admin': 'Admin',
    'auth.familyMember': 'Family Member',
    'auth.familyName': 'Family Name',
    'auth.inviteCode': 'Invite Code',
    'auth.email': 'Email',
    'auth.password': 'Password',
    'auth.signIn': 'Sign In',
    'auth.signUp': 'Sign Up',
    'auth.loading': 'Loading...',
    'auth.alreadyHaveAccount': 'Already have an account? Sign In',
    'auth.dontHaveAccount': 'Don\'t have an account? Sign Up',
    'auth.enterFullName': 'Please enter your full name',
    'auth.enterFamilyName': 'Please enter your family name',
    'auth.enterInviteCode': 'Please enter the invite code',

    // Tabs
    'tabs.home': 'Home',
    'tabs.addExpense': 'Add Expense',
    'tabs.reports': 'Reports',
    'tabs.categories': 'Categories',
    'tabs.cofrinho': 'Cofrinho',
    'tabs.settings': 'Settings',

    // Home
    'home.loading': 'Loading...',
    'home.noExpenses': 'No expenses yet',
    'home.addFirst': 'Add your first expense to get started',

    // Add Expense
    'addExpense.title': 'Add New Expense',
    'addExpense.description': 'Description',
    'addExpense.amount': 'Amount',
    'addExpense.category': 'Category',
    'addExpense.selectCategory': 'Select a category',
    'addExpense.date': 'Date',
    'addExpense.submit': 'Add Expense',
    'addExpense.fillAll': 'Please fill all fields',
    'addExpense.success': 'Expense added successfully!',

    // Categories
    'categories.title': 'Categories',
    'categories.name': 'Category Name',
    'categories.limit': 'Budget Limit',
    'categories.color': 'Color',
    'categories.addNew': 'Add Category',
    'categories.fillAll': 'Please fill all fields',
    'categories.success': 'Category created successfully!',

    // Reports
    'reports.title': 'Expense Reports',
    'reports.total': 'Total Expenses',
    'reports.byCategory': 'By Category',
    'reports.monthly': 'Monthly Overview',

    // Cofrinho
    'cofrinho.title': 'Cofrinho',
    'cofrinho.subtitle': 'Your financial assistant',
    'cofrinho.placeholder': 'Ask Cofrinho...',
    'cofrinho.thinking': 'Cofrinho is thinking...',
    'cofrinho.send': 'Send',

    // Settings
    'settings.title': 'Settings',
    'settings.profile': 'Profile',
    'settings.family': 'Family',
    'settings.logout': 'Logout',
    'settings.familyName': 'Family Name',
    'settings.inviteCode': 'Invite Code',
    'settings.members': 'Family Members',
    'settings.admin': 'Admin',
    'settings.member': 'Member',
  },
  pt: {
    // Auth
    'auth.title': 'Cofrinho de Casa',
    'auth.subtitle': 'Acompanhe os gastos da sua família',
    'auth.fullName': 'Nome Completo',
    'auth.accountType': 'Tipo de Conta',
    'auth.admin': 'Admin',
    'auth.familyMember': 'Membro da Família',
    'auth.familyName': 'Nome da Família',
    'auth.inviteCode': 'Código de Convite',
    'auth.email': 'Email',
    'auth.password': 'Senha',
    'auth.signIn': 'Entrar',
    'auth.signUp': 'Cadastrar',
    'auth.loading': 'Carregando...',
    'auth.alreadyHaveAccount': 'Já tem uma conta? Entre',
    'auth.dontHaveAccount': 'Não tem uma conta? Cadastre-se',
    'auth.enterFullName': 'Por favor insira seu nome completo',
    'auth.enterFamilyName': 'Por favor insira o nome da família',
    'auth.enterInviteCode': 'Por favor insira o código de convite',

    // Tabs
    'tabs.home': 'Início',
    'tabs.addExpense': 'Adicionar',
    'tabs.reports': 'Relatórios',
    'tabs.categories': 'Categorias',
    'tabs.cofrinho': 'Cofrinho',
    'tabs.settings': 'Configurações',

    // Home
    'home.loading': 'Carregando...',
    'home.noExpenses': 'Nenhuma despesa ainda',
    'home.addFirst': 'Adicione sua primeira despesa para começar',

    // Add Expense
    'addExpense.title': 'Adicionar Despesa',
    'addExpense.description': 'Descrição',
    'addExpense.amount': 'Valor',
    'addExpense.category': 'Categoria',
    'addExpense.selectCategory': 'Selecione uma categoria',
    'addExpense.date': 'Data',
    'addExpense.submit': 'Adicionar Despesa',
    'addExpense.fillAll': 'Por favor preencha todos os campos',
    'addExpense.success': 'Despesa adicionada com sucesso!',

    // Categories
    'categories.title': 'Categorias',
    'categories.name': 'Nome da Categoria',
    'categories.limit': 'Limite Orçamentário',
    'categories.color': 'Cor',
    'categories.addNew': 'Adicionar Categoria',
    'categories.fillAll': 'Por favor preencha todos os campos',
    'categories.success': 'Categoria criada com sucesso!',

    // Reports
    'reports.title': 'Relatórios de Despesas',
    'reports.total': 'Total de Despesas',
    'reports.byCategory': 'Por Categoria',
    'reports.monthly': 'Visão Mensal',

    // Cofrinho
    'cofrinho.title': 'Cofrinho',
    'cofrinho.subtitle': 'Seu assistente financeiro',
    'cofrinho.placeholder': 'Pergunte ao Cofrinho...',
    'cofrinho.thinking': 'Cofrinho está pensando...',
    'cofrinho.send': 'Enviar',

    // Settings
    'settings.title': 'Configurações',
    'settings.profile': 'Perfil',
    'settings.family': 'Família',
    'settings.logout': 'Sair',
    'settings.familyName': 'Nome da Família',
    'settings.inviteCode': 'Código de Convite',
    'settings.members': 'Membros da Família',
    'settings.admin': 'Admin',
    'settings.member': 'Membro',
  },
};

const LanguageContext = createContext<LanguageContextType | undefined>(undefined);

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [language, setLanguageState] = useState<Language>('en');

  useEffect(() => {
    loadLanguage();
  }, []);

  const loadLanguage = async () => {
    try {
      let savedLanguage: string | null = null;

      if (Platform.OS === 'web') {
        savedLanguage = localStorage.getItem('language');
      } else {
        const AsyncStorage = require('@react-native-async-storage/async-storage').default;
        savedLanguage = await AsyncStorage.getItem('language');
      }

      if (savedLanguage === 'en' || savedLanguage === 'pt') {
        setLanguageState(savedLanguage);
      }
    } catch (error) {
      console.error('Error loading language:', error);
    }
  };

  const setLanguage = async (lang: Language) => {
    try {
      if (Platform.OS === 'web') {
        localStorage.setItem('language', lang);
      } else {
        const AsyncStorage = require('@react-native-async-storage/async-storage').default;
        await AsyncStorage.setItem('language', lang);
      }
      setLanguageState(lang);
    } catch (error) {
      console.error('Error saving language:', error);
    }
  };

  const t = (key: string): string => {
    return translations[language][key] || key;
  };

  return (
    <LanguageContext.Provider value={{ language, setLanguage, t }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  const context = useContext(LanguageContext);
  if (context === undefined) {
    throw new Error('useLanguage must be used within a LanguageProvider');
  }
  return context;
}

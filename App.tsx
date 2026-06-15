import React from 'react';
import { StyleSheet, View, ActivityIndicator, TouchableOpacity, Text, Platform } from 'react-native';
import { NavigationContainer, DefaultTheme } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { useSafeAreaInsets, SafeAreaProvider } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';

// Import des Contextes
import { AuthProvider, useAuth } from './src/context/AuthContext';
import { OptimizationProvider } from './src/context/OptimizationContext';
import { PersonasProvider } from './src/context/PersonasContext';
import { FavoritesProvider } from './src/context/FavoritesContext';
import { PremiumProvider } from './src/context/PremiumContext';
import { ThemeProvider, useTheme } from './src/context/ThemeContext';

// Import des Écrans
import OnboardingScreen from './src/screens/OnboardingScreen';
import PromptEnhancerScreen from './src/screens/PromptEnhancerScreen';
import PersonasScreen from './src/screens/PersonasScreen';
import ProfileScreen from './src/screens/ProfileScreen';
import AuthPortalScreen from './src/screens/AuthPortalScreen';
import LibraryScreen from './src/screens/LibraryScreen';   
import DiscoverScreen from './src/screens/DiscoverScreen'; 
import HistoryScreen from './src/screens/HistoryScreen';
import PromptDetailScreen from './src/screens/PromptDetailScreen'; 
import AnalyticsScreen from './src/screens/AnalyticsScreen';
import ReleaseNotesScreen from './src/screens/ReleaseNotesScreen';
import { LanguageProvider } from './src/context/LanguageContext';

const Stack = createNativeStackNavigator();
const Tab = createBottomTabNavigator();

/**
 * 1. Barre de navigation personnalisée
 */
function CustomTabBar({ state, descriptors, navigation }: any) {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();

  const navIcons: Record<string, { icon: any; iconOutline: any; labelKey: string }> = {
    PromptEnhancer: { labelKey: 'nav.enhancer', icon: 'color-wand', iconOutline: 'color-wand-outline' },
    Library: { labelKey: 'nav.library', icon: 'folder-open', iconOutline: 'folder-open-outline' },
    Discover: { labelKey: 'nav.discover', icon: 'repeat', iconOutline: 'repeat-outline' },
    Personas: { labelKey: 'nav.context', icon: 'people', iconOutline: 'people-outline' },
    Profile: { labelKey: 'nav.profile', icon: 'person', iconOutline: 'person-outline' },
  };

  return (
    <View style={[
      styles.tabBarContainer, 
      { 
        backgroundColor: theme.card, 
        borderTopColor: theme.border, // 🎨 Utilise la bordure du thème
        paddingBottom: insets.bottom > 0 ? insets.bottom : 12,
        height: Platform.OS === 'ios' ? (insets.bottom > 0 ? 54 + insets.bottom : 68) : 64
      }
    ]}>
      {state.routes.map((route: any, index: number) => {
        if (route.name === 'Onboarding') {
          return null;
        }

        const isFocused = state.index === index;
        const config = navIcons[route.name] || { labelKey: route.name, icon: 'square', iconOutline: 'square-outline' };

        const onPress = () => {
          const event = navigation.emit({
            type: 'tabPress',
            target: route.key,
            canPreventDefault: true,
          });

          if (!isFocused && !event.defaultPrevented) {
            navigation.navigate( route.name, { merge: true });
          }
        };

        return (
          <TouchableOpacity
            key={route.key}
            style={styles.tabItem}
            activeOpacity={0.7}
            onPress={onPress}
          >
            <Ionicons 
              name={isFocused ? config.icon : config.iconOutline} 
              size={22} 
              color={isFocused ? theme.primary : theme.subtext} // 🎨 Correction : subtext si inactif pour un meilleur contraste
            />
            <Text style={[
              styles.tabLabel, 
              { color: isFocused ? theme.primary : theme.subtext }
            ]} numberOfLines={1}>
              {t(config.labelKey)}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

/**
 * 2. Le navigateur à onglets principal (Tabs)
 */
function MainTabNavigator() {
  return (
    <Tab.Navigator
      id="MainTabs"
      tabBar={(props) => <CustomTabBar {...props} />}
      screenOptions={{ headerShown: false }}
      initialRouteName="Onboarding"
    >
      <Tab.Screen name="Onboarding">
        {(props) => (
          <OnboardingScreen 
            {...props} 
            onComplete={() => {
              props.navigation.navigate('PromptEnhancer');
            }} 
          />
        )}
      </Tab.Screen>
      
      <Tab.Screen name="PromptEnhancer" component={PromptEnhancerScreen} />
      <Tab.Screen name="Library" component={LibraryScreen} />
      <Tab.Screen name="Discover" component={DiscoverScreen} />
      <Tab.Screen name="Personas" component={PersonasScreen} />
      <Tab.Screen name="Profile" component={ProfileScreen} />
    </Tab.Navigator>
  );
}

/**
 * 3. Contrôleur de Navigation Dynamique Principal
 */
function NavigationSwitch() {
  const { user, loading } = useAuth();
  const { theme } = useTheme();

  if (loading) {
    return (
      <View style={[styles.splashContainer, { backgroundColor: theme.background }]}>
        <ActivityIndicator size="large" color={theme.primary} />
      </View>
    );
  }

  // 🎨 On crée un sous-thème pour injecter les couleurs web dans React Navigation
  const navigationTheme = {
    ...DefaultTheme,
    colors: {
      ...DefaultTheme.colors,
      background: theme.background,
      card: theme.card,
      text: theme.text,
      border: theme.border,
    },
  };

  return (
    <NavigationContainer theme={navigationTheme}>
      <Stack.Navigator id="RootStack" screenOptions={{ headerShown: false }}>
        {user ? (
          <>
            <Stack.Screen name="MainTabs" component={MainTabNavigator} />
            <Stack.Screen name="ReleaseNotes" component={ReleaseNotesScreen} />
            <Stack.Screen name="History" component={HistoryScreen} />
            <Stack.Screen name="PromptDetail" component={PromptDetailScreen} />
            <Stack.Screen name="Analytics" component={AnalyticsScreen} />
          </>
        ) : (
          <Stack.Screen name="AuthPortal" component={AuthPortalScreen} />
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
}

/**
 * 4. Point d'Entrée Principal (Root)
 */
export default function App() {
  return (
    <SafeAreaProvider>
      <ThemeProvider> 
        <LanguageProvider> 
          <AuthProvider>
            <OptimizationProvider>
              <PersonasProvider>
                <FavoritesProvider>
                  <PremiumProvider>
                    <NavigationSwitch />
                  </PremiumProvider>
                </FavoritesProvider>
              </PersonasProvider>
            </OptimizationProvider>
          </AuthProvider>
        </LanguageProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  splashContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  tabBarContainer: {
    flexDirection: 'row',
    borderTopWidth: 1,
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingTop: 8,
  },
  tabItem: {
    alignItems: 'center',
    justifyContent: 'center',
    flex: 1,
  },
  tabLabel: {
    fontSize: 10,
    fontWeight: '600',
    marginTop: 4,
  },
});

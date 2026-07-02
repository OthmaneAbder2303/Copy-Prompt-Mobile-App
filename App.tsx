import React from 'react';
import "./global.css";
import { View, ActivityIndicator, Platform, TouchableOpacity, Text } from 'react-native';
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
import { LanguageProvider } from './src/context/LanguageContext';
import { TabBarVisibilityProvider, useTabBarVisibility } from './src/context/TabBarVisibilityContext';
import { Animated } from 'react-native';

// Screen imports (ensure these paths exist in the project)
import OnboardingScreen from './src/screens/OnboardingScreen';
// import PromptEnhancerScreen from './src/screens/enhancer/PromptEnhancerScreen';
// import LibraryScreen from './src/screens/library/LibraryScreen';
// import CreateScreen from './src/screens/create/CreateScreen';
// import DiscoverScreen from './src/screens/discover/DiscoverScreen';
// import ProfileScreen from './src/screens/profile/ProfileScreen';
import ReleaseNotesScreen from './src/screens/profile/ReleaseNotesScreen';
import HistoryScreen from './src/screens/HistoryScreen';
import PromptDetailScreen from './src/screens/PromptDetailScreen';
import AnalyticsScreen from './src/screens/profile/AnalyticsScreen';
import AuthPortalScreen from './src/screens/auth/AuthPortalScreen';
// import FeedScreen from './src/screens/feed/FeedScreen';
import FeedStack from './src/navigation/FeedStack';
import CreateStack from './src/navigation/CreateStack';
import DiscoverStack from './src/navigation/DiscoverStack';
import LibraryStack from './src/navigation/LibraryStack';
import ProfileStack from './src/navigation/ProfileStack';

const Stack = createNativeStackNavigator();
const Tab = createBottomTabNavigator();

/**
 * 1. Barre de navigation personnalisée avec Tailwind
 */
function CustomTabBar({ state, descriptors, navigation }: any) {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const { isVisible } = useTabBarVisibility();
  const translateY = React.useRef(new Animated.Value(0)).current;

  React.useEffect(() => {
    Animated.timing(translateY, { toValue: isVisible ? 0 : 120, duration: 220, useNativeDriver: true }).start();
  }, [isVisible]);

  const navIcons: Record<string, { icon: any; iconOutline: any; labelKey: string }> = {
    Feed: { labelKey: 'nav.feed', icon: 'home', iconOutline: 'home-outline' },
    Library: { labelKey: 'nav.library', icon: 'folder-open', iconOutline: 'folder-open-outline' },
    Personas: { labelKey: 'nav.context', icon: 'people', iconOutline: 'people-outline' },
    Discover: { labelKey: 'nav.discover', icon: 'repeat', iconOutline: 'repeat-outline' },
    Profile: { labelKey: 'nav.profile', icon: 'person', iconOutline: 'person-outline' },
  };

  return (
    <Animated.View
      style={{
        transform: [{ translateY }],
      }}
    >
      <View
        style={{
          backgroundColor: theme.card,
          borderTopColor: theme.border,
          paddingBottom: insets.bottom > 0 ? insets.bottom : 12,
          height: Platform.OS === 'ios' ? (insets.bottom > 0 ? 54 + insets.bottom : 68) : 64,
          flexDirection: 'row',
          alignItems: 'center',
        }}
      >
        {state.routes.map((route: any, index: number) => {
          if (route.name === 'Onboarding') return null;

          // Compute focus by route name so hidden routes (e.g. Onboarding) don't shift indexes
          const focusedRouteName = state.routes[state.index]?.name;
          const isFocused = focusedRouteName === route.name;
          const config = navIcons[route.name] || { labelKey: route.name, icon: 'square', iconOutline: 'square-outline' };

          return (
            <TouchableOpacity
              key={route.key}
              // CHANGEMENT ICI : flex-1 garantit que chaque bouton prend exactement 
              // la même largeur, peu importe le nombre d'onglets
              className="flex-1 items-center justify-center"
              style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}
              activeOpacity={0.7}
              onPress={() => {
                const event = navigation.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
                if (!isFocused && !event.defaultPrevented) navigation.navigate(route.name, { merge: true });
              }}
            >
              <Ionicons 
                name={isFocused ? config.icon : config.iconOutline} 
                size={22} 
                color={isFocused ? theme.primary : theme.subtext}
              />
              <Text 
                className="text-[10px] font-semibold mt-1 text-center" // Ajout de text-center
                // ensure label is centered and constrained so labels don't run together
                style={[{ color: isFocused ? theme.primary : theme.subtext, textAlign: 'center', maxWidth: 72 },]}
                ellipsizeMode="tail"
                numberOfLines={1}
              >
                {t(config.labelKey)}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </Animated.View>
  );
}

/**
 * 2. Navigateur principal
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
        {(props) => <OnboardingScreen {...props} onComplete={() => props.navigation.navigate('PromptEnhancer')} />}
      </Tab.Screen>
      {/* <Tab.Screen name="PromptEnhancer" component={FeedScreen} /> */}
      <Tab.Screen name="Feed" component={FeedStack} />
      <Tab.Screen name="Library" component={LibraryStack} />
      <Tab.Screen name="Create" component={CreateStack} />
      <Tab.Screen name="Discover" component={DiscoverStack} />
      <Tab.Screen name="Profile" component={ProfileStack} />
    </Tab.Navigator>
  );
}

/**
 * 3. Contrôleur de navigation
 */
function NavigationSwitch() {
  const { user, loading } = useAuth();
  const { theme } = useTheme();

  if (loading) {
    return (
      <View style={{ backgroundColor: theme.background }} className="flex-1 justify-center items-center">
        <ActivityIndicator size="large" color={theme.primary} />
      </View>
    );
  }

  return (
    <NavigationContainer theme={{ ...DefaultTheme, colors: { ...DefaultTheme.colors, background: theme.background, card: theme.card, text: theme.text, border: theme.border } }}>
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
 * 4. Point d'entrée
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
                    <TabBarVisibilityProvider>
                      <NavigationSwitch />
                    </TabBarVisibilityProvider>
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
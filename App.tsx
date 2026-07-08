import React from 'react';
import "./global.css";
import { View, Platform, TouchableOpacity } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { NavigationContainer, DefaultTheme } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { useSafeAreaInsets, SafeAreaProvider } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';

// Import des Contextes
import { AuthProvider, useAuth } from './src/context/AuthContext';
import { PersonasProvider } from './src/context/PersonasContext';
import { FavoritesProvider } from './src/context/FavoritesContext';
import { PremiumProvider } from './src/context/PremiumContext';
import { ThemeProvider, useTheme } from './src/context/ThemeContext';
import { LanguageProvider } from './src/context/LanguageContext';
import { TabBarVisibilityProvider, useTabBarVisibility } from './src/context/TabBarVisibilityContext';
import { Animated } from 'react-native';

// Screen imports (ensure these paths exist in the project)
import OnboardingScreen from './src/screens/onboarding/OnboardingScreen';
// import PromptEnhancerScreen from './src/screens/enhancer/PromptEnhancerScreen';
// import LibraryScreen from './src/screens/library/LibraryScreen';
// import CreateScreen from './src/screens/create/CreateScreen';
// import DiscoverScreen from './src/screens/discover/DiscoverScreen';
// import ProfileScreen from './src/screens/profile/ProfileScreen';
import ReleaseNotesScreen from './src/screens/profile/ReleaseNotesScreen';
import PromptDetailScreen from './src/screens/PromptDetailScreen';
import AnalyticsScreen from './src/screens/profile/AnalyticsScreen';
import AuthPortalScreen from './src/screens/auth/AuthPortalScreen';
// import FeedScreen from './src/screens/feed/FeedScreen';
import FeedStack from './src/navigation/FeedStack';
import CreateStack from './src/navigation/CreateStack';
import DiscoverStack from './src/navigation/DiscoverStack';
import LibraryStack from './src/navigation/LibraryStack';
import ProfileStack from './src/navigation/ProfileStack';
import AppLoadingScreen from './src/components/AppLoadingScreen';

const Stack = createNativeStackNavigator();
const Tab = createBottomTabNavigator();
const ONBOARDING_STORAGE_PREFIX = 'cp:onboarding-completed:v1';

/**
 * 1. Barre de navigation personnalisée avec Tailwind — version icônes seules
 */
function CustomTabBar({ state, descriptors, navigation }: any) {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const { isVisible } = useTabBarVisibility();
  const translateY = React.useRef(new Animated.Value(0)).current;

  React.useEffect(() => {
    Animated.timing(translateY, { toValue: isVisible ? 0 : 120, duration: 220, useNativeDriver: true }).start();
  }, [isVisible]);

  const navIcons: Record<string, { icon: any; iconOutline: any }> = {
    Feed: { icon: 'home', iconOutline: 'home-outline' },
    Library: { icon: 'folder-open', iconOutline: 'folder-open-outline' },
    Personas: { icon: 'people', iconOutline: 'people-outline' },
    Discover: { icon: 'repeat', iconOutline: 'repeat-outline' },
    Profile: { icon: 'person', iconOutline: 'person-outline' },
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
          borderTopWidth: 1,
          borderTopColor: theme.border,
          paddingBottom: insets.bottom > 0 ? insets.bottom : 10,
          // Barre plus basse : il n'y a plus de label, donc pas besoin
          // de réserver la hauteur du texte en dessous de l'icône.
          height: Platform.OS === 'ios' ? (insets.bottom > 0 ? 44 + insets.bottom : 56) : 52,
          flexDirection: 'row',
          alignItems: 'center',
          ...theme.elevation.medium,
        }}
      >
        {state.routes.map((route: any, index: number) => {
          // Compute focus by route name so hidden routes (e.g. Onboarding) don't shift indexes
          const focusedRouteName = state.routes[state.index]?.name;
          const isFocused = focusedRouteName === route.name;
          const config = navIcons[route.name] || { icon: 'square', iconOutline: 'square-outline' };

          return (
            <TouchableOpacity
              key={route.key}
              // flex-1 garantit que chaque bouton prend exactement
              // la même largeur, peu importe le nombre d'onglets
              className="flex-1 items-center justify-center"
              style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}
              activeOpacity={0.7}
              onPress={() => {
                const event = navigation.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
                if (!isFocused && !event.defaultPrevented) navigation.navigate(route.name, { merge: true });
              }}
            >
              <View
                style={{
                  minWidth: 48,
                  height: 36,
                  borderRadius: theme.radius.pill,
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: isFocused ? theme.primarySoft : 'transparent',
                }}
              >
                <Ionicons
                  name={isFocused ? config.icon : config.iconOutline}
                  size={27}
                  color={isFocused ? theme.primary : theme.subtext}
                />
              </View>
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
      screenOptions={{
        headerShown: false,
        // ── FIX : dit à react-navigation de ne PAS réserver de place pour la
        // tab bar dans la mise en page des écrans. Sans ça, même avec notre
        // CustomTabBar en absolute, le conteneur interne de bottom-tabs peut
        // continuer à calculer un padding basé sur la hauteur mesurée de la
        // barre, recréant le même vide.
        tabBarStyle: { position: 'absolute' },
      }}
      initialRouteName="Create"
    >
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
  const [onboardingChecked, setOnboardingChecked] = React.useState(false);
  const [onboardingCompleted, setOnboardingCompleted] = React.useState(false);
  const [checkedOnboardingKey, setCheckedOnboardingKey] = React.useState<string | null>(null);

  const onboardingStorageKey = React.useMemo(() => {
    if (!user) return null;
    return `${ONBOARDING_STORAGE_PREFIX}:${user.id}`;
  }, [user]);

  React.useEffect(() => {
    let cancelled = false;

    const checkOnboarding = async () => {
      if (!user || !onboardingStorageKey) {
        if (!cancelled) {
          setOnboardingCompleted(false);
          setOnboardingChecked(true);
          setCheckedOnboardingKey(null);
        }
        return;
      }

      setOnboardingChecked(false);
      setCheckedOnboardingKey(null);
      try {
        const stored = await AsyncStorage.getItem(onboardingStorageKey);
        if (!cancelled) {
          setOnboardingCompleted(stored === 'true');
          setCheckedOnboardingKey(onboardingStorageKey);
        }
      } catch (err) {
        console.error('Onboarding state read error:', err);
        if (!cancelled) {
          setOnboardingCompleted(false);
          setCheckedOnboardingKey(onboardingStorageKey);
        }
      } finally {
        if (!cancelled) setOnboardingChecked(true);
      }
    };

    checkOnboarding();
    return () => {
      cancelled = true;
    };
  }, [user, onboardingStorageKey]);

  const completeOnboarding = React.useCallback(async () => {
    if (!onboardingStorageKey) return;
    try {
      await AsyncStorage.setItem(onboardingStorageKey, 'true');
    } catch (err) {
      console.error('Onboarding state save error:', err);
    } finally {
      setCheckedOnboardingKey(onboardingStorageKey);
      setOnboardingCompleted(true);
    }
  }, [onboardingStorageKey]);

  const onboardingReadyForUser = !user || (onboardingChecked && checkedOnboardingKey === onboardingStorageKey);

  if (loading || !onboardingReadyForUser) {
    return <AppLoadingScreen />;
  }

  return (
    <NavigationContainer theme={{ ...DefaultTheme, colors: { ...DefaultTheme.colors, background: theme.background, card: theme.card, text: theme.text, border: theme.border } }}>
      <Stack.Navigator id="RootStack" screenOptions={{ headerShown: false }}>
        {user ? (
          onboardingCompleted ? (
            <>
              <Stack.Screen name="MainTabs" component={MainTabNavigator} />
              <Stack.Screen name="ReleaseNotes" component={ReleaseNotesScreen} />
              <Stack.Screen name="PromptDetail" component={PromptDetailScreen} />
              <Stack.Screen name="Analytics" component={AnalyticsScreen} />
            </>
          ) : (
            <Stack.Screen name="Onboarding">
              {(props) => <OnboardingScreen {...props} onComplete={completeOnboarding} />}
            </Stack.Screen>
          )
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
            <PersonasProvider>
              <FavoritesProvider>
                <PremiumProvider>
                  <TabBarVisibilityProvider>
                    <NavigationSwitch />
                  </TabBarVisibilityProvider>
                </PremiumProvider>
              </FavoritesProvider>
            </PersonasProvider>
          </AuthProvider>
        </LanguageProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}

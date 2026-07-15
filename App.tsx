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
import FounderIntroScreen from './src/screens/onboarding/FounderIntroScreen';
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

// Flow attendu : Splash (AppLoadingScreen) > Login (AuthPortal + carrousel stories)
// > Onboarding (profil + activation extension) > Founder Intro (dernière étape) > MainTabs
const ONBOARDING_STORAGE_PREFIX = 'cp:onboarding-completed:v2';
const FOUNDER_INTRO_STORAGE_PREFIX = 'cp:founder-intro-seen:v1';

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
          height: Platform.OS === 'ios' ? (insets.bottom > 0 ? 44 + insets.bottom : 56) : 52,
          flexDirection: 'row',
          alignItems: 'center',
          ...theme.elevation.medium,
        }}
      >
        {state.routes.map((route: any, index: number) => {
          const focusedRouteName = state.routes[state.index]?.name;
          const isFocused = focusedRouteName === route.name;
          const config = navIcons[route.name] || { icon: 'square', iconOutline: 'square-outline' };

          return (
            <TouchableOpacity
              key={route.key}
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
 * Petit hook utilitaire : lit/écrit un flag booléen persistant par utilisateur.
 * Utilisé pour "onboarding complété" et "message du fondateur vu".
 */
function usePersistedUserFlag(keyPrefix: string, userId: string | null | undefined, forceReset = false) {
  const [checked, setChecked] = React.useState(false);
  const [value, setValue] = React.useState(false);
  const storageKey = React.useMemo(() => (userId ? `${keyPrefix}:${userId}` : null), [keyPrefix, userId]);

  React.useEffect(() => {
    let cancelled = false;

    const run = async () => {
      if (!userId || !storageKey) {
        if (!cancelled) {
          setValue(false);
          setChecked(true);
        }
        return;
      }
      setChecked(false);
      try {
        // ⚠️ DEBUG : réinitialise le flag une seule fois au montage, puis laisse
        // le flow normal reprendre la main (le bouton "passer" fonctionne ensuite).
        if (forceReset) {
          await AsyncStorage.setItem(storageKey, 'false');
          if (!cancelled) setValue(false);
        } else {
          const stored = await AsyncStorage.getItem(storageKey);
          if (!cancelled) setValue(stored === 'true');
        }
      } catch (err) {
        console.error(`Flag read error (${keyPrefix}):`, err);
        if (!cancelled) setValue(false);
      } finally {
        if (!cancelled) setChecked(true);
      }
    };

    run();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId, storageKey]); // forceReset volontairement exclu : ne doit s'appliquer qu'au montage

  const set = React.useCallback(
    async (next: boolean) => {
      if (!storageKey) return;
      try {
        await AsyncStorage.setItem(storageKey, next ? 'true' : 'false');
      } catch (err) {
        console.error(`Flag write error (${keyPrefix}):`, err);
      } finally {
        setValue(next);
      }
    },
    [storageKey, keyPrefix]
  );

  return { checked, value, set };
}

/**
 * 3. Contrôleur de navigation
 * Ordre du flow : Splash > Login (AuthPortal) > Onboarding > Founder Intro > Feature Tour > MainTabs
 */
// ⚠️ DEBUG UNIQUEMENT : réinitialise le flag stocké une seule fois au démarrage de l'app,
// pour repartir sur l'onboarding à chaque reload. Une fois réinitialisé, le flow normal
// reprend la main : le bouton "passer" fonctionne comme en prod pendant la session.
// Mets à false (ou supprime) avant de livrer en prod.
const FORCE_ONBOARDING_FOR_TESTING = true;
// Idem pour le message du fondateur / feature tour, si tu veux le revoir aussi
const FORCE_FOUNDER_INTRO_FOR_TESTING = true;

function NavigationSwitch() {
  const { user, loading } = useAuth();
  const { theme } = useTheme();

  const onboarding = usePersistedUserFlag(
    ONBOARDING_STORAGE_PREFIX,
    user?.id != null ? String(user.id) : undefined,
    FORCE_ONBOARDING_FOR_TESTING
  );
  const founderIntro = usePersistedUserFlag(
    FOUNDER_INTRO_STORAGE_PREFIX,
    user?.id != null ? String(user.id) : undefined,
    FORCE_FOUNDER_INTRO_FOR_TESTING
  );

  const onboardingCompleted = onboarding.value;
  const founderIntroSeen = founderIntro.value;

  const completeOnboarding = React.useCallback(() => onboarding.set(true), [onboarding]);
  const completeFounderIntro = React.useCallback(() => founderIntro.set(true), [founderIntro]);


  // Splash : tant que l'auth ou les flags persistés ne sont pas prêts pour l'utilisateur courant
  const readyForUser = !user || (onboarding.checked && founderIntro.checked);

  if (loading || !readyForUser) {
    return <AppLoadingScreen />;
  }

  return (
    <NavigationContainer theme={{ ...DefaultTheme, colors: { ...DefaultTheme.colors, background: theme.background, card: theme.card, text: theme.text, border: theme.border } }}>
      <Stack.Navigator id="RootStack" screenOptions={{ headerShown: false }}>
        {!user ? (
          // ── Login (avec carrousel "stories" des fonctionnalités en overlay) ──
          <Stack.Screen name="AuthPortal" component={AuthPortalScreen} />
        ) : !onboardingCompleted ? (
          // ── Onboarding fusionné : profil (intérêts) + activation extension ──
          <Stack.Screen name="Onboarding">
            {(props) => (
              <OnboardingScreen {...props} onComplete={completeOnboarding} user={user} />
            )}
          </Stack.Screen>
        ) : !founderIntroSeen ? (
          // ── Message de bienvenue du fondateur : dernière étape avant l'app ──
          <Stack.Screen name="FounderIntro">
            {(props) => <FounderIntroScreen {...props} onStartTour={completeFounderIntro} />}
          </Stack.Screen>
        ) : (
          <>
            <Stack.Screen name="MainTabs" component={MainTabNavigator} />
            <Stack.Screen name="ReleaseNotes" component={ReleaseNotesScreen} />
            <Stack.Screen name="PromptDetail" component={PromptDetailScreen} />
            <Stack.Screen name="Analytics" component={AnalyticsScreen} />
          </>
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
import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  Dimensions,
  ActivityIndicator,
  TextInput,
  SectionList,
  Animated,
  Easing,
  TouchableWithoutFeedback,
  LayoutAnimation,
  Platform,
  UIManager,
} from 'react-native';
import Modal from 'react-native-modal';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../context/ThemeContext';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import PromptBuilder from '../../components/PromptBuilder';
import ContextWizard from '../../components/ContextWizard';
import ApiService from '../../services/ApiService';

const { width } = Dimensions.get('window');

if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

// ─── Fade + slide-up reveal, reusable across the screen ──────────────────────
function FadeSlideIn({
  children,
  delay = 0,
  distance = 16,
  style,
}: {
  children: React.ReactNode;
  delay?: number;
  distance?: number;
  style?: any;
}) {
  const opacity = useRef(new Animated.Value(0)).current;
  const translateY = useRef(new Animated.Value(distance)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(opacity, {
        toValue: 1,
        duration: 420,
        delay,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(translateY, {
        toValue: 0,
        duration: 420,
        delay,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start();
  }, []);

  return (
    <Animated.View style={[{ opacity, transform: [{ translateY }] }, style]}>
      {children}
    </Animated.View>
  );
}

// ─── Press wrapper with spring scale feedback ────────────────────────────────
function SpringPress({
  children,
  onPress,
  onPressIn,
  onPressOut,
  style,
  disabled,
}: {
  children: React.ReactNode;
  onPress?: () => void;
  onPressIn?: () => void;
  onPressOut?: () => void;
  style?: any;
  disabled?: boolean;
}) {
  const scale = useRef(new Animated.Value(1)).current;

  const pressIn = () => {
    onPressIn?.();
    Animated.spring(scale, { toValue: 0.92, useNativeDriver: true, speed: 50, bounciness: 6 }).start();
  };
  const pressOut = () => {
    onPressOut?.();
    Animated.spring(scale, { toValue: 1, useNativeDriver: true, speed: 30, bounciness: 10 }).start();
  };

  return (
    <TouchableWithoutFeedback onPress={onPress} onPressIn={pressIn} onPressOut={pressOut} disabled={disabled}>
      <Animated.View style={[style, { transform: [{ scale }] }]}>{children}</Animated.View>
    </TouchableWithoutFeedback>
  );
}

// ─── Breathing icon (used in the empty Context state) ────────────────────────
function BreathingIcon({ color, softColor }: { color: string; softColor: string }) {
  const pulse = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 1600, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0, duration: 1600, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      ])
    ).start();
  }, []);

  const ringScale = pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.18] });
  const ringOpacity = pulse.interpolate({ inputRange: [0, 1], outputRange: [0.55, 0.15] });

  return (
    <View style={{ width: 104, height: 104, alignItems: 'center', justifyContent: 'center' }}>
      <Animated.View
        style={{
          position: 'absolute',
          width: 104,
          height: 104,
          borderRadius: 52,
          backgroundColor: softColor,
          transform: [{ scale: ringScale }],
          opacity: ringOpacity,
        }}
      />
      <View
        style={{
          width: 84,
          height: 84,
          borderRadius: 42,
          backgroundColor: softColor,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Ionicons name="person-circle-outline" size={48} color={color} />
      </View>
    </View>
  );
}

// ─── Segmented control with a sliding highlight pill ─────────────────────────
function SegmentedControl({
  mode,
  onChange,
  theme,
  t,
}: {
  mode: 'prompt' | 'context';
  onChange: (m: 'prompt' | 'context') => void;
  theme: any;
  t: any;
}) {
  const items: { id: 'prompt' | 'context'; label: string; icon: string }[] = [
    { id: 'prompt', label: t('createScreen.modePrompt'), icon: 'construct-outline' },
    { id: 'context', label: t('createScreen.modeContext'), icon: 'person-outline' },
  ];

  const layouts = useRef<{ x: number; width: number }[]>([]);
  const [ready, setReady] = useState(false);
  const indicatorX = useRef(new Animated.Value(0)).current;
  const indicatorW = useRef(new Animated.Value(0)).current;

  const measured = useRef(0);
  const handleLayout = (index: number) => (e: any) => {
    const { x, width: w } = e.nativeEvent.layout;
    layouts.current[index] = { x, width: w };
    measured.current += 1;
    if (measured.current === items.length) {
      const activeIndex = items.findIndex(it => it.id === mode);
      indicatorX.setValue(layouts.current[activeIndex].x);
      indicatorW.setValue(layouts.current[activeIndex].width);
      setReady(true);
    }
  };

  useEffect(() => {
    if (!ready) return;
    const activeIndex = items.findIndex(it => it.id === mode);
    const target = layouts.current[activeIndex];
    if (!target) return;
    Animated.spring(indicatorX, { toValue: target.x, useNativeDriver: false, speed: 18, bounciness: 6 }).start();
    Animated.spring(indicatorW, { toValue: target.width, useNativeDriver: false, speed: 18, bounciness: 6 }).start();
  }, [mode, ready]);

  return (
    <View
      style={{
        flexDirection: 'row',
        backgroundColor: theme.backgroundAlt,
        borderRadius: 24,
        padding: 3,
        borderWidth: 1,
        borderColor: theme.border,
        position: 'relative',
      }}
    >
      {ready && (
        <Animated.View
          style={{
            position: 'absolute',
            top: 3,
            bottom: 3,
            left: indicatorX,
            width: indicatorW,
            borderRadius: 20,
            backgroundColor: theme.primary,
          }}
        />
      )}
      {items.map((item, index) => {
        const isActive = mode === item.id;
        return (
          <TouchableOpacity
            key={item.id}
            onLayout={handleLayout(index)}
            onPress={() => onChange(item.id)}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 6,
              paddingVertical: 7,
              paddingHorizontal: 18,
              borderRadius: 20,
              zIndex: 1,
            }}
          >
            <Ionicons name={item.icon as any} size={13} color={isActive ? theme.onPrimary : theme.subtext} />
            <Text style={{ fontSize: 13, fontWeight: '600', color: isActive ? theme.onPrimary : theme.subtext }}>
              {item.label}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

export default function CreateScreen({ navigation, route }: any) {
  const { theme } = useTheme();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const menuRotate = useRef(new Animated.Value(0)).current;

  const [mode, setMode] = useState<'prompt' | 'context'>('prompt');
  const [isWizardVisible, setIsWizardVisible] = useState(false);
  const [isHistoryVisible, setIsHistoryVisible] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [isEnhanced, setIsEnhanced] = useState(false);

  const [history, setHistory] = useState<{ prompts: any[]; contexts: any[] }>({ prompts: [], contexts: [] });
  const [loadingHistory, setLoadingHistory] = useState(false);

  const apiService = ApiService;

  const handleModeChange = (newMode: 'prompt' | 'context') => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setMode(newMode);
    setIsEnhanced(false);
  };

  const handleSetEnhanced = useCallback((value: boolean) => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setIsEnhanced(value);
  }, []);

  const openHistory = () => {
    Animated.timing(menuRotate, { toValue: 1, duration: 260, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
    fetchHistory();
  };

  const closeHistory = () => {
    Animated.timing(menuRotate, { toValue: 0, duration: 220, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
    setIsHistoryVisible(false);
  };

  const fetchHistory = async () => {
    setIsHistoryVisible(true);
    setLoadingHistory(true);
    try {
      const [prompts, contexts] = await Promise.all([
        apiService.getCreatedPrompts(),
        apiService.getPersonas(),
      ]);
      setHistory({ prompts, contexts });
    } catch (error) {
      console.error('Error fetching history:', error);
    } finally {
      setLoadingHistory(false);
    }
  };

  const filteredPrompts = history.prompts.filter(p => p.title?.toLowerCase().includes(searchQuery.toLowerCase()));
  const filteredContexts = history.contexts.filter(c => c.title?.toLowerCase().includes(searchQuery.toLowerCase()));
  const hasResults = filteredPrompts.length > 0 || filteredContexts.length > 0;

  const infoText = mode === 'prompt' ? t('createScreen.infoPrompt') : t('createScreen.infoContext');

  const menuIconRotate = menuRotate.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '90deg'] });

  return (
    <View style={{ flex: 1, backgroundColor: theme.background }}>
      {/* ── Header ────────────────────────────────────────────── */}
      <FadeSlideIn distance={-10}>
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            paddingHorizontal: 16,
            paddingTop: insets.top + 10,
            paddingBottom: 14,
            borderBottomWidth: 1,
            borderBottomColor: theme.divider,
            backgroundColor: theme.card,
          }}
        >
          <SpringPress onPress={openHistory}>
            <View
              style={{
                width: 36,
                height: 36,
                borderRadius: 18,
                backgroundColor: theme.surface,
                borderWidth: 1,
                borderColor: theme.border,
                alignItems: 'center',
                justifyContent: 'center',
                shadowColor: theme.shadow,
                shadowOffset: { width: 0, height: 2 },
                shadowOpacity: 1,
                shadowRadius: 3,
                elevation: 2,
              }}
            >
              <Animated.View style={{ transform: [{ rotate: menuIconRotate }] }}>
                <Ionicons name="menu-outline" size={20} color={theme.text} />
              </Animated.View>
            </View>
          </SpringPress>

          <SegmentedControl mode={mode} onChange={handleModeChange} theme={theme} t={t} />

          <View style={{ width: 36 }} />
        </View>
      </FadeSlideIn>

      {/* ── Bandeau info — se replie proprement via LayoutAnimation ── */}
      {!isEnhanced && (
        <FadeSlideIn delay={80} distance={-6}>
          <View
            style={{
              marginHorizontal: 16,
              marginTop: 12,
              padding: 10,
              borderRadius: 10,
              backgroundColor: theme.primarySofter,
              flexDirection: 'row',
              gap: 7,
              alignItems: 'flex-start',
            }}
          >
            <Ionicons name="bulb-outline" size={14} color={theme.primary} style={{ marginTop: 1 }} />
            <Text style={{ fontSize: 12, color: theme.primary, flex: 1, lineHeight: 17 }}>{infoText}</Text>
          </View>
        </FadeSlideIn>
      )}

      <View style={{ flex: 1 }}>
        {mode === 'prompt' ? (
          <PromptBuilder navigation={navigation} route={route} onEnhanced={handleSetEnhanced} />
        ) : (
          <ContextHome theme={theme} onStart={() => setIsWizardVisible(true)} />
        )}
      </View>

      {/* ── Modal Historique ───────────────────────────────────────── */}
      <Modal
        isVisible={isHistoryVisible}
        onBackdropPress={closeHistory}
        onModalHide={() => menuRotate.setValue(0)}
        animationIn="slideInLeft"
        animationOut="slideOutLeft"
        animationInTiming={380}
        animationOutTiming={280}
        backdropColor={theme.overlay}
        backdropOpacity={1}
        style={{ margin: 0, justifyContent: 'flex-start' }}
      >
        <View
          style={{
            width: width * 0.85,
            height: '100%',
            backgroundColor: theme.background,
            paddingTop: insets.top,
            shadowColor: theme.shadow,
            shadowOffset: { width: 4, height: 0 },
            shadowOpacity: 1,
            shadowRadius: 10,
            elevation: 10,
          }}
        >
          <FadeSlideIn>
            <View style={{ paddingHorizontal: 20, marginBottom: 15 }}>
              <Text style={{ fontSize: 20, fontWeight: 'bold', color: theme.text, marginBottom: 15 }}>
                {t('createScreen.history')}
              </Text>
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  backgroundColor: theme.card,
                  borderRadius: 10,
                  borderWidth: 1,
                  borderColor: theme.border,
                  paddingHorizontal: 12,
                }}
              >
                <Ionicons name="search-outline" size={16} color={theme.subtext} />
                <TextInput
                  placeholder={t('createScreen.search')}
                  placeholderTextColor={theme.subtext}
                  value={searchQuery}
                  onChangeText={setSearchQuery}
                  style={{ flex: 1, paddingVertical: 12, paddingHorizontal: 8, color: theme.text }}
                />
                {searchQuery.length > 0 && (
                  <TouchableOpacity onPress={() => setSearchQuery('')}>
                    <Ionicons name="close-circle" size={16} color={theme.subtext} />
                  </TouchableOpacity>
                )}
              </View>
            </View>
          </FadeSlideIn>

          {loadingHistory ? (
            <ActivityIndicator color={theme.primary} style={{ marginTop: 20 }} />
          ) : !hasResults ? (
            <FadeSlideIn delay={80}>
              <View style={{ alignItems: 'center', marginTop: 60, paddingHorizontal: 32 }}>
                <Ionicons name="file-tray-outline" size={40} color={theme.textTertiary} />
                <Text style={{ color: theme.subtext, fontSize: 13, marginTop: 12, textAlign: 'center' }}>
                  {t('library.empty')}
                </Text>
              </View>
            </FadeSlideIn>
          ) : (
            <SectionList
              sections={[
                { title: t('createScreen.sections.prompts'), data: filteredPrompts },
                { title: t('createScreen.sections.contexts'), data: filteredContexts },
              ]}
              keyExtractor={(item, index) => index.toString()}
              stickySectionHeadersEnabled={false}
              renderSectionHeader={({ section: { title, data } }) =>
                data.length > 0 ? (
                  <Text
                    style={{
                      fontSize: 12,
                      fontWeight: '800',
                      color: theme.textTertiary,
                      paddingHorizontal: 20,
                      paddingVertical: 10,
                      textTransform: 'uppercase',
                      backgroundColor: theme.background,
                    }}
                  >
                    {title}
                  </Text>
                ) : null
              }
              renderItem={({ item, section, index }) => {
                const createdAt = item.createdAt || item.created_at;
                const updatedAt = item.updatedAt || item.updated_at;
                return (
                  <FadeSlideIn delay={index * 40} distance={10}>
                    <SpringPress
                      onPress={() => {
                        closeHistory();
                        navigation.navigate(
                          section.title === t('createScreen.sections.prompts') ? 'PromptDetail' : 'ContextDetail',
                          { [section.title === t('createScreen.sections.prompts') ? 'promptItem' : 'context']: item }
                        );
                      }}
                      style={{
                        paddingHorizontal: 20,
                        paddingVertical: 12,
                        borderBottomWidth: 0.5,
                        borderBottomColor: theme.divider,
                      }}
                    >
                      <Text style={{ color: theme.text, fontSize: 15, fontWeight: '600' }}>
                        {item.title || t('createScreen.emptyTitle')}
                      </Text>
                      <View style={{ marginTop: 4 }}>
                        {createdAt && (
                          <Text style={{ color: theme.textTertiary, fontSize: 11 }}>
                            {t('createScreen.created')}{new Date(createdAt).toLocaleDateString()}
                          </Text>
                        )}
                        {updatedAt && (
                          <Text style={{ color: theme.textTertiary, fontSize: 11 }}>
                            {t('createScreen.modified')}{new Date(updatedAt).toLocaleDateString()}
                          </Text>
                        )}
                      </View>
                    </SpringPress>
                  </FadeSlideIn>
                );
              }}
            />
          )}
        </View>
      </Modal>

      <ContextWizard visible={isWizardVisible} onClose={() => setIsWizardVisible(false)} onSuccess={() => setIsWizardVisible(false)} />
    </View>
  );
}

function ContextHome({ theme, onStart }: { theme: any; onStart: () => void }) {
  const { t } = useTranslation();

  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 32 }}>
      <FadeSlideIn>
        <BreathingIcon color={theme.primary} softColor={theme.primarySoft} />
      </FadeSlideIn>

      <FadeSlideIn delay={100}>
        <Text style={{ fontSize: 18, fontWeight: '700', color: theme.text, marginTop: 20, textAlign: 'center' }}>
          {t('contextHome.title')}
        </Text>
      </FadeSlideIn>

      <FadeSlideIn delay={200}>
        <SpringPress onPress={onStart}>
          <View
            style={{
              marginTop: 32,
              backgroundColor: theme.primary,
              paddingVertical: 14,
              paddingHorizontal: 28,
              borderRadius: 14,
              flexDirection: 'row',
              alignItems: 'center',
              gap: 8,
            }}
          >
            <Ionicons name="sparkles-outline" size={16} color={theme.onPrimary} />
            <Text style={{ color: theme.onPrimary, fontWeight: '700' }}>{t('contextHome.button')}</Text>
          </View>
        </SpringPress>
      </FadeSlideIn>
    </View>
  );
}
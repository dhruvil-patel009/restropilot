import React, { useEffect, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  ActivityIndicator,
  Animated,
  Easing,
  Image,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useMobileAuth } from '../src/context/AuthContext';
import { useMobileLocale } from '../src/i18n/translations';
import chefImg from '../assets/brand/chef.png';
import nameImg from '../assets/brand/name.png';
import tagImg from '../assets/brand/tag.png';

export default function SplashGateScreen() {
  const router = useRouter();
  const { isLoading, session } = useMobileAuth();
  const { t } = useMobileLocale();
  const [introDone, setIntroDone] = useState(false);

  const chefOpacity = useRef(new Animated.Value(0)).current;
  const chefScale = useRef(new Animated.Value(0.88)).current;
  const wordOpacity = useRef(new Animated.Value(0)).current;
  const tagOpacity = useRef(new Animated.Value(0)).current;
  const lineScaleX = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    let cancelled = false;

    void AccessibilityInfo.isReduceMotionEnabled().then((reduceMotion) => {
      if (cancelled) return;
      if (reduceMotion) {
        chefOpacity.setValue(1);
        chefScale.setValue(1);
        wordOpacity.setValue(1);
        tagOpacity.setValue(1);
        lineScaleX.setValue(1);
        setIntroDone(true);
        return;
      }

      Animated.sequence([
        Animated.parallel([
          Animated.timing(chefOpacity, {
            toValue: 1,
            duration: 550,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
          }),
          Animated.timing(chefScale, {
            toValue: 1,
            duration: 550,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
          }),
        ]),
        Animated.timing(wordOpacity, {
          toValue: 1,
          duration: 450,
          useNativeDriver: true,
        }),
        Animated.parallel([
          Animated.timing(tagOpacity, {
            toValue: 1,
            duration: 420,
            useNativeDriver: true,
          }),
          Animated.timing(lineScaleX, {
            toValue: 1,
            duration: 450,
            easing: Easing.out(Easing.quad),
            useNativeDriver: true,
          }),
        ]),
        Animated.delay(300),
      ]).start(() => {
        if (!cancelled) setIntroDone(true);
      });
    });

    // Safety fallback so a stalled animation never blocks app entry
    const fallback = setTimeout(() => {
      if (!cancelled) setIntroDone(true);
    }, 2400);

    return () => {
      cancelled = true;
      clearTimeout(fallback);
    };
  }, [chefOpacity, chefScale, wordOpacity, tagOpacity, lineScaleX]);

  useEffect(() => {
    if (isLoading || !introDone) return;
    if (session) {
      router.replace('/(tabs)');
    } else {
      router.replace('/(auth)/login');
    }
  }, [isLoading, introDone, session, router]);

  return (
    <View style={styles.container}>
      <Animated.View
        style={{
          opacity: chefOpacity,
          transform: [{ scale: chefScale }],
        }}
      >
        <Image source={chefImg} style={styles.chef} resizeMode="contain" />
      </Animated.View>

      <Animated.View style={{ opacity: wordOpacity }}>
        <Image source={nameImg} style={styles.wordmark} resizeMode="contain" />
      </Animated.View>

      <Animated.View style={{ opacity: tagOpacity }}>
        <Image source={tagImg} style={styles.slogan} resizeMode="contain" />
      </Animated.View>

      <Animated.View
        style={[
          styles.goldRule,
          { transform: [{ scaleX: lineScaleX }] },
        ]}
      />

      <ActivityIndicator color="#FFC509" size="small" style={styles.spinner} />
      <Text style={styles.credit}>{t('credit')}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#071B36',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  chef: {
    width: 112,
    height: 112,
    marginBottom: 14,
  },
  wordmark: {
    width: 210,
    height: 46,
    marginBottom: 6,
  },
  slogan: {
    width: 224,
    height: 26,
  },
  goldRule: {
    width: 168,
    height: 2,
    backgroundColor: '#FFC509',
    marginTop: 12,
    borderRadius: 2,
  },
  spinner: {
    marginTop: 26,
  },
  credit: {
    position: 'absolute',
    bottom: 36,
    fontSize: 12,
    fontWeight: '600',
    color: '#CBD5E1',
  },
});

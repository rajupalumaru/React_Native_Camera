 
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  PermissionsAndroid,
  Platform,
  SafeAreaView,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  Camera,
  useCameraDevice,
  useCameraPermission,
  useFrameProcessor,
} from 'react-native-vision-camera';
import { runOnJS } from 'react-native-reanimated';
import FaceCircle from './src/components/FaceCircle';
import InstructionBanner from './src/components/InstructionBanner';
import SuccessCard from './src/components/SuccessCard';
import { enrollFace, verifyFace } from './src/services/faceAuthApi';

type Mode = 'idle' | 'enrolling' | 'verifying' | 'success' | 'error';

const USER_ID = 'demo-user';

export default function FaceLockScreen() {
  const cameraRef = useRef<Camera>(null);
  const { hasPermission, requestPermission } = useCameraPermission();
  const device = useCameraDevice('front');

  const [mode, setMode] = useState<Mode>('idle');
  const [progress, setProgress] = useState(0);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isEnrolled, setIsEnrolled] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const lastFrameTimestamp = useRef(0);

  const requestCameraPermission = useCallback(async () => {
    const granted = await requestPermission();
    if (!granted && Platform.OS === 'android') {
      try {
        const androidGrant = await PermissionsAndroid.request(
          PermissionsAndroid.PERMISSIONS.CAMERA,
          {
            title: 'Camera Permission',
            message: 'Camera access is required for Face ID enrollment.',
            buttonPositive: 'OK',
            buttonNegative: 'Cancel',
          },
        );
        return androidGrant === PermissionsAndroid.RESULTS.GRANTED;
      } catch (error) {
        console.warn('Camera permission error', error);
      }
    }
    return granted;
  }, [requestPermission]);

  useEffect(() => {
    requestCameraPermission();
  }, [requestCameraPermission]);

  useEffect(() => {
    if (hasPermission && mode === 'idle') {
      setMode(isEnrolled ? 'verifying' : 'enrolling');
    }
  }, [hasPermission, mode, isEnrolled]);

  const handleFrame = useCallback(
    (timestamp: number) => {
      if (isSubmitting) {
        return;
      }
      if (mode !== 'enrolling' && mode !== 'verifying') {
        return;
      }
      const delta = timestamp - lastFrameTimestamp.current;
      if (delta < 200_000_000) {
        return;
      }
      lastFrameTimestamp.current = timestamp;
      setProgress((prev) => Math.min(1, prev + 0.08));
    },
    [mode, isSubmitting],
  );

  const frameProcessor = useFrameProcessor(
    (frame) => {
      'worklet';
      runOnJS(handleFrame)(frame.timestamp ?? Date.now());
    },
    [handleFrame],
  );

  const generateMockEmbedding = () =>
    Array.from({ length: 16 }, () => Number((Math.random() * 2 - 1).toFixed(3)));

  const captureAndSubmit = useCallback(
    async (stage: 'enroll' | 'verify') => {
      setIsSubmitting(true);
      setErrorMessage(null);
      try {
        const embedding = generateMockEmbedding();
        if (stage === 'enroll') {
          await enrollFace({ userId: USER_ID, embedding, metadata: { stage } });
          setIsEnrolled(true);
          setMode('verifying');
          setProgress(0);
        } else {
          const result = await verifyFace({ userId: USER_ID, embedding, metadata: { stage } });
          if (result.verified) {
            setMode('success');
          } else {
            setMode('error');
            setErrorMessage('Face not recognized. Please retry.');
          }
        }
      } catch (error) {
        setMode('error');
        setErrorMessage(error instanceof Error ? error.message : 'Unknown error');
      } finally {
        setIsSubmitting(false);
      }
    },
    [],
  );

  useEffect(() => {
    if (progress >= 1 && !isSubmitting) {
      if (mode === 'enrolling') {
        captureAndSubmit('enroll');
      } else if (mode === 'verifying') {
        captureAndSubmit('verify');
      }
    }
  }, [progress, mode, isSubmitting, captureAndSubmit]);

  const handleRetry = useCallback(() => {
    setMode(isEnrolled ? 'verifying' : 'enrolling');
    setProgress(0);
    setErrorMessage(null);
  }, [isEnrolled]);

  if (!device || !hasPermission) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#fff" />
        <Text style={styles.loadingText}>Initializing camera…</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" />
      <Camera
        ref={cameraRef}
        style={StyleSheet.absoluteFill}
        device={device}
        isActive={mode !== 'success'}
        photo
        frameProcessor={frameProcessor}
      />
      <SafeAreaView style={styles.overlay}>
        <FaceCircle progress={progress} showPulse={mode === 'success'} />
        {mode === 'success' ? (
          <SuccessCard />
        ) : (
          <>
            <InstructionBanner mode={mode} errorMessage={errorMessage} />
            {isSubmitting && <ActivityIndicator size="small" color="#fff" style={styles.spinner} />}
          </>
        )}
        {mode === 'error' && (
          <TouchableOpacity style={styles.retryButton} onPress={handleRetry}>
            <Text style={styles.retryText}>Try Again</Text>
          </TouchableOpacity>
        )}
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000',
  },
  loadingContainer: {
    flex: 1,
    backgroundColor: '#000',
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 12,
    color: '#fff',
    fontSize: 16,
  },
  overlay: {
    flex: 1,
    paddingHorizontal: 24,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 32,
  },
  spinner: {
    marginTop: 16,
  },
  retryButton: {
    marginTop: 12,
    paddingHorizontal: 32,
    paddingVertical: 12,
    borderRadius: 24,
    backgroundColor: '#fff',
  },
  retryText: {
    color: '#000',
    fontWeight: '600',
  },
});
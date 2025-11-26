import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

type InstructionBannerProps = {
  mode: 'idle' | 'enrolling' | 'verifying' | 'success' | 'error';
  errorMessage?: string | null;
};

const copyMap: Record<InstructionBannerProps['mode'], string> = {
  idle: 'Align your face inside the frame',
  enrolling: 'Move your head slowly to complete the circle',
  verifying: 'Hold still while we verify you',
  success: 'Face verified • Hold near reader',
  error: 'Something went wrong. Please try again.',
};

const InstructionBanner: React.FC<InstructionBannerProps> = ({ mode, errorMessage }) => {
  const text = mode === 'error' && errorMessage ? errorMessage : copyMap[mode];

  return (
    <View style={[styles.container, mode === 'error' && styles.error]}>
      <Text style={styles.text}>{text}</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: 'rgba(0,0,0,0.65)',
    paddingHorizontal: 24,
    paddingVertical: 14,
    borderRadius: 20,
    alignSelf: 'center',
  },
  text: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
    textAlign: 'center',
  },
  error: {
    backgroundColor: 'rgba(255,59,48,0.85)',
  },
});

export default InstructionBanner;


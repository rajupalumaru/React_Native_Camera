import React, { useEffect, useMemo, useRef } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

type FaceCircleProps = {
  size?: number;
  progress: number; // value from 0..1
  showPulse?: boolean;
};

const FaceCircle: React.FC<FaceCircleProps> = ({ size = 240, progress, showPulse = false }) => {
  const animatedProgress = useRef(new Animated.Value(progress)).current;

  useEffect(() => {
    Animated.timing(animatedProgress, {
      toValue: progress,
      duration: 400,
      useNativeDriver: true,
    }).start();
  }, [progress, animatedProgress]);

  const { radius, circumference } = useMemo(() => {
    const r = (size - 24) / 2;
    return { radius: r, circumference: 2 * Math.PI * r };
  }, [size]);

  const strokeDashoffset = animatedProgress.interpolate({
    inputRange: [0, 1],
    outputRange: [circumference, 0],
  });

  return (
    <View style={[styles.wrapper, { width: size, height: size }]}>
      {showPulse && <View style={[styles.pulse, { width: size + 50, height: size + 50 }]} />}
      <Svg height={size} width={size}>
        <Circle
          stroke="rgba(255,255,255,0.1)"
          fill="transparent"
          strokeWidth={8}
          cx={size / 2}
          cy={size / 2}
          r={radius}
        />
        <AnimatedCircle
          stroke="#4cd964"
          fill="transparent"
          strokeLinecap="round"
          strokeWidth={8}
          strokeDasharray={`${circumference}, ${circumference}`}
          strokeDashoffset={strokeDashoffset}
          cx={size / 2}
          cy={size / 2}
          r={radius}
        />
      </Svg>
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  pulse: {
    position: 'absolute',
    borderRadius: 999,
    borderWidth: 2,
    borderColor: 'rgba(76, 217, 100, 0.3)',
  },
});

export default FaceCircle;


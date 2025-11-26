import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

type SuccessCardProps = {
  maskedDigits?: string;
};

const SuccessCard: React.FC<SuccessCardProps> = ({ maskedDigits = '•••• 1234' }) => {
  return (
    <View style={styles.container}>
      <View style={styles.card}>
        <View style={styles.chip} />
        <Text style={styles.cardDigits}>{maskedDigits}</Text>
        <View style={styles.dotsRow}>
          {Array.from({ length: 4 }).map((_, index) => (
            <View key={index} style={styles.dot} />
          ))}
        </View>
      </View>
      <View style={styles.readerContainer}>
        <View style={styles.readerIcon}>
          <Text style={styles.readerIconText}>📱</Text>
        </View>
        <Text style={styles.readerText}>Hold Near Reader</Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    width: '100%',
    alignItems: 'center',
    gap: 16,
  },
  card: {
    width: '80%',
    borderRadius: 24,
    padding: 24,
    backgroundColor: '#0a84ff',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
  },
  chip: {
    width: 40,
    height: 30,
    borderRadius: 8,
    backgroundColor: 'rgba(255,255,255,0.5)',
    marginBottom: 24,
  },
  cardDigits: {
    color: '#fff',
    fontSize: 22,
    fontWeight: '600',
    marginBottom: 20,
  },
  dotsRow: {
    flexDirection: 'row',
    gap: 12,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: 'rgba(255,255,255,0.6)',
  },
  readerContainer: {
    alignItems: 'center',
    gap: 8,
  },
  readerIcon: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: 'rgba(255,255,255,0.08)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
  },
  readerIconText: {
    fontSize: 28,
  },
  readerText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '500',
  },
});

export default SuccessCard;


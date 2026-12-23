import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { AppColors, Radius } from '../constants/theme';
import { RescueCaseModel } from '../models/types';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export const MonthlyRescueChart: React.FC<{ cases: RescueCaseModel[] }> = ({ cases }) => {
  const now = new Date();
  const buckets: { label: string; key: string; count: number }[] = [];

  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const key = `${d.getFullYear()}-${d.getMonth()}`;
    buckets.push({ label: MONTHS[d.getMonth()], key, count: 0 });
  }

  for (const c of cases) {
    const dt = new Date(c.reportedAt);
    const key = `${dt.getFullYear()}-${dt.getMonth()}`;
    const target = buckets.find((b) => b.key === key);
    if (target) target.count += 1;
  }

  const maxVal = Math.max(1, ...buckets.map((b) => b.count));

  return (
    <View style={styles.card}>
      <Text style={styles.title}>Rescues (Last 6 Months)</Text>
      <View style={styles.chartRow}>
        {buckets.map((b) => {
          const ratio = b.count / maxVal;
          const height = b.count === 0 ? 4 : Math.max(14, Math.round(ratio * 110));
          return (
            <View key={b.key} style={styles.barCol}>
              <Text style={styles.countText}>{b.count}</Text>
              <View
                style={[
                  styles.bar,
                  {
                    height,
                    backgroundColor:
                      b.count === 0
                        ? AppColors.surfaceVariant
                        : AppColors.primary,
                    opacity: b.count === 0 ? 1 : 0.4 + ratio * 0.6,
                  },
                ]}
              />
              <Text style={styles.monthText}>{b.label}</Text>
            </View>
          );
        })}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: AppColors.surfaceContainerLowest,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: 'rgba(192,201,187,0.4)',
    padding: 16,
    marginBottom: 16,
  },
  title: {
    fontSize: 15,
    fontWeight: '700',
    color: AppColors.onSurface,
    marginBottom: 14,
  },
  chartRow: {
    height: 155,
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-around',
  },
  barCol: {
    alignItems: 'center',
    flex: 1,
  },
  countText: {
    fontSize: 11,
    fontWeight: '700',
    color: AppColors.onSurface,
    marginBottom: 4,
  },
  bar: {
    width: 24,
    borderRadius: 6,
  },
  monthText: {
    fontSize: 11,
    color: AppColors.onSurfaceVariant,
    marginTop: 6,
  },
});

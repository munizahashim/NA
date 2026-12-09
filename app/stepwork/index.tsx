import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { View } from 'react-native';

import { stepProgress } from '../../src/db/journal';
import { STEPS, STEP_LITERATURE_NOTE } from '../../src/lib/content/steps';
import { radius, space } from '../../src/theme/theme';
import { useTheme } from '../../src/theme/useTheme';
import { Card } from '../../src/ui/Card';
import { Screen } from '../../src/ui/Screen';
import { Section } from '../../src/ui/Section';
import { Txt } from '../../src/ui/Txt';

export default function StepWorkIndex() {
  const router = useRouter();
  const { c } = useTheme();
  const [progress, setProgress] = useState<Record<number, number>>({});

  useFocusEffect(
    useCallback(() => {
      stepProgress().then(setProgress).catch(() => undefined);
    }, []),
  );

  return (
    <Screen>
      <Card tone="soft" style={{ marginTop: space(2) }}>
        <View style={{ flexDirection: 'row', gap: space(3) }}>
          <Ionicons name="information-circle-outline" size={20} color={c.primary} />
          <Txt variant="caption" style={{ flex: 1, lineHeight: 21 }}>
            {STEP_LITERATURE_NOTE}
          </Txt>
        </View>
      </Card>

      <Section title="The twelve steps">
        <Card padded={false}>
          <View style={{ paddingHorizontal: space(4) }}>
            {STEPS.map((step, i) => {
              const answered = progress[step.number] ?? 0;
              const complete = answered >= step.prompts.length;

              return (
                <View
                  key={step.number}
                  style={{
                    borderBottomWidth: i === STEPS.length - 1 ? 0 : 1,
                    borderBottomColor: c.border,
                  }}
                >
                  <Card
                    tone="flat"
                    padded={false}
                    style={{ borderWidth: 0, backgroundColor: 'transparent' }}
                    onPress={() =>
                      router.push({ pathname: '/stepwork/[step]', params: { step: String(step.number) } })
                    }
                  >
                    <View
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: space(3),
                        paddingVertical: space(4),
                      }}
                    >
                      <View
                        style={{
                          width: 38,
                          height: 38,
                          borderRadius: radius.pill,
                          alignItems: 'center',
                          justifyContent: 'center',
                          backgroundColor: complete
                            ? c.primary
                            : answered > 0
                              ? c.primarySoft
                              : c.surfaceAlt,
                        }}
                      >
                        {complete ? (
                          <Ionicons name="checkmark" size={19} color={c.onPrimary} />
                        ) : (
                          <Txt
                            variant="captionMedium"
                            style={{ color: answered > 0 ? c.primary : c.textFaint }}
                          >
                            {step.number}
                          </Txt>
                        )}
                      </View>

                      <View style={{ flex: 1 }}>
                        <Txt variant="bodyMedium">
                          Step {step.number} · {step.theme}
                        </Txt>
                        <Txt variant="caption" color="textMuted" style={{ marginTop: 2 }}>
                          {answered === 0
                            ? `${step.prompts.length} questions`
                            : `${answered} of ${step.prompts.length} answered`}
                        </Txt>
                      </View>

                      <Ionicons name="chevron-forward" size={18} color={c.textFaint} />
                    </View>
                  </Card>
                </View>
              );
            })}
          </View>
        </Card>
      </Section>

      <Txt variant="micro" color="textFaint" style={{ marginTop: space(6) }}>
        Your answers are saved on this phone only.
      </Txt>
    </Screen>
  );
}

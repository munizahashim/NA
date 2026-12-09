import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useNavigation, useRouter } from 'expo-router';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ScrollView, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { getStepAnswers, saveStepAnswer } from '../../src/db/journal';
import { getStep, STEP_LITERATURE_NOTE, STEPS } from '../../src/lib/content/steps';
import { radius, space } from '../../src/theme/theme';
import { useTheme } from '../../src/theme/useTheme';
import { Button } from '../../src/ui/Button';
import { Card } from '../../src/ui/Card';
import { Empty } from '../../src/ui/Section';
import { Txt } from '../../src/ui/Txt';

/**
 * One step's worksheet.
 *
 * Each prompt autosaves independently, so answering question three does not risk
 * question one. There is no "submit" — step work is never finished in one sitting
 * and a submit button would imply otherwise.
 */
export default function StepScreen() {
  const { step: stepParam } = useLocalSearchParams<{ step: string }>();
  const router = useRouter();
  const navigation = useNavigation();
  const { c } = useTheme();
  const insets = useSafeAreaInsets();

  const stepNumber = Number(stepParam);
  const step = getStep(stepNumber);

  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [loaded, setLoaded] = useState(false);

  useLayoutEffect(() => {
    navigation.setOptions({ title: step ? `Step ${step.number}` : 'Step' });
  }, [navigation, step]);

  useEffect(() => {
    if (!step) return;
    getStepAnswers(step.number)
      .then((saved) => {
        setAnswers(saved);
        setLoaded(true);
      })
      .catch(() => setLoaded(true));
  }, [step]);

  if (!step) {
    return (
      <ScrollView style={{ flex: 1, backgroundColor: c.canvas }}>
        <Empty icon="help-circle-outline" title="Step not found" body="Pick a step from the list." />
      </ScrollView>
    );
  }

  const answeredCount = step.prompts.filter((p) => (answers[p.id] ?? '').trim().length > 0).length;
  const nextStep = STEPS.find((s) => s.number === step.number + 1);

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: c.canvas }}
      contentContainerStyle={{ padding: space(4), paddingBottom: insets.bottom + space(16) }}
      keyboardDismissMode="interactive"
    >
      <Txt variant="eyebrow" color="primary" uppercase>
        Step {step.number} · {step.theme}
      </Txt>
      <Txt variant="reading" style={{ marginTop: space(3) }}>
        {step.intro}
      </Txt>

      <Card tone="soft" style={{ marginTop: space(5) }}>
        <View style={{ flexDirection: 'row', gap: space(3) }}>
          <Ionicons name="book-outline" size={18} color={c.primary} />
          <Txt variant="caption" style={{ flex: 1, lineHeight: 21 }}>
            {STEP_LITERATURE_NOTE}
          </Txt>
        </View>
      </Card>

      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(2), marginTop: space(6) }}>
        <Txt variant="micro" color="textFaint" uppercase>
          {answeredCount} of {step.prompts.length} answered
        </Txt>
        <View style={{ flex: 1, height: 4, backgroundColor: c.surfaceAlt, borderRadius: radius.pill }}>
          <View
            style={{
              width: `${(answeredCount / step.prompts.length) * 100}%`,
              height: '100%',
              backgroundColor: c.primary,
              borderRadius: radius.pill,
            }}
          />
        </View>
      </View>

      {step.prompts.map((prompt, index) => (
        <PromptField
          key={prompt.id}
          index={index + 1}
          question={prompt.question}
          hint={prompt.hint}
          initial={loaded ? (answers[prompt.id] ?? '') : ''}
          ready={loaded}
          onChange={(value) => {
            setAnswers((prev) => ({ ...prev, [prompt.id]: value }));
            void saveStepAnswer(step.number, prompt.id, value);
          }}
        />
      ))}

      {nextStep ? (
        <Button
          label={`Next: Step ${nextStep.number} · ${nextStep.theme}`}
          variant="secondary"
          style={{ marginTop: space(8) }}
          onPress={() =>
            router.replace({ pathname: '/stepwork/[step]', params: { step: String(nextStep.number) } })
          }
        />
      ) : null}

      <Txt variant="micro" color="textFaint" style={{ marginTop: space(6) }}>
        Saved automatically as you type. This phone only.
      </Txt>
    </ScrollView>
  );
}

function PromptField({
  index,
  question,
  hint,
  initial,
  ready,
  onChange,
}: {
  index: number;
  question: string;
  hint?: string;
  initial: string;
  ready: boolean;
  onChange: (value: string) => void;
}) {
  const { c } = useTheme();
  const [value, setValue] = useState(initial);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const seeded = useRef(false);

  // Seed once from storage, then never overwrite what the user is typing.
  useEffect(() => {
    if (ready && !seeded.current) {
      seeded.current = true;
      setValue(initial);
    }
  }, [ready, initial]);

  return (
    <View style={{ marginTop: space(7) }}>
      <View style={{ flexDirection: 'row', gap: space(3) }}>
        <Txt variant="captionMedium" color="primary" style={{ marginTop: 2 }}>
          {index}.
        </Txt>
        <View style={{ flex: 1 }}>
          <Txt variant="bodyMedium" style={{ lineHeight: 23 }}>
            {question}
          </Txt>
          {hint ? (
            <Txt variant="caption" color="textFaint" style={{ marginTop: space(1) }}>
              {hint}
            </Txt>
          ) : null}
        </View>
      </View>

      <TextInput
        value={value}
        onChangeText={(next) => {
          setValue(next);
          if (timer.current) clearTimeout(timer.current);
          timer.current = setTimeout(() => onChange(next), 800);
        }}
        multiline
        textAlignVertical="top"
        placeholder="Write as much or as little as you want"
        placeholderTextColor={c.textFaint}
        style={{
          marginTop: space(3),
          backgroundColor: c.surface,
          borderWidth: 1,
          borderColor: value.trim() ? c.primarySoft : c.border,
          borderRadius: radius.md,
          padding: space(4),
          minHeight: 120,
          fontSize: 16,
          lineHeight: 24,
          color: c.text,
        }}
      />
    </View>
  );
}

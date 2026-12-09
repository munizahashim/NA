import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { radius, space } from '../src/theme/theme';
import { useTheme } from '../src/theme/useTheme';
import { Button } from '../src/ui/Button';
import { Screen } from '../src/ui/Screen';
import { Txt } from '../src/ui/Txt';

/**
 * Five-senses grounding, one sense per screen.
 *
 * This is the widely-used 5-4-3-2-1 technique. Splitting it across steps rather
 * than listing all five at once is the point: someone in a panic cannot hold a
 * five-item list, and one instruction at a time is the whole reason it works.
 *
 * Nothing is recorded and there is no timer. Finishing and leaving early look the
 * same to the app.
 */

const STEPS = [
  {
    count: 5,
    sense: 'see',
    icon: 'eye-outline' as const,
    instruction: 'Name five things you can see.',
    hint: 'Out loud if you can. Ordinary things count — a door handle, a crack in the ceiling.',
  },
  {
    count: 4,
    sense: 'feel',
    icon: 'hand-left-outline' as const,
    instruction: 'Name four things you can feel.',
    hint: 'The chair against your back. Air on your hands. The floor under your feet.',
  },
  {
    count: 3,
    sense: 'hear',
    icon: 'ear-outline' as const,
    instruction: 'Name three things you can hear.',
    hint: 'Traffic, a fridge, your own breathing. Listen for the quietest one.',
  },
  {
    count: 2,
    sense: 'smell',
    icon: 'flower-outline' as const,
    instruction: 'Name two things you can smell.',
    hint: 'If you cannot find two, name two smells you like.',
  },
  {
    count: 1,
    sense: 'taste',
    icon: 'cafe-outline' as const,
    instruction: 'Name one thing you can taste.',
    hint: 'Or take a sip of water and notice it.',
  },
];

export default function GroundingScreen() {
  const router = useRouter();
  const { c } = useTheme();
  const [index, setIndex] = useState(0);
  const [done, setDone] = useState(false);

  if (done) {
    return (
      <Screen scroll={false} style={{ justifyContent: 'center' }}>
        <View style={{ alignItems: 'center' }}>
          <Ionicons name="checkmark-circle" size={56} color={c.success} />
          <Txt variant="title2" center style={{ marginTop: space(4) }}>
            You are here
          </Txt>
          <Txt variant="reading" color="textMuted" center style={{ marginTop: space(3) }}>
            That is all grounding is for — getting you back into the room. If the feeling is still
            strong, do it again, or ring someone.
          </Txt>
        </View>

        <View style={{ gap: space(3), marginTop: space(8) }}>
          <Button
            label="Do it again"
            variant="secondary"
            onPress={() => {
              setIndex(0);
              setDone(false);
            }}
          />
          <Button label="Talk to someone" icon="call-outline" onPress={() => router.replace('/support')} />
          <Button label="Close" variant="ghost" onPress={() => router.back()} />
        </View>
      </Screen>
    );
  }

  const step = STEPS[index];

  return (
    <Screen scroll={false} style={{ justifyContent: 'space-between', paddingTop: space(6) }}>
      <View>
        {/* Progress as five dots: a bar would imply a duration this has no fixed length for. */}
        <View style={{ flexDirection: 'row', gap: space(2) }}>
          {STEPS.map((s, i) => (
            <View
              key={s.sense}
              style={{
                flex: 1,
                height: 4,
                borderRadius: radius.pill,
                backgroundColor: i <= index ? c.primary : c.surfaceAlt,
              }}
            />
          ))}
        </View>
        <Txt variant="caption" color="textFaint" style={{ marginTop: space(3) }}>
          Step {index + 1} of {STEPS.length}
        </Txt>
      </View>

      <View style={{ alignItems: 'center', paddingVertical: space(6) }}>
        <View
          style={{
            width: 96,
            height: 96,
            borderRadius: radius.pill,
            backgroundColor: c.primarySoft,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Ionicons name={step.icon} size={42} color={c.primary} />
        </View>

        <Txt variant="hero" style={{ marginTop: space(5) }}>
          {step.count}
        </Txt>
        <Txt variant="title2" center style={{ marginTop: space(2) }}>
          {step.instruction}
        </Txt>
        <Txt variant="reading" color="textMuted" center style={{ marginTop: space(4) }}>
          {step.hint}
        </Txt>
      </View>

      <View style={{ gap: space(3) }}>
        <Button
          label={index === STEPS.length - 1 ? 'Done' : 'Next'}
          size="lg"
          onPress={() => {
            void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            if (index === STEPS.length - 1) setDone(true);
            else setIndex((i) => i + 1);
          }}
        />
        {index > 0 ? (
          <Pressable onPress={() => setIndex((i) => i - 1)} style={{ alignItems: 'center', padding: space(2) }}>
            <Txt variant="caption" color="textMuted">
              Back
            </Txt>
          </Pressable>
        ) : null}
      </View>
    </Screen>
  );
}

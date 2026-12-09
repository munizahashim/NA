import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useRouter } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Linking, Pressable, View } from 'react-native';

import { listSupportContacts, upsertCheckIn, type SupportContact } from '../src/db/journal';
import { dialable } from '../src/lib/content/helplines';
import { toISO, todayCivil } from '../src/lib/civilDate';
import { radius, space } from '../src/theme/theme';
import { useTheme } from '../src/theme/useTheme';
import { Button } from '../src/ui/Button';
import { Screen } from '../src/ui/Screen';
import { Txt } from '../src/ui/Txt';

/**
 * Urge surfing.
 *
 * The premise, which is stated plainly to the user rather than implied: a craving
 * is a wave with a peak and an end, and the job is not to defeat it but to still
 * be here when it passes. Most peak within about 15–20 minutes.
 *
 * Design decisions that matter here:
 *   - The timer counts UP, not down. A countdown invites "only 4 minutes left of
 *     being able to bear this"; counting up reads as accumulated ground held.
 *   - There is always a way out to a human. A timer alone is not a plan.
 *   - Nothing flashes, nothing is red, and there is no failure state. Leaving
 *     early is not recorded as a loss.
 */

const PROMPTS: Array<{ atSecond: number; text: string }> = [
  { atSecond: 0, text: 'You are here. That is the whole task for the next few minutes.' },
  { atSecond: 30, text: 'Put your feet flat on the floor. Notice the weight of them.' },
  { atSecond: 75, text: 'Where do you feel the craving in your body? Chest, stomach, hands, jaw?' },
  { atSecond: 130, text: 'Do not push it away. Just watch it, the way you would watch weather.' },
  { atSecond: 190, text: 'Has it changed at all since you started? Stronger, weaker, moved?' },
  { atSecond: 260, text: 'Breathe out for longer than you breathe in. Four in, six out.' },
  { atSecond: 340, text: 'Nothing has to be decided right now. You are only waiting.' },
  { atSecond: 430, text: 'This is the part that counts. Not willpower — just time passing.' },
  { atSecond: 540, text: 'If it has started to ease, notice that. It proves the thing passes.' },
  { atSecond: 660, text: 'Ten minutes. You have done the hard part of this before.' },
  { atSecond: 800, text: 'Consider ringing someone now, while you are on the other side of it.' },
  { atSecond: 900, text: 'Fifteen minutes. Most cravings have peaked and started down by here.' },
];

export default function UrgeScreen() {
  const router = useRouter();
  const { c } = useTheme();

  const [seconds, setSeconds] = useState(0);
  const [running, setRunning] = useState(true);
  const [contacts, setContacts] = useState<SupportContact[]>([]);
  const started = useRef(Date.now());

  useEffect(() => {
    listSupportContacts().then(setContacts).catch(() => undefined);
  }, []);

  // Derive elapsed time from a wall-clock start rather than counting ticks, so
  // backgrounding the app does not lose time the user actually sat through.
  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => {
      setSeconds(Math.floor((Date.now() - started.current) / 1000));
    }, 500);
    return () => clearInterval(id);
  }, [running]);

  // A single gentle pulse at each new prompt, so the phone can stay face-down.
  const prompt = useMemo(() => {
    let current = PROMPTS[0];
    for (const p of PROMPTS) if (seconds >= p.atSecond) current = p;
    return current;
  }, [seconds]);

  const lastPrompt = useRef(prompt.atSecond);
  useEffect(() => {
    if (prompt.atSecond !== lastPrompt.current) {
      lastPrompt.current = prompt.atSecond;
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Soft);
    }
  }, [prompt.atSecond]);

  const sponsor = contacts.find((k) => k.role === 'sponsor') ?? contacts[0];
  const minutes = Math.floor(seconds / 60);

  return (
    <Screen scroll={false} style={{ justifyContent: 'space-between', paddingTop: space(6) }}>
      <View>
        <Txt variant="eyebrow" color="textFaint" uppercase>
          Riding it out
        </Txt>

        <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: space(2), marginTop: space(3) }}>
          <Txt variant="hero">{minutes}</Txt>
          <Txt variant="title3" color="textMuted">
            min {String(seconds % 60).padStart(2, '0')}s
          </Txt>
        </View>

        <Txt variant="caption" color="textMuted" style={{ marginTop: space(2) }}>
          Counting up, not down. Every second is ground you are holding.
        </Txt>
      </View>

      {/* The prompt is the centre of the screen — largest text, most room. */}
      <View style={{ paddingVertical: space(8) }}>
        <View
          style={{
            backgroundColor: c.primarySoft,
            borderRadius: radius.xl,
            padding: space(6),
            minHeight: 190,
            justifyContent: 'center',
          }}
        >
          <Txt variant="title3" style={{ lineHeight: 30, color: c.text }}>
            {prompt.text}
          </Txt>
        </View>

        <Pressable
          onPress={() => setRunning((r) => !r)}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'center',
            gap: space(2),
            marginTop: space(4),
          }}
        >
          <Ionicons name={running ? 'pause' : 'play'} size={16} color={c.textMuted} />
          <Txt variant="caption" color="textMuted">
            {running ? 'Pause' : 'Resume'}
          </Txt>
        </Pressable>
      </View>

      <View style={{ gap: space(3) }}>
        {sponsor ? (
          <Button
            label={`Call ${sponsor.name}`}
            icon="call"
            size="lg"
            onPress={() =>
              Linking.openURL(`tel:${dialable(sponsor.phone)}`).catch(() =>
                Alert.alert('Could not start the call'),
              )
            }
          />
        ) : (
          <Button
            label="Find someone to call"
            icon="people-outline"
            size="lg"
            onPress={() => router.replace('/support')}
          />
        )}

        <Button
          label="Find a meeting right now"
          variant="secondary"
          icon="location-outline"
          onPress={() => router.replace('/meetings')}
        />

        <Button
          label="I'm through it"
          variant="ghost"
          onPress={async () => {
            // Recorded as a craving on today's check-in, not as a pass/fail. The
            // point is the data, and that having used the tool is neutral.
            await upsertCheckIn({
              day: toISO(todayCivil()),
              mood: null,
              craving: 3,
              gratitude: null,
              note: `Rode out a craving for ${minutes} min ${seconds % 60}s.`,
            }).catch(() => undefined);
            router.back();
          }}
        />
      </View>
    </Screen>
  );
}

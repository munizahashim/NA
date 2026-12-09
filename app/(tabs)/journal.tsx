import { Ionicons } from '@expo/vector-icons';
import * as LocalAuthentication from 'expo-local-authentication';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';

import { listJournalEntries, recentCheckIns, stepProgress, type JournalEntry } from '../../src/db/journal';
import { formatMedium, fromISO } from '../../src/lib/civilDate';
import { STEPS } from '../../src/lib/content/steps';
import { useApp } from '../../src/store/AppProvider';
import { radius, space } from '../../src/theme/theme';
import { useTheme } from '../../src/theme/useTheme';
import { Button } from '../../src/ui/Button';
import { Card } from '../../src/ui/Card';
import { Screen } from '../../src/ui/Screen';
import { Empty, ListRow, Section } from '../../src/ui/Section';
import { Txt } from '../../src/ui/Txt';

/**
 * Journal.
 *
 * Optionally gated behind device biometrics. That gate is honest about what it is:
 * it stops someone picking up your unlocked phone and reading this. It is not
 * encryption, and Settings says so — see docs/PRIVACY.md.
 */
export default function JournalScreen() {
  const router = useRouter();
  const { c } = useTheme();
  const { settings } = useApp();

  const [unlocked, setUnlocked] = useState(!settings.lockJournal);
  const [entries, setEntries] = useState<JournalEntry[]>([]);
  const [query, setQuery] = useState('');
  const [steps, setSteps] = useState<Record<number, number>>({});
  const [moodTrend, setMoodTrend] = useState<Array<number | null>>([]);

  const unlock = useCallback(async () => {
    const supported = await LocalAuthentication.hasHardwareAsync();
    const enrolled = await LocalAuthentication.isEnrolledAsync();

    // If the device has no biometrics or passcode set up, do not lock the user
    // out of their own journal — there would be no way back in.
    if (!supported || !enrolled) {
      setUnlocked(true);
      return;
    }

    const result = await LocalAuthentication.authenticateAsync({
      promptMessage: 'Unlock your journal',
      fallbackLabel: 'Use passcode',
    });
    if (result.success) setUnlocked(true);
  }, []);

  useEffect(() => {
    if (settings.lockJournal && !unlocked) void unlock();
  }, [settings.lockJournal, unlocked, unlock]);

  useFocusEffect(
    useCallback(() => {
      if (!unlocked) return;
      let cancelled = false;
      (async () => {
        const [list, progress, checkIns] = await Promise.all([
          listJournalEntries(query),
          stepProgress(),
          recentCheckIns(14),
        ]);
        if (cancelled) return;
        setEntries(list);
        setSteps(progress);
        setMoodTrend(checkIns.reverse().map((ci) => ci.mood));
      })().catch(() => undefined);
      return () => {
        cancelled = true;
      };
    }, [unlocked, query]),
  );

  if (!unlocked) {
    return (
      <Screen scroll={false} style={{ justifyContent: 'center' }}>
        <View style={{ alignItems: 'center' }}>
          <Ionicons name="lock-closed-outline" size={44} color={c.textFaint} />
          <Txt variant="title3" center style={{ marginTop: space(4) }}>
            Journal locked
          </Txt>
          <Txt variant="caption" color="textMuted" center style={{ marginTop: space(2) }}>
            Unlock with Face ID or your passcode.
          </Txt>
          <Button label="Unlock" onPress={unlock} style={{ marginTop: space(6) }} full={false} />
        </View>
      </Screen>
    );
  }

  const stepsStarted = Object.keys(steps).length;

  return (
    <Screen>
      {/* -------------------------------------------------------------- writing */}
      <Button
        label="New entry"
        icon="create-outline"
        size="lg"
        style={{ marginTop: space(2) }}
        onPress={() => router.push('/journal/entry')}
      />

      {/* ------------------------------------------------------------ step work */}
      <Section title="Step work" action="Open" onAction={() => router.push('/stepwork')}>
        <Card onPress={() => router.push('/stepwork')}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(3) }}>
            <Ionicons name="footsteps-outline" size={22} color={c.primary} />
            <View style={{ flex: 1 }}>
              <Txt variant="bodyMedium">
                {stepsStarted === 0 ? 'Not started' : `${stepsStarted} of ${STEPS.length} steps started`}
              </Txt>
              <Txt variant="caption" color="textMuted" style={{ marginTop: 2 }}>
                Written prompts for each step, alongside your own literature
              </Txt>
            </View>
            <Ionicons name="chevron-forward" size={18} color={c.textFaint} />
          </View>

          <View style={{ flexDirection: 'row', gap: space(1), marginTop: space(4) }}>
            {STEPS.map((s) => (
              <View
                key={s.number}
                style={{
                  flex: 1,
                  height: 5,
                  borderRadius: radius.pill,
                  backgroundColor: steps[s.number] ? c.primary : c.surfaceAlt,
                }}
              />
            ))}
          </View>
        </Card>
      </Section>

      {/* ----------------------------------------------------------- mood trend */}
      {moodTrend.filter((m) => m !== null).length >= 3 ? (
        <Section title="Last two weeks">
          <Card>
            <MoodSparkline values={moodTrend} />
            <Txt variant="caption" color="textMuted" style={{ marginTop: space(3) }}>
              Your daily mood, oldest to newest. Gaps are days you did not check in.
            </Txt>
          </Card>
        </Section>
      ) : null}

      {/* --------------------------------------------------------------- search */}
      <Section title={`Entries${entries.length ? ` (${entries.length})` : ''}`}>
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: space(2),
            backgroundColor: c.surface,
            borderWidth: 1,
            borderColor: c.border,
            borderRadius: radius.pill,
            paddingHorizontal: space(4),
            height: 44,
            marginBottom: space(3),
          }}
        >
          <Ionicons name="search" size={16} color={c.textFaint} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Search your entries"
            placeholderTextColor={c.textFaint}
            style={{ flex: 1, color: c.text, fontSize: 15 }}
          />
          {query.length > 0 ? (
            <Pressable onPress={() => setQuery('')} hitSlop={8}>
              <Ionicons name="close-circle" size={16} color={c.textFaint} />
            </Pressable>
          ) : null}
        </View>

        {entries.length === 0 ? (
          <Empty
            icon="book-outline"
            title={query ? 'Nothing matched' : 'No entries yet'}
            body={
              query
                ? 'Try a different word.'
                : 'Writing things down gets them out of your head where they loop. Nobody else sees this.'
            }
          />
        ) : (
          <Card padded={false}>
            <View style={{ paddingHorizontal: space(4) }}>
              {entries.map((entry, i) => (
                <ListRow
                  key={entry.id}
                  title={entry.title ?? firstLine(entry.body)}
                  subtitle={`${formatMedium(fromISO(entry.day) ?? { y: 1970, m: 1, d: 1 })}${
                    entry.tags.length ? ` · ${entry.tags.join(', ')}` : ''
                  }`}
                  onPress={() =>
                    router.push({ pathname: '/journal/entry', params: { id: entry.id } })
                  }
                  last={i === entries.length - 1}
                />
              ))}
            </View>
          </Card>
        )}
      </Section>

      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(2), marginTop: space(6) }}>
        <Ionicons name="phone-portrait-outline" size={14} color={c.textFaint} />
        <Txt variant="micro" color="textFaint" style={{ flex: 1 }}>
          Everything here stays on this phone. There is no account and nothing is uploaded.
        </Txt>
      </View>
    </Screen>
  );
}

/**
 * Tiny mood chart drawn with plain views — no charting dependency for five
 * columns of data. Height encodes 1..5; a missing day is a faint stub so gaps
 * read as "did not check in" rather than "mood was zero".
 */
function MoodSparkline({ values }: { values: Array<number | null> }) {
  const { c } = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: space(1), height: 64 }}>
      {values.map((value, i) => (
        <View
          key={i}
          style={{
            flex: 1,
            height: value === null ? 4 : `${(value / 5) * 100}%`,
            minHeight: 4,
            borderRadius: 3,
            backgroundColor: value === null ? c.surfaceAlt : value <= 2 ? c.gold : c.primary,
          }}
        />
      ))}
    </View>
  );
}

function firstLine(body: string): string {
  const line = body.split('\n').find((l) => l.trim().length > 0) ?? 'Untitled';
  return line.length > 60 ? `${line.slice(0, 60)}…` : line;
}

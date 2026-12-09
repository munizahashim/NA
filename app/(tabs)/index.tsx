import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, View } from 'react-native';

import { getCheckIn, upsertCheckIn, type CheckIn } from '../../src/db/journal';
import { attendanceCount, listFavourites } from '../../src/db/meetings';
import { formatLong, toISO, weekdayOf } from '../../src/lib/civilDate';
import { formatMinute, WEEKDAY_NAMES, type Meeting } from '../../src/lib/bmlt/types';
import { reflectionFor } from '../../src/lib/content/reflections';
import { useApp } from '../../src/store/AppProvider';
import { radius, space } from '../../src/theme/theme';
import { useTheme } from '../../src/theme/useTheme';
import { Button } from '../../src/ui/Button';
import { Card } from '../../src/ui/Card';
import { CleanTimeHero } from '../../src/ui/CleanTimeHero';
import { Pill } from '../../src/ui/Pill';
import { Screen } from '../../src/ui/Screen';
import { Section } from '../../src/ui/Section';
import { Txt } from '../../src/ui/Txt';

/**
 * Today.
 *
 * Order is deliberate: the number, anything being celebrated, then one small
 * action (check in), then something to read, then what is on today. A person
 * having a bad morning should get value from the top third of this screen without
 * scrolling or tapping.
 */
export default function TodayScreen() {
  const router = useRouter();
  const { c } = useTheme();
  const { cleanTime, today, streak, refreshStreak } = useApp();

  const [checkIn, setCheckIn] = useState<CheckIn | null>(null);
  const [favourites, setFavourites] = useState<Meeting[]>([]);
  const [meetingsAttended, setMeetingsAttended] = useState(0);

  const dayISO = toISO(today);

  useFocusEffect(
    useCallback(() => {
      let cancelled = false;
      (async () => {
        const [ci, favs, attended] = await Promise.all([
          getCheckIn(dayISO),
          listFavourites(),
          attendanceCount(),
        ]);
        if (cancelled) return;
        setCheckIn(ci);
        setFavourites(favs);
        setMeetingsAttended(attended);
      })().catch(() => undefined);
      return () => {
        cancelled = true;
      };
    }, [dayISO]),
  );

  const reflection = reflectionFor(today);
  const todayWeekday = weekdayOf(today);
  const todaysFavourites = favourites
    .filter((m) => m.weekday === todayWeekday)
    .sort((a, b) => a.startMinute - b.startMinute);

  return (
    <Screen>
      <View style={{ paddingTop: space(2), paddingBottom: space(4) }}>
        <Txt variant="caption" color="textMuted">
          {formatLong(today)}
        </Txt>
      </View>

      {cleanTime ? (
        <Pressable onPress={() => router.push('/milestones')}>
          <CleanTimeHero cleanTime={cleanTime} />
        </Pressable>
      ) : (
        <Card tone="soft">
          <Txt variant="title3">Set your clean date</Txt>
          <Txt variant="caption" color="textMuted" style={{ marginTop: space(2) }}>
            The count starts on the day itself, so day one is the date you pick.
          </Txt>
          <Button
            label="Set clean date"
            onPress={() => router.push('/settings')}
            style={{ marginTop: space(4) }}
          />
        </Card>
      )}

      {cleanTime?.justReached ? (
        <Card tone="flat" style={{ marginTop: space(3), borderColor: c.gold, backgroundColor: c.goldSoft }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(2) }}>
            <Ionicons name="ribbon" size={20} color={c.gold} />
            <Txt variant="bodyMedium" style={{ color: c.gold }}>
              {cleanTime.justReached.milestone.label} — today
            </Txt>
          </View>
          <Txt variant="reading" style={{ marginTop: space(2) }}>
            {cleanTime.justReached.milestone.note}
          </Txt>
          {cleanTime.justReached.milestone.color ? (
            <Txt variant="caption" color="textMuted" style={{ marginTop: space(2) }}>
              Traditionally the {cleanTime.justReached.milestone.color.toLowerCase()} keytag.
            </Txt>
          ) : null}
        </Card>
      ) : null}

      {/* ------------------------------------------------------------ check-in */}
      <Section title="Daily check-in">
        <Card>
          {checkIn ? (
            <>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(2) }}>
                <Ionicons name="checkmark-circle" size={20} color={c.success} />
                <Txt variant="bodyMedium">Checked in today</Txt>
              </View>
              <View style={{ flexDirection: 'row', gap: space(2), marginTop: space(3), flexWrap: 'wrap' }}>
                {checkIn.mood !== null ? <Pill label={`Mood ${checkIn.mood}/5`} tone="primary" /> : null}
                {checkIn.craving !== null ? (
                  <Pill
                    label={`Craving ${checkIn.craving}/4`}
                    tone={checkIn.craving >= 3 ? 'danger' : 'neutral'}
                  />
                ) : null}
                {streak > 1 ? <Pill label={`${streak}-day streak`} tone="gold" /> : null}
              </View>
              {checkIn.gratitude ? (
                <Txt variant="reading" style={{ marginTop: space(3) }}>
                  “{checkIn.gratitude}”
                </Txt>
              ) : null}
            </>
          ) : (
            <QuickCheckIn
              dayISO={dayISO}
              onDone={async () => {
                setCheckIn(await getCheckIn(dayISO));
                await refreshStreak();
              }}
            />
          )}
        </Card>
      </Section>

      {/* ---------------------------------------------------------- reflection */}
      <Section title="Today's reflection">
        <Card>
          <Txt variant="title3">{reflection.title}</Txt>
          <Txt variant="reading" color="textMuted" style={{ marginTop: space(3) }}>
            {reflection.body}
          </Txt>
          <View
            style={{
              borderLeftWidth: 3,
              borderLeftColor: c.primary,
              paddingLeft: space(3),
              marginTop: space(4),
            }}
          >
            <Txt variant="bodyMedium" color="primary">
              {reflection.closing}
            </Txt>
          </View>
        </Card>
      </Section>

      {/* ------------------------------------------------------------ meetings */}
      <Section
        title={`Your meetings on ${WEEKDAY_NAMES[todayWeekday]}`}
        action="Find more"
        onAction={() => router.push('/meetings')}
      >
        {todaysFavourites.length > 0 ? (
          <Card padded={false}>
            <View style={{ paddingHorizontal: space(4) }}>
              {todaysFavourites.map((m, i) => (
                <Pressable
                  key={m.key}
                  onPress={() => router.push({ pathname: '/meeting/[key]', params: { key: m.key } })}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: space(3),
                    paddingVertical: space(3.5),
                    borderBottomWidth: i === todaysFavourites.length - 1 ? 0 : 1,
                    borderBottomColor: c.border,
                  }}
                >
                  <Txt variant="captionMedium" color="primary" style={{ width: 72 }}>
                    {formatMinute(m.startMinute)}
                  </Txt>
                  <View style={{ flex: 1 }}>
                    <Txt variant="bodyMedium" numberOfLines={1}>
                      {m.name}
                    </Txt>
                    <Txt variant="caption" color="textMuted" numberOfLines={1}>
                      {m.venue === 'virtual' ? 'Online' : (m.locationName ?? m.city ?? '')}
                    </Txt>
                  </View>
                  <Ionicons name="chevron-forward" size={16} color={c.textFaint} />
                </Pressable>
              ))}
            </View>
          </Card>
        ) : (
          <Card>
            <Txt variant="body" color="textMuted">
              {favourites.length === 0
                ? 'Save meetings you go to and they will show up here on the day.'
                : 'None of your saved meetings fall on today.'}
            </Txt>
            <Button
              label="Find a meeting"
              variant="secondary"
              icon="search"
              onPress={() => router.push('/meetings')}
              style={{ marginTop: space(4) }}
            />
          </Card>
        )}
      </Section>

      {/* --------------------------------------------------------------- stats */}
      <Section title="Your record">
        <View style={{ flexDirection: 'row', gap: space(3) }}>
          <Stat label="Check-in streak" value={streak} unit={streak === 1 ? 'day' : 'days'} />
          <Stat label="Meetings logged" value={meetingsAttended} unit="" />
          <Stat label="Saved meetings" value={favourites.length} unit="" />
        </View>
      </Section>

      <View style={{ marginTop: space(6) }}>
        <Button
          label="Step work"
          variant="secondary"
          icon="footsteps-outline"
          onPress={() => router.push('/stepwork')}
        />
      </View>
    </Screen>
  );
}

function Stat({ label, value, unit }: { label: string; value: number; unit: string }) {
  const { c } = useTheme();
  return (
    <View
      style={{
        flex: 1,
        backgroundColor: c.surface,
        borderRadius: radius.md,
        borderWidth: 1,
        borderColor: c.border,
        padding: space(3.5),
      }}
    >
      <Txt variant="title2">{value}</Txt>
      {unit ? (
        <Txt variant="micro" color="textFaint">
          {unit.toUpperCase()}
        </Txt>
      ) : null}
      <Txt variant="caption" color="textMuted" style={{ marginTop: space(1) }}>
        {label}
      </Txt>
    </View>
  );
}

/**
 * Two taps to check in: how today feels, how strong the craving is.
 *
 * Kept this short on purpose. A long form is a form that gets skipped, and the
 * streak is worth more than the detail.
 */
function QuickCheckIn({ dayISO, onDone }: { dayISO: string; onDone: () => Promise<void> }) {
  const { c } = useTheme();
  const [mood, setMood] = useState<number | null>(null);
  const [craving, setCraving] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);

  return (
    <>
      <Txt variant="bodyMedium">How is today going?</Txt>
      <View style={{ flexDirection: 'row', gap: space(2), marginTop: space(3) }}>
        {[1, 2, 3, 4, 5].map((n) => (
          <Pressable
            key={n}
            accessibilityRole="radio"
            accessibilityState={{ selected: mood === n }}
            accessibilityLabel={`Mood ${n} of 5`}
            onPress={() => setMood(n)}
            style={{
              flex: 1,
              height: 46,
              borderRadius: radius.md,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: mood === n ? c.primary : c.surfaceAlt,
            }}
          >
            <Txt variant="bodyMedium" style={{ color: mood === n ? c.onPrimary : c.textMuted }}>
              {n}
            </Txt>
          </Pressable>
        ))}
      </View>

      <Txt variant="bodyMedium" style={{ marginTop: space(5) }}>
        Any cravings?
      </Txt>
      <View style={{ flexDirection: 'row', gap: space(2), marginTop: space(3) }}>
        {[
          { n: 0, label: 'None' },
          { n: 1, label: 'Mild' },
          { n: 2, label: 'Some' },
          { n: 3, label: 'Strong' },
          { n: 4, label: 'Severe' },
        ].map((opt) => (
          <Pressable
            key={opt.n}
            accessibilityRole="radio"
            accessibilityState={{ selected: craving === opt.n }}
            onPress={() => setCraving(opt.n)}
            style={{
              flex: 1,
              height: 46,
              borderRadius: radius.md,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor:
                craving === opt.n ? (opt.n >= 3 ? c.danger : c.primary) : c.surfaceAlt,
            }}
          >
            <Txt
              variant="micro"
              style={{ color: craving === opt.n ? '#FFFFFF' : c.textMuted }}
            >
              {opt.label}
            </Txt>
          </Pressable>
        ))}
      </View>

      <Button
        label="Check in"
        loading={saving}
        disabled={mood === null && craving === null}
        style={{ marginTop: space(5) }}
        onPress={async () => {
          setSaving(true);
          try {
            await upsertCheckIn({ day: dayISO, mood, craving, gratitude: null, note: null });
            await onDone();
          } finally {
            setSaving(false);
          }
        }}
      />
    </>
  );
}


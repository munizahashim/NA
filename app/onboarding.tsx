import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { AFFILIATION_DISCLAIMER, APP_NAME, APP_TAGLINE } from '../src/constants/app';
import { breakdownAddsDetail, cleanTimeFrom } from '../src/lib/cleanTime';
import { toISO, todayCivil, type Civil } from '../src/lib/civilDate';
import { useApp } from '../src/store/AppProvider';
import { radius, space } from '../src/theme/theme';
import { useTheme } from '../src/theme/useTheme';
import { Button } from '../src/ui/Button';
import { Card } from '../src/ui/Card';
import { DatePicker } from '../src/ui/DatePicker';
import { Screen } from '../src/ui/Screen';
import { Txt } from '../src/ui/Txt';

/**
 * Onboarding: three screens, no account, nothing optional made to feel required.
 *
 * The clean date can be skipped. Someone downloading this on day zero may not
 * have one yet, and being blocked at the door by a form is a good way to lose
 * them.
 */
type Stage = 'welcome' | 'date' | 'privacy';

export default function OnboardingScreen() {
  const router = useRouter();
  const { c } = useTheme();
  const { update } = useApp();

  const [stage, setStage] = useState<Stage>('welcome');
  const [date, setDate] = useState<Civil>(todayCivil());
  /**
   * False when the user skipped the date step. Without this, skipping would
   * silently save today as their clean date — a wrong number is worse than none.
   */
  const [dateChosen, setDateChosen] = useState(false);
  const [saving, setSaving] = useState(false);

  const finish = async (withDate: boolean) => {
    setSaving(true);
    try {
      // Goes through the store, not `setCleanDate`, so the provider's state
      // updates too. Writing straight to the database leaves every screen still
      // believing no clean date is set until the next launch.
      if (withDate) await update('cleanDate', toISO(date));
      await update('onboarded', true);
      router.replace('/(tabs)');
    } finally {
      setSaving(false);
    }
  };

  if (stage === 'welcome') {
    return (
      <Screen scroll={false} style={{ justifyContent: 'space-between', paddingTop: space(16) }}>
        <View>
          <View
            style={{
              width: 60,
              height: 60,
              borderRadius: radius.lg,
              backgroundColor: c.deep,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Ionicons name="compass" size={30} color="#FFFFFF" />
          </View>

          <Txt variant="title1" style={{ marginTop: space(6) }}>
            {APP_NAME}
          </Txt>
          <Txt variant="reading" color="textMuted" style={{ marginTop: space(2) }}>
            {APP_TAGLINE}
          </Txt>

          <View style={{ marginTop: space(9), gap: space(5) }}>
            <Feature
              icon="calendar-outline"
              title="Clean time that is actually right"
              body="Counted in calendar days, so it does not drift when the clocks change or you fly somewhere."
            />
            <Feature
              icon="location-outline"
              title="Meetings you can find offline"
              body="Searches the real regional directories, then keeps the results for when you have no signal."
            />
            <Feature
              icon="lock-closed-outline"
              title="Private by default"
              body="No account. Nothing uploaded. Your journal and step work stay on this phone."
            />
          </View>
        </View>

        <Button label="Get started" size="lg" onPress={() => setStage('date')} />
      </Screen>
    );
  }

  if (stage === 'date') {
    const preview = cleanTimeFrom(date);
    return (
      <Screen>
        <Txt variant="title2" style={{ marginTop: space(8) }}>
          When did you last use?
        </Txt>
        <Txt variant="body" color="textMuted" style={{ marginTop: space(2) }}>
          The day itself counts as day one. You can change this later, and you can skip it for now.
        </Txt>

        <Card style={{ marginTop: space(6) }}>
          <DatePicker value={date} onChange={setDate} />
        </Card>

        <Card tone="soft" style={{ marginTop: space(4) }}>
          <Txt variant="caption" color="textMuted">
            That puts you at
          </Txt>
          <Txt variant="title2" style={{ marginTop: space(1) }}>
            {preview.days.toLocaleString()} {preview.days === 1 ? 'day' : 'days'}
          </Txt>
          {breakdownAddsDetail(preview) ? (
            <Txt variant="caption" color="textMuted">
              {preview.breakdown}
            </Txt>
          ) : null}
        </Card>

        <View style={{ marginTop: space(6), gap: space(3) }}>
          <Button
            label="Continue"
            size="lg"
            onPress={() => {
              setDateChosen(true);
              setStage('privacy');
            }}
          />
          <Button
            label="Skip for now"
            variant="ghost"
            onPress={() => {
              setDateChosen(false);
              setStage('privacy');
            }}
          />
        </View>
      </Screen>
    );
  }

  return (
    <Screen>
      <Txt variant="title2" style={{ marginTop: space(8) }}>
        Before you start
      </Txt>

      <Card style={{ marginTop: space(6) }}>
        <View style={{ flexDirection: 'row', gap: space(3) }}>
          <Ionicons name="information-circle-outline" size={20} color={c.primary} />
          <Txt variant="caption" style={{ flex: 1, lineHeight: 21 }}>
            {AFFILIATION_DISCLAIMER}
          </Txt>
        </View>
      </Card>

      <Card style={{ marginTop: space(4) }}>
        <Txt variant="bodyMedium">What stays on this phone</Txt>
        <Txt variant="caption" color="textMuted" style={{ marginTop: space(2), lineHeight: 21 }}>
          Your clean date, journal, step work, check-ins and support contacts. There is no account and
          no server of ours. Turning on the journal lock in Settings adds Face ID on top.
        </Txt>
      </Card>

      <Card style={{ marginTop: space(4) }}>
        <Txt variant="bodyMedium">What leaves this phone</Txt>
        <Txt variant="caption" color="textMuted" style={{ marginTop: space(2), lineHeight: 21 }}>
          Only meeting searches. Your coordinates are sent to the public meeting directory for your
          region so it can return nearby meetings. Nothing else, and nothing about you.
        </Txt>
      </Card>

      <Card tone="flat" style={{ marginTop: space(4), borderColor: c.danger }}>
        <View style={{ flexDirection: 'row', gap: space(3) }}>
          <Ionicons name="alert-circle-outline" size={20} color={c.danger} />
          <Txt variant="caption" style={{ flex: 1, lineHeight: 21 }}>
            This app is not medical care and not a crisis service. If you are in danger, use the
            helplines on the Support tab or your local emergency number.
          </Txt>
        </View>
      </Card>

      <Button
        label="Start"
        size="lg"
        loading={saving}
        style={{ marginTop: space(7) }}
        onPress={() => finish(dateChosen)}
      />
    </Screen>
  );
}

function Feature({
  icon,
  title,
  body,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  body: string;
}) {
  const { c } = useTheme();
  return (
    <View style={{ flexDirection: 'row', gap: space(4) }}>
      <Ionicons name={icon} size={22} color={c.primary} style={{ marginTop: 2 }} />
      <View style={{ flex: 1 }}>
        <Txt variant="bodyMedium">{title}</Txt>
        <Txt variant="caption" color="textMuted" style={{ marginTop: space(1), lineHeight: 20 }}>
          {body}
        </Txt>
      </View>
    </View>
  );
}

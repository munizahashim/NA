import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useState } from 'react';
import { Alert, Modal, Pressable, ScrollView, Switch, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { eraseAllUserData } from '../src/db';
import { pruneMeetingCache } from '../src/db/meetings';
import { AFFILIATION_DISCLAIMER, APP_NAME, LITERATURE_NOTE } from '../src/constants/app';
import { formatLong, fromISO, toISO, todayCivil, type Civil } from '../src/lib/civilDate';
import { useApp } from '../src/store/AppProvider';
import { radius, space } from '../src/theme/theme';
import { useTheme } from '../src/theme/useTheme';
import { Button } from '../src/ui/Button';
import { Card } from '../src/ui/Card';
import { DatePicker } from '../src/ui/DatePicker';
import { Chip } from '../src/ui/Pill';
import { Screen } from '../src/ui/Screen';
import { ListRow, Section } from '../src/ui/Section';
import { Txt } from '../src/ui/Txt';

export default function SettingsScreen() {
  const router = useRouter();
  const { c } = useTheme();
  const { settings, cleanTime, update } = useApp();

  const [datePicker, setDatePicker] = useState(false);
  const [draftDate, setDraftDate] = useState<Civil>(
    settings.cleanDate ? (fromISO(settings.cleanDate) ?? todayCivil()) : todayCivil(),
  );

  return (
    <Screen>
      {/* ----------------------------------------------------------- clean date */}
      <Section title="Clean time">
        <Card padded={false}>
          <View style={{ paddingHorizontal: space(4) }}>
            <ListRow
              icon="calendar-outline"
              title="Clean date"
              subtitle={
                cleanTime
                  ? `${formatLong(cleanTime.start)} · day ${cleanTime.days.toLocaleString()}`
                  : 'Not set'
              }
              onPress={() => {
                setDraftDate(settings.cleanDate ? (fromISO(settings.cleanDate) ?? todayCivil()) : todayCivil());
                setDatePicker(true);
              }}
            />
            <ListRow
              icon="ribbon-outline"
              title="Milestones"
              subtitle="Every milestone and the date it lands on"
              onPress={() => router.push('/milestones')}
              last
            />
          </View>
        </Card>

        {cleanTime ? (
          <Card tone="soft" style={{ marginTop: space(3) }}>
            <Txt variant="caption" color="textMuted" style={{ lineHeight: 20 }}>
              Your count is worked out from calendar dates, not elapsed hours, so it will not drift by
              a day when the clocks change or you cross a timezone. Day one is the clean date itself.
            </Txt>
          </Card>
        ) : null}
      </Section>

      {/* ------------------------------------------------------------- meetings */}
      <Section title="Meeting search">
        <Card>
          <Txt variant="captionMedium">Distance units</Txt>
          <View style={{ flexDirection: 'row', gap: space(2), marginTop: space(3) }}>
            <Chip label="Miles" selected={settings.units === 'mi'} onPress={() => update('units', 'mi')} />
            <Chip label="Kilometres" selected={settings.units === 'km'} onPress={() => update('units', 'km')} />
          </View>

          <Txt variant="captionMedium" style={{ marginTop: space(6) }}>
            Search radius
          </Txt>
          <View style={{ flexDirection: 'row', gap: space(2), marginTop: space(3), flexWrap: 'wrap' }}>
            {[5, 10, 15, 25, 50].map((r) => (
              <Chip
                key={r}
                label={`${r} ${settings.units}`}
                selected={settings.searchRadius === r}
                onPress={() => update('searchRadius', r)}
              />
            ))}
          </View>
          <Txt variant="caption" color="textFaint" style={{ marginTop: space(3) }}>
            A wider radius finds more meetings but takes longer and returns places you may not
            realistically get to.
          </Txt>
        </Card>
      </Section>

      {/* -------------------------------------------------------------- privacy */}
      <Section title="Privacy">
        <Card padded={false}>
          <View style={{ paddingHorizontal: space(4) }}>
            <ListRow
              icon="finger-print-outline"
              title="Lock the journal"
              subtitle="Require Face ID or your passcode to open it"
              trailing={
                <Switch
                  value={settings.lockJournal}
                  onValueChange={(v) => update('lockJournal', v)}
                  trackColor={{ true: c.primary, false: c.borderStrong }}
                />
              }
              last
            />
          </View>
        </Card>

        <Card style={{ marginTop: space(3) }}>
          <Txt variant="bodyMedium">What this does and does not do</Txt>
          <Txt variant="caption" color="textMuted" style={{ marginTop: space(2), lineHeight: 20 }}>
            The lock stops someone picking up your unlocked phone and reading your journal. It is not
            encryption: the text sits in the app's database, which is protected by your device's own
            disk encryption and nothing more. Anyone who can unlock your phone, or who has your
            unlocked device backup, can read it. If that matters to you, keep the most sensitive
            material on paper.
          </Txt>
        </Card>
      </Section>

      {/* ----------------------------------------------------------------- data */}
      <Section title="Your data">
        <Card padded={false}>
          <View style={{ paddingHorizontal: space(4) }}>
            <ListRow
              icon="trash-bin-outline"
              title="Clear offline meeting cache"
              subtitle="Keeps your saved meetings"
              onPress={async () => {
                await pruneMeetingCache();
                Alert.alert('Cache cleared', 'Old cached meetings have been removed.');
              }}
            />
            <ListRow
              icon="warning-outline"
              tone="danger"
              title="Delete everything"
              subtitle="Clean date, journal, step work, contacts — all of it"
              onPress={() =>
                Alert.alert(
                  'Delete all your data?',
                  'This erases your clean date, journal entries, step work, check-ins, saved meetings and support contacts from this phone. It cannot be undone.',
                  [
                    { text: 'Cancel', style: 'cancel' },
                    {
                      text: 'Delete everything',
                      style: 'destructive',
                      onPress: async () => {
                        await eraseAllUserData();
                        Alert.alert('Deleted', 'Restart the app to start over.');
                      },
                    },
                  ],
                )
              }
              last
            />
          </View>
        </Card>
      </Section>

      {/* ---------------------------------------------------------------- about */}
      <Section title={`About ${APP_NAME}`}>
        <Card>
          <View style={{ flexDirection: 'row', gap: space(3) }}>
            <Ionicons name="information-circle-outline" size={20} color={c.primary} />
            <Txt variant="caption" style={{ flex: 1, lineHeight: 21 }}>
              {AFFILIATION_DISCLAIMER}
            </Txt>
          </View>
        </Card>

        <Card style={{ marginTop: space(3) }}>
          <Txt variant="caption" color="textMuted" style={{ lineHeight: 21 }}>
            {LITERATURE_NOTE}
          </Txt>
        </Card>

        <Card padded={false} style={{ marginTop: space(3) }}>
          <View style={{ paddingHorizontal: space(4) }}>
            <ListRow
              icon="globe-outline"
              title="Narcotics Anonymous (na.org)"
              subtitle="The official fellowship website"
              onPress={() => WebBrowser.openBrowserAsync('https://na.org/')}
            />
            <ListRow
              icon="server-outline"
              title="Where meeting data comes from"
              subtitle="Public BMLT directories run by local service bodies"
              onPress={() => WebBrowser.openBrowserAsync('https://bmlt.app/')}
              last
            />
          </View>
        </Card>
      </Section>

      <Txt variant="micro" color="textFaint" style={{ marginTop: space(6) }}>
        {APP_NAME} · version 1.0.0
      </Txt>

      <CleanDateModal
        visible={datePicker}
        value={draftDate}
        onChange={setDraftDate}
        onClose={() => setDatePicker(false)}
        onSave={async () => {
          // Goes through the store rather than the db helper directly, so every
          // screen recomputes from the same state in one pass.
          await update('cleanDate', toISO(draftDate));
          setDatePicker(false);
        }}
      />
    </Screen>
  );
}

function CleanDateModal({
  visible,
  value,
  onChange,
  onClose,
  onSave,
}: {
  visible: boolean;
  value: Civil;
  onChange: (next: Civil) => void;
  onClose: () => void;
  onSave: () => Promise<void>;
}) {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: c.canvas }}>
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: space(4),
            paddingTop: space(5),
          }}
        >
          <Txt variant="title3">Clean date</Txt>
          <Pressable onPress={onClose} hitSlop={10}>
            <Ionicons name="close" size={24} color={c.textMuted} />
          </Pressable>
        </View>

        <ScrollView contentContainerStyle={{ padding: space(4) }}>
          <Card>
            <DatePicker value={value} onChange={onChange} />
          </Card>
          <Txt variant="caption" color="textMuted" style={{ marginTop: space(4) }}>
            Changing this recalculates your day count and every milestone. Nothing else is affected —
            your journal and step work stay as they are.
          </Txt>
        </ScrollView>

        <View
          style={{
            padding: space(4),
            paddingBottom: insets.bottom + space(4),
            borderTopWidth: 1,
            borderTopColor: c.border,
            backgroundColor: c.surface,
          }}
        >
          <Button label={`Set to ${formatLong(value)}`} onPress={onSave} />
        </View>
      </View>
    </Modal>
  );
}

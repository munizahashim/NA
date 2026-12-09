import { Ionicons } from '@expo/vector-icons';
import * as Localization from 'expo-localization';
import { useFocusEffect, useRouter } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useCallback, useMemo, useState } from 'react';
import { Alert, Linking, Modal, Pressable, ScrollView, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  deleteSupportContact,
  listSupportContacts,
  upsertSupportContact,
  type SupportContact,
} from '../../src/db/journal';
import {
  dialable,
  EMERGENCY_NUMBERS,
  FIND_A_HELPLINE_URL,
  helplinesFor,
  type Helpline,
} from '../../src/lib/content/helplines';
import { radius, space } from '../../src/theme/theme';
import { useTheme } from '../../src/theme/useTheme';
import { Button } from '../../src/ui/Button';
import { Card } from '../../src/ui/Card';
import { Screen } from '../../src/ui/Screen';
import { ListRow, Section } from '../../src/ui/Section';
import { Txt } from '../../src/ui/Txt';

/**
 * Support.
 *
 * This is the screen someone opens at 2am, so it is built for that case:
 *
 *   - The two things that help fastest are at the very top, above any scroll:
 *     ride out the craving, or ring your person. No reading required.
 *   - One tap to dial. No confirmation dialog between a person in crisis and
 *     their sponsor.
 *   - Helplines are looked up from the device's own region, and there is always
 *     an international fallback so no country is a dead end.
 */
export default function SupportScreen() {
  const router = useRouter();
  const { c } = useTheme();

  const [contacts, setContacts] = useState<SupportContact[]>([]);
  const [editing, setEditing] = useState<SupportContact | 'new' | null>(null);

  const region = useMemo(() => Localization.getLocales()[0]?.regionCode ?? null, []);
  const helplines = useMemo(() => helplinesFor(region), [region]);
  const emergency = region ? EMERGENCY_NUMBERS[region] : undefined;

  const reload = useCallback(async () => {
    setContacts(await listSupportContacts());
  }, []);

  useFocusEffect(
    useCallback(() => {
      void reload();
    }, [reload]),
  );

  const sponsor = contacts.find((k) => k.role === 'sponsor');
  const others = contacts.filter((k) => k.role !== 'sponsor');

  const call = (phone: string) => {
    Linking.openURL(`tel:${dialable(phone)}`).catch(() =>
      Alert.alert('Could not start the call', `Dial ${phone} manually.`),
    );
  };

  return (
    <Screen>
      {/* ------------------------------------------------- immediate, no scroll */}
      <View style={{ gap: space(3), paddingTop: space(2) }}>
        <Pressable
          onPress={() => router.push('/urge')}
          style={({ pressed }) => ({
            backgroundColor: c.primary,
            borderRadius: radius.xl,
            padding: space(5),
            opacity: pressed ? 0.9 : 1,
          })}
        >
          <Ionicons name="pulse" size={26} color={c.onPrimary} />
          <Txt variant="title2" style={{ color: c.onPrimary, marginTop: space(3) }}>
            I want to use
          </Txt>
          <Txt variant="body" style={{ color: c.onPrimary, opacity: 0.85, marginTop: space(1) }}>
            Ride it out with a timer and something to do. Cravings peak and pass.
          </Txt>
        </Pressable>

        {sponsor ? (
          <Pressable
            onPress={() => call(sponsor.phone)}
            style={({ pressed }) => ({
              backgroundColor: c.surface,
              borderWidth: 2,
              borderColor: c.primary,
              borderRadius: radius.xl,
              padding: space(5),
              flexDirection: 'row',
              alignItems: 'center',
              gap: space(4),
              opacity: pressed ? 0.8 : 1,
            })}
          >
            <View
              style={{
                width: 52,
                height: 52,
                borderRadius: radius.pill,
                backgroundColor: c.primarySoft,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Ionicons name="call" size={24} color={c.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <Txt variant="title3">Call {sponsor.name}</Txt>
              <Txt variant="caption" color="textMuted" style={{ marginTop: 2 }}>
                Your sponsor · {sponsor.phone}
              </Txt>
            </View>
          </Pressable>
        ) : (
          <Card tone="soft">
            <Txt variant="bodyMedium">Add your sponsor</Txt>
            <Txt variant="caption" color="textMuted" style={{ marginTop: space(2) }}>
              One tap to ring them from this screen. Worth setting up now rather than when you need it.
            </Txt>
            <Button
              label="Add sponsor"
              icon="person-add-outline"
              onPress={() => setEditing('new')}
              style={{ marginTop: space(4) }}
            />
          </Card>
        )}
      </View>

      {/* ---------------------------------------------------------- other tools */}
      <Section title="Other things that help">
        <Card padded={false}>
          <View style={{ paddingHorizontal: space(4) }}>
            <ListRow
              icon="leaf-outline"
              title="Grounding exercise"
              subtitle="Five senses, two minutes. For panic and dissociation."
              onPress={() => router.push('/grounding')}
            />
            <ListRow
              icon="book-outline"
              title="Write it down"
              subtitle="Get it out of your head and onto the page"
              onPress={() => router.push('/journal')}
            />
            <ListRow
              icon="location-outline"
              title="Find a meeting now"
              subtitle="Nearest meetings, including online"
              onPress={() => router.push('/meetings')}
              last
            />
          </View>
        </Card>
      </Section>

      {/* ------------------------------------------------------ support network */}
      <Section title="Your people" action="Add" onAction={() => setEditing('new')}>
        {contacts.length === 0 ? (
          <Card>
            <Txt variant="body" color="textMuted">
              Add the people you would actually ring — a sponsor, someone from your home group, a
              friend who knows. Stored on this phone only.
            </Txt>
          </Card>
        ) : (
          <Card padded={false}>
            <View style={{ paddingHorizontal: space(4) }}>
              {[...(sponsor ? [sponsor] : []), ...others].map((contact, i, arr) => (
                <ListRow
                  key={contact.id}
                  icon={contact.role === 'sponsor' ? 'star' : 'person-outline'}
                  title={contact.name}
                  subtitle={`${roleLabel(contact.role)} · ${contact.phone}`}
                  onPress={() => call(contact.phone)}
                  last={i === arr.length - 1}
                  trailing={
                    <View style={{ flexDirection: 'row', gap: space(4), alignItems: 'center' }}>
                      <Pressable onPress={() => setEditing(contact)} hitSlop={8}>
                        <Ionicons name="create-outline" size={19} color={c.textFaint} />
                      </Pressable>
                      <Ionicons name="call" size={19} color={c.primary} />
                    </View>
                  }
                />
              ))}
            </View>
          </Card>
        )}
      </Section>

      {/* ---------------------------------------------------------- helplines */}
      <Section title="Helplines">
        {helplines.length > 0 ? (
          <Card padded={false}>
            <View style={{ paddingHorizontal: space(4) }}>
              {helplines.map((line, i) => (
                <HelplineRow
                  key={line.id}
                  line={line}
                  last={i === helplines.length - 1}
                  onCall={call}
                />
              ))}
            </View>
          </Card>
        ) : (
          <Card>
            <Txt variant="body" color="textMuted">
              No helpline is listed for your region yet. Find A Helpline lists verified services for
              most countries.
            </Txt>
          </Card>
        )}

        <Pressable
          onPress={() => WebBrowser.openBrowserAsync(FIND_A_HELPLINE_URL)}
          style={{ marginTop: space(3), flexDirection: 'row', alignItems: 'center', gap: space(2) }}
        >
          <Ionicons name="globe-outline" size={16} color={c.primary} />
          <Txt variant="captionMedium" color="primary">
            Helplines in other countries
          </Txt>
        </Pressable>

        {emergency ? (
          <Card tone="flat" style={{ marginTop: space(4), borderColor: c.danger }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(3) }}>
              <Ionicons name="alert-circle" size={22} color={c.danger} />
              <View style={{ flex: 1 }}>
                <Txt variant="bodyMedium" style={{ color: c.danger }}>
                  In immediate danger
                </Txt>
                <Txt variant="caption" color="textMuted" style={{ marginTop: 2 }}>
                  If someone has overdosed or is at risk right now, call {emergency}.
                </Txt>
              </View>
            </View>
            <Button
              label={`Call ${emergency}`}
              variant="danger"
              onPress={() => call(emergency)}
              style={{ marginTop: space(4) }}
            />
          </Card>
        ) : null}
      </Section>

      <ContactEditor
        target={editing}
        onClose={() => setEditing(null)}
        onSaved={async () => {
          setEditing(null);
          await reload();
        }}
      />
    </Screen>
  );
}

function HelplineRow({
  line,
  last,
  onCall,
}: {
  line: Helpline;
  last: boolean;
  onCall: (phone: string) => void;
}) {
  const { c } = useTheme();
  return (
    <View
      style={{
        paddingVertical: space(3.5),
        borderBottomWidth: last ? 0 : 1,
        borderBottomColor: c.border,
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(2) }}>
        <Txt variant="bodyMedium" style={{ flex: 1 }}>
          {line.name}
        </Txt>
        {line.crisis ? (
          <View
            style={{
              backgroundColor: c.dangerSoft,
              paddingHorizontal: space(2),
              paddingVertical: 2,
              borderRadius: radius.pill,
            }}
          >
            <Txt variant="micro" style={{ color: c.danger }}>
              CRISIS
            </Txt>
          </View>
        ) : null}
      </View>

      <Txt variant="caption" color="textMuted" style={{ marginTop: space(1) }}>
        {line.description}
      </Txt>

      <View style={{ flexDirection: 'row', gap: space(2), marginTop: space(3) }}>
        {line.phone ? (
          <Button
            label={line.phone}
            icon="call-outline"
            full={false}
            variant={line.crisis ? 'primary' : 'secondary'}
            onPress={() => onCall(line.phone as string)}
          />
        ) : null}
        {line.sms ? (
          <Button
            label={`Text ${line.sms}`}
            icon="chatbubble-outline"
            variant="secondary"
            full={false}
            onPress={() => Linking.openURL(`sms:${dialable(line.sms as string)}`)}
          />
        ) : null}
      </View>
    </View>
  );
}

function ContactEditor({
  target,
  onClose,
  onSaved,
}: {
  target: SupportContact | 'new' | null;
  onClose: () => void;
  onSaved: () => Promise<void>;
}) {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const existing = target && target !== 'new' ? target : null;

  const [name, setName] = useState(existing?.name ?? '');
  const [phone, setPhone] = useState(existing?.phone ?? '');
  const [role, setRole] = useState<SupportContact['role']>(existing?.role ?? 'sponsor');

  // Re-seed the fields whenever a different contact is opened.
  const editingKey = existing?.id ?? target;
  const [seededFor, setSeededFor] = useState(editingKey);
  if (seededFor !== editingKey) {
    setSeededFor(editingKey);
    setName(existing?.name ?? '');
    setPhone(existing?.phone ?? '');
    setRole(existing?.role ?? 'sponsor');
  }

  const inputStyle = {
    backgroundColor: c.surface,
    borderWidth: 1,
    borderColor: c.border,
    borderRadius: radius.md,
    paddingHorizontal: space(4),
    height: 50,
    color: c.text,
    fontSize: 16,
    marginTop: space(2),
  };

  return (
    <Modal
      visible={target !== null}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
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
          <Txt variant="title3">{existing ? 'Edit contact' : 'Add contact'}</Txt>
          <Pressable onPress={onClose} hitSlop={10}>
            <Ionicons name="close" size={24} color={c.textMuted} />
          </Pressable>
        </View>

        <ScrollView contentContainerStyle={{ padding: space(4) }}>
          <Txt variant="captionMedium">Name</Txt>
          <TextInput
            value={name}
            onChangeText={setName}
            placeholder="First name is fine"
            placeholderTextColor={c.textFaint}
            style={inputStyle}
          />

          <Txt variant="captionMedium" style={{ marginTop: space(5) }}>
            Phone
          </Txt>
          <TextInput
            value={phone}
            onChangeText={setPhone}
            placeholder="Phone number"
            placeholderTextColor={c.textFaint}
            keyboardType="phone-pad"
            style={inputStyle}
          />

          <Txt variant="captionMedium" style={{ marginTop: space(5) }}>
            Who they are
          </Txt>
          <View style={{ flexDirection: 'row', gap: space(2), marginTop: space(2) }}>
            {(['sponsor', 'friend', 'professional'] as const).map((r) => (
              <Pressable
                key={r}
                onPress={() => setRole(r)}
                style={{
                  flex: 1,
                  height: 46,
                  borderRadius: radius.md,
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: role === r ? c.primary : c.surface,
                  borderWidth: 1,
                  borderColor: role === r ? c.primary : c.border,
                }}
              >
                <Txt variant="caption" style={{ color: role === r ? c.onPrimary : c.textMuted }}>
                  {roleLabel(r)}
                </Txt>
              </Pressable>
            ))}
          </View>

          <Txt variant="caption" color="textFaint" style={{ marginTop: space(5) }}>
            Only one contact is treated as your sponsor — they get the big button on this screen.
          </Txt>

          {existing ? (
            <Button
              label="Remove contact"
              variant="ghost"
              icon="trash-outline"
              style={{ marginTop: space(6) }}
              onPress={() => {
                Alert.alert('Remove contact', `Remove ${existing.name} from your support list?`, [
                  { text: 'Cancel', style: 'cancel' },
                  {
                    text: 'Remove',
                    style: 'destructive',
                    onPress: async () => {
                      await deleteSupportContact(existing.id);
                      await onSaved();
                    },
                  },
                ]);
              }}
            />
          ) : null}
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
          <Button
            label="Save"
            disabled={name.trim().length === 0 || phone.trim().length < 3}
            onPress={async () => {
              await upsertSupportContact({ id: existing?.id, name, phone, role });
              await onSaved();
            }}
          />
        </View>
      </View>
    </Modal>
  );
}

function roleLabel(role: SupportContact['role']): string {
  return role === 'sponsor' ? 'Sponsor' : role === 'professional' ? 'Professional' : 'Friend';
}

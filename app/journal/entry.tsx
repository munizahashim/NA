import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useNavigation, useRouter } from 'expo-router';
import * as Clipboard from 'expo-clipboard';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Alert, Pressable, ScrollView, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  createJournalEntry,
  deleteJournalEntry,
  getJournalEntry,
  updateJournalEntry,
} from '../../src/db/journal';
import { formatLong, fromISO } from '../../src/lib/civilDate';
import { useApp } from '../../src/store/AppProvider';
import { radius, space } from '../../src/theme/theme';
import { useTheme } from '../../src/theme/useTheme';
import { Chip } from '../../src/ui/Pill';
import { Txt } from '../../src/ui/Txt';

/**
 * Write or edit a journal entry.
 *
 * Autosaves. A recovery journal is written at odd hours by someone who may well
 * close the app mid-sentence, and losing that would be worse than an occasional
 * redundant write. A debounce keeps it to one write per idle second.
 */

const SUGGESTED_TAGS = [
  'gratitude',
  'craving',
  'resentment',
  'fear',
  'meeting',
  'sponsor',
  'family',
  'work',
  'win',
];

export default function JournalEntryScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const router = useRouter();
  const navigation = useNavigation();
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const { today } = useApp();

  const [entryId, setEntryId] = useState<string | null>(id ?? null);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [tags, setTags] = useState<string[]>([]);
  const [day, setDay] = useState(today);
  const [loaded, setLoaded] = useState(!id);
  const [savedAt, setSavedAt] = useState<number | null>(null);

  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!id) return;
    let cancelled = false;
    getJournalEntry(id)
      .then((entry) => {
        if (cancelled || !entry) {
          setLoaded(true);
          return;
        }
        setTitle(entry.title ?? '');
        setBody(entry.body);
        setTags(entry.tags);
        setDay(fromISO(entry.day) ?? today);
        setLoaded(true);
      })
      .catch(() => setLoaded(true));
    return () => {
      cancelled = true;
    };
  }, [id, today]);

  useLayoutEffect(() => {
    navigation.setOptions({
      title: entryId ? 'Entry' : 'New entry',
      headerRight: () =>
        entryId ? (
          <Pressable
            hitSlop={10}
            onPress={() =>
              Alert.alert('Delete entry', 'This cannot be undone.', [
                { text: 'Cancel', style: 'cancel' },
                {
                  text: 'Delete',
                  style: 'destructive',
                  onPress: async () => {
                    await deleteJournalEntry(entryId);
                    router.back();
                  },
                },
              ])
            }
          >
            <Ionicons name="trash-outline" size={21} color={c.textMuted} />
          </Pressable>
        ) : null,
    });
  }, [navigation, entryId, c.textMuted, router]);

  // Debounced autosave. Only writes once there is something worth keeping.
  useEffect(() => {
    if (!loaded) return;
    if (body.trim().length === 0 && title.trim().length === 0) return;

    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => {
      (async () => {
        if (entryId) {
          await updateJournalEntry(entryId, { title, body, tags });
        } else {
          const created = await createJournalEntry({ title, body, tags });
          setEntryId(created);
        }
        setSavedAt(Date.now());
      })().catch(() => undefined);
    }, 1000);

    return () => {
      if (saveTimer.current) clearTimeout(saveTimer.current);
    };
  }, [title, body, tags, entryId, loaded]);

  const toggleTag = (tag: string) =>
    setTags((prev) => (prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]));

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: c.canvas }}
      contentContainerStyle={{ padding: space(4), paddingBottom: insets.bottom + space(16) }}
      keyboardDismissMode="interactive"
    >
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <Txt variant="caption" color="textMuted">
          {formatLong(day)}
        </Txt>
        {savedAt ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(1) }}>
            <Ionicons name="cloud-done-outline" size={13} color={c.textFaint} />
            <Txt variant="micro" color="textFaint">
              Saved
            </Txt>
          </View>
        ) : null}
      </View>

      <TextInput
        value={title}
        onChangeText={setTitle}
        placeholder="Title (optional)"
        placeholderTextColor={c.textFaint}
        style={{
          fontSize: 23,
          fontWeight: '700',
          color: c.text,
          marginTop: space(4),
          paddingVertical: space(2),
        }}
      />

      <TextInput
        value={body}
        onChangeText={setBody}
        placeholder="What is going on?"
        placeholderTextColor={c.textFaint}
        multiline
        autoFocus={!id}
        textAlignVertical="top"
        style={{
          fontSize: 17,
          lineHeight: 28,
          color: c.text,
          minHeight: 260,
          marginTop: space(2),
        }}
      />

      <Txt variant="eyebrow" color="textFaint" uppercase style={{ marginTop: space(6) }}>
        Tags
      </Txt>
      <View style={{ flexDirection: 'row', gap: space(2), marginTop: space(3), flexWrap: 'wrap' }}>
        {SUGGESTED_TAGS.map((tag) => (
          <Chip key={tag} label={tag} selected={tags.includes(tag)} onPress={() => toggleTag(tag)} />
        ))}
      </View>

      <Pressable
        onPress={() => {
          // Copying is opt-in and confirmed, because it moves the text out of the
          // one place this app can promise anything about.
          Alert.alert(
            'Copy this entry?',
            'It goes to your clipboard so you can paste it to your sponsor. Once it leaves the app it is out of your control.',
            [
              { text: 'Cancel', style: 'cancel' },
              {
                text: 'Copy',
                onPress: async () => {
                  const text = [
                    title.trim(),
                    formatLong(day),
                    '',
                    body.trim(),
                    tags.length ? `\nTags: ${tags.join(', ')}` : '',
                  ]
                    .filter((part) => part !== '')
                    .join('\n');
                  await Clipboard.setStringAsync(text);
                  Alert.alert('Copied', 'Paste it wherever you need it.');
                },
              },
            ],
          );
        }}
        style={{
          marginTop: space(7),
          flexDirection: 'row',
          alignItems: 'center',
          gap: space(2),
          padding: space(3),
          borderRadius: radius.md,
          borderWidth: 1,
          borderColor: c.border,
          justifyContent: 'center',
        }}
      >
        <Ionicons name="copy-outline" size={16} color={c.textMuted} />
        <Txt variant="captionMedium" color="textMuted">
          Copy for your sponsor
        </Txt>
      </Pressable>

      <Txt variant="micro" color="textFaint" style={{ marginTop: space(5) }}>
        Saved automatically to this phone only.
      </Txt>
    </ScrollView>
  );
}

/**
 * BMLT wire types and the normalised shape the app actually uses.
 *
 * Field names below are the real ones returned by
 * `<root>/client_interface/json/?switcher=GetSearchResults`, verified against a
 * live root server. BMLT returns every value as a string, including numbers and
 * booleans, so all parsing happens in `normalizeMeeting`.
 */

/** Raw record, exactly as BMLT sends it. Every field is a string. */
export type BmltRawMeeting = {
  id_bigint: string;
  worldid_mixed: string;
  service_body_bigint: string;
  service_body_name: string;
  /** "1" = Sunday … "7" = Saturday. */
  weekday_tinyint: string;
  /** "1" in-person, "2" virtual, "3" hybrid. */
  venue_type: string;
  /** "HH:MM:SS" local to the meeting. */
  start_time: string;
  /** "HH:MM:SS" duration. */
  duration_time: string;
  time_zone: string;
  /** Comma-separated format codes, e.g. "O,BEG,VM". */
  formats: string;
  lang_enum: string;
  longitude: string;
  latitude: string;
  distance_in_km: string;
  distance_in_miles: string;
  published: string;
  root_server_uri: string;
  format_shared_id_list: string;
  contact_phone_1: string;
  contact_phone_2: string;
  contact_email_1: string;
  contact_email_2: string;
  contact_name_1: string;
  contact_name_2: string;
  comments: string;
  virtual_meeting_additional_info: string;
  virtual_meeting_link: string;
  phone_meeting_number: string;
  location_text: string;
  location_info: string;
  location_street: string;
  location_neighborhood: string;
  location_city_subsection: string;
  location_municipality: string;
  location_sub_province: string;
  location_province: string;
  location_postal_code_1: string;
  location_nation: string;
  meeting_name: string;
  bus_lines: string;
  train_lines: string;
};

export type VenueType = 'in_person' | 'virtual' | 'hybrid';

/** Minutes from local midnight. Sorts and compares cleanly. */
export type MinuteOfDay = number;

export type Meeting = {
  /** `${rootServerUri}#${bmltId}` — unique across servers. */
  key: string;
  bmltId: string;
  rootServerUri: string;
  name: string;
  serviceBodyName: string;

  /** 0 = Sunday … 6 = Saturday. Converted from BMLT's 1-indexed value. */
  weekday: number;
  startMinute: MinuteOfDay;
  durationMinutes: number;
  /** IANA zone of the meeting, when the server publishes one. */
  timeZone: string | null;

  venue: VenueType;
  /** Raw format codes, e.g. ['O', 'BEG', 'VM']. */
  formats: string[];
  language: string;

  latitude: number | null;
  longitude: number | null;
  /** Straight-line km from the search origin. Null when searching by text. */
  distanceKm: number | null;

  /** Single-line address, already assembled and de-duplicated. */
  address: string | null;
  locationName: string | null;
  /** Room / floor / "go round the back" notes. */
  locationInfo: string | null;
  city: string | null;
  region: string | null;
  country: string | null;

  virtualLink: string | null;
  virtualInfo: string | null;
  phoneNumber: string | null;

  contactPhone: string | null;
  contactEmail: string | null;
  comments: string | null;
};

function str(v: string | undefined): string | null {
  const t = (v ?? '').trim();
  return t.length ? t : null;
}

function num(v: string | undefined): number | null {
  const t = (v ?? '').trim();
  if (!t) return null;
  const n = Number(t);
  return Number.isFinite(n) ? n : null;
}

/** "18:30:00" -> 1110. Tolerates "18:30" and stray whitespace. */
export function parseTimeToMinutes(time: string | undefined): MinuteOfDay {
  const m = /^(\d{1,2}):(\d{2})/.exec((time ?? '').trim());
  if (!m) return 0;
  const h = Math.min(23, Number(m[1]));
  const min = Math.min(59, Number(m[2]));
  return h * 60 + min;
}

function parseDurationToMinutes(time: string | undefined): number {
  const m = /^(\d{1,2}):(\d{2})/.exec((time ?? '').trim());
  if (!m) return 60; // BMLT's own default duration
  return Number(m[1]) * 60 + Number(m[2]);
}

function parseVenue(venueType: string | undefined, formats: string[]): VenueType {
  switch ((venueType ?? '').trim()) {
    case '2':
      return 'virtual';
    case '3':
      return 'hybrid';
    case '1':
      return 'in_person';
    default:
      // Older servers predate venue_type; fall back to format codes.
      if (formats.includes('HY')) return 'hybrid';
      if (formats.includes('VM') || formats.includes('TC')) return 'virtual';
      return 'in_person';
  }
}

/**
 * Assembles a readable address from BMLT's many location fields, skipping
 * blanks and dropping duplicates (servers often repeat the city inside
 * `location_text`).
 */
function buildAddress(raw: BmltRawMeeting): string | null {
  const parts = [
    str(raw.location_street),
    str(raw.location_city_subsection) ?? str(raw.location_neighborhood),
    str(raw.location_municipality),
    str(raw.location_province),
    str(raw.location_postal_code_1),
  ].filter((p): p is string => p !== null);

  const seen = new Set<string>();
  const unique = parts.filter((p) => {
    const k = p.toLowerCase();
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });

  return unique.length ? unique.join(', ') : null;
}

export function normalizeMeeting(raw: BmltRawMeeting): Meeting {
  const formats = (raw.formats ?? '')
    .split(',')
    .map((f) => f.trim())
    .filter(Boolean);

  const rootServerUri = (raw.root_server_uri ?? '').replace(/\/+$/, '');
  const bmltId = String(raw.id_bigint ?? '');

  // BMLT weekday is 1=Sunday; JS getDay() is 0=Sunday.
  const weekdayRaw = num(raw.weekday_tinyint);
  const weekday = weekdayRaw === null ? 0 : Math.max(0, Math.min(6, weekdayRaw - 1));

  return {
    key: `${rootServerUri}#${bmltId}`,
    bmltId,
    rootServerUri,
    name: str(raw.meeting_name) ?? 'NA meeting',
    serviceBodyName: str(raw.service_body_name) ?? '',

    weekday,
    startMinute: parseTimeToMinutes(raw.start_time),
    durationMinutes: parseDurationToMinutes(raw.duration_time),
    timeZone: str(raw.time_zone),

    venue: parseVenue(raw.venue_type, formats),
    formats,
    language: str(raw.lang_enum) ?? 'en',

    latitude: num(raw.latitude),
    longitude: num(raw.longitude),
    distanceKm: num(raw.distance_in_km),

    address: buildAddress(raw),
    locationName: str(raw.location_text),
    locationInfo: str(raw.location_info),
    city: str(raw.location_municipality),
    region: str(raw.location_province),
    country: str(raw.location_nation),

    virtualLink: str(raw.virtual_meeting_link),
    virtualInfo: str(raw.virtual_meeting_additional_info),
    phoneNumber: str(raw.phone_meeting_number),

    contactPhone: str(raw.contact_phone_1) ?? str(raw.contact_phone_2),
    contactEmail: str(raw.contact_email_1) ?? str(raw.contact_email_2),
    comments: str(raw.comments),
  };
}

export const WEEKDAY_NAMES = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
] as const;

export const WEEKDAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

/** 1110 -> "6:30 PM". */
export function formatMinute(minute: MinuteOfDay): string {
  const h24 = Math.floor(minute / 60) % 24;
  const m = minute % 60;
  const suffix = h24 < 12 ? 'AM' : 'PM';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${String(m).padStart(2, '0')} ${suffix}`;
}

/** Great-circle distance in km. Used for local re-sorting of cached results. */
export function haversineKm(
  a: { latitude: number; longitude: number },
  b: { latitude: number; longitude: number },
): number {
  const R = 6371;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b.latitude - a.latitude);
  const dLon = toRad(b.longitude - a.longitude);
  const lat1 = toRad(a.latitude);
  const lat2 = toRad(b.latitude);
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

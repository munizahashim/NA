/**
 * Single source of truth for app identity.
 *
 * IMPORTANT — do not rename this app to "NA", "Narcotics Anonymous", or reuse
 * the NA service symbol. Those are trademarks of Narcotics Anonymous World
 * Services, Inc. ("Copyright 2026 NA World Services, Inc. All rights
 * reserved."). Shipping under their name/mark would be rejected by App Review
 * as impersonation. This app is an independent companion tool.
 *
 * Change APP_NAME here and it changes everywhere. Also update `name` in
 * app.json to match.
 */
export const APP_NAME = 'Anchor';

export const APP_TAGLINE = 'A companion for 12-step recovery';

/**
 * Shown in Settings and onboarding. Required to stay honest about affiliation.
 */
export const AFFILIATION_DISCLAIMER =
  `${APP_NAME} is an independent app. It is not affiliated with, endorsed by, ` +
  'or produced by Narcotics Anonymous World Services, Alcoholics Anonymous, ' +
  'or any other fellowship. Meeting data comes from public directories ' +
  'published by local service bodies.';

/**
 * We never bundle fellowship literature (Basic Text, Just for Today, A
 * Spiritual Principle a Day, the Twelve Steps text). It is copyrighted. The app
 * ships original reflections and points you to your own literature instead.
 */
export const LITERATURE_NOTE =
  'Daily reflections in this app are original writing, not fellowship ' +
  'literature. For the Twelve Steps and approved readings, use your own copy ' +
  'or your fellowship\'s official app.';

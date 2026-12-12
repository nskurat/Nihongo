/**
 * The data sources this app is built from, with their licences, for the "Sources &
 * licences" dialog. CC BY and CC BY-SA require credit where the material is used, so this
 * list is the in-app credit. Keep it in step with scripts/sources/README.md (a test
 * checks that every source link here appears there).
 */

export interface DataSource {
  /** Name of the work, as its authors call it. */
  name: string;
  /** Who made it. */
  author: string;
  /** What this app takes from it, in a few words. */
  usedFor: string;
  url: string;
  licence: string;
  licenceUrl: string;
}

const CC_BY_SA_4 = 'https://creativecommons.org/licenses/by-sa/4.0/';

export const DATA_SOURCES: readonly DataSource[] = [
  {
    name: 'JLPT Resources',
    author: 'Jonathan Waller',
    usedFor: 'Which words and kanji belong to each JLPT level',
    url: 'http://www.tanos.co.uk/jlpt/',
    licence: 'CC BY',
    // Waller states the licence on the site itself.
    licenceUrl: 'http://www.tanos.co.uk/jlpt/',
  },
  {
    name: 'JMdict',
    author: 'Electronic Dictionary Research and Development Group (EDRDG)',
    usedFor: 'Vocabulary meanings and parts of speech',
    url: 'https://www.edrdg.org/jmdict/j_jmdict.html',
    licence: 'CC BY-SA 4.0',
    licenceUrl: 'https://www.edrdg.org/edrdg/licence.html',
  },
  {
    name: 'KANJIDIC2 and KRADFILE',
    author: 'Electronic Dictionary Research and Development Group (EDRDG)',
    usedFor: 'Kanji meanings, readings and radicals',
    url: 'https://www.edrdg.org/wiki/index.php/KANJIDIC_Project',
    licence: 'CC BY-SA 4.0',
    licenceUrl: 'https://www.edrdg.org/edrdg/licence.html',
  },
  {
    name: 'kanjium',
    author: 'mifunetoshiro',
    usedFor: 'Kanji data compiled from KANJIDIC',
    url: 'https://github.com/mifunetoshiro/kanjium',
    licence: 'CC BY-SA 4.0',
    licenceUrl: CC_BY_SA_4,
  },
  {
    name: 'yomitan-jlpt-vocab',
    author: 'stephenmk',
    usedFor: "Matching Waller's word lists to JMdict entries",
    url: 'https://github.com/stephenmk/yomitan-jlpt-vocab',
    licence: 'CC BY-SA 4.0',
    licenceUrl: CC_BY_SA_4,
  },
  {
    name: 'open-anki-jlpt-decks',
    author: 'Jamie Sinclair',
    usedFor: 'JMdict meanings for each JLPT word',
    url: 'https://github.com/jamsinclair/open-anki-jlpt-decks',
    licence: 'MIT',
    licenceUrl: 'https://github.com/jamsinclair/open-anki-jlpt-decks/blob/master/LICENSE',
  },
  {
    name: 'kanji-data',
    author: 'David Gouveia',
    usedFor: 'JLPT levels of kanji',
    url: 'https://github.com/davidluzgouveia/kanji-data',
    licence: 'MIT',
    licenceUrl: 'https://github.com/davidluzgouveia/kanji-data/blob/master/LICENSE',
  },
  {
    name: 'jamdict',
    author: 'Le Tuan Anh',
    usedFor: 'The copy of JMdict used for parts of speech',
    url: 'https://github.com/neocl/jamdict',
    licence: 'MIT',
    licenceUrl: 'https://github.com/neocl/jamdict/blob/master/LICENSE',
  },
];

/** This app's own licences (LICENSE and LICENSE-content in the repository). */
export const APP_LICENCES = {
  repository: 'https://github.com/nskurat/Nihongo',
  code: { licence: 'MIT', url: 'https://github.com/nskurat/Nihongo/blob/main/LICENSE' },
  content: { licence: 'CC BY-SA 4.0', url: 'https://github.com/nskurat/Nihongo/blob/main/LICENSE-content' },
} as const;

import * as opentype from 'opentype.js';
import { CustomFontRecord } from '../types/studio';
import { uid } from './defaults';

export type FontCategory =
  | 'All'
  | 'Custom'
  | 'Studio'
  | 'MS Word Sans'
  | 'MS Word Serif'
  | 'Display & Script'
  | 'MS Word Mono';

export interface FontOption {
  family: string;
  label: string;
  category: Exclude<FontCategory, 'All'>;
  fallbackStack: string;
  isCustom?: boolean;
  customId?: string;
}

const SANS = 'system-ui, -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif';
const HUMANIST = '"Plus Jakarta Sans", "Segoe UI", "Trebuchet MS", Arial, sans-serif';
const GEOMETRIC = '"Outfit", "Century Gothic", Futura, Arial, sans-serif';
const CONDENSED = '"Arial Narrow", "Roboto Condensed", Impact, Arial, sans-serif';
const HEAVY_DISPLAY = 'Impact, "Arial Black", "Outfit", sans-serif';
const SERIF = 'Georgia, "Times New Roman", Times, serif';
const BOOK_SERIF = '"Palatino Linotype", "Book Antiqua", Georgia, serif';
const MODERN_SERIF = '"Didot", "Bodoni MT", Georgia, serif';
const SLAB_SERIF = '"Rockwell", "Roboto Slab", Georgia, serif';
const SCRIPT = '"Brush Script MT", "Segoe Script", "Apple Chancery", cursive';
const HANDWRITING = '"Comic Sans MS", "Bradley Hand", "Chalkboard SE", cursive';
const MONO = '"JetBrains Mono", "Consolas", "Courier New", ui-monospace, monospace';
const GOTHIC = '"UnifrakturMaguntia", "Old English Text MT", Georgia, serif';

export const STUDIO_FONTS: FontOption[] = [
  { family: 'Outfit', label: 'Outfit (Studio Display)', category: 'Studio', fallbackStack: 'sans-serif' },
  { family: 'Plus Jakarta Sans', label: 'Plus Jakarta Sans', category: 'Studio', fallbackStack: 'sans-serif' },
  { family: 'JetBrains Mono', label: 'JetBrains Mono', category: 'Studio', fallbackStack: 'monospace' },
];

export const MS_WORD_FONTS: FontOption[] = [
  // MS Word Modern Cloud & Core Sans
  { family: 'Aptos', label: 'Aptos (Default Word)', category: 'MS Word Sans', fallbackStack: HUMANIST },
  { family: 'Aptos Display', label: 'Aptos Display', category: 'MS Word Sans', fallbackStack: GEOMETRIC },
  { family: 'Aptos Narrow', label: 'Aptos Narrow', category: 'MS Word Sans', fallbackStack: CONDENSED },
  { family: 'Calibri', label: 'Calibri', category: 'MS Word Sans', fallbackStack: HUMANIST },
  { family: 'Calibri Light', label: 'Calibri Light', category: 'MS Word Sans', fallbackStack: HUMANIST },
  { family: 'Arial', label: 'Arial', category: 'MS Word Sans', fallbackStack: SANS },
  { family: 'Arial Black', label: 'Arial Black', category: 'MS Word Sans', fallbackStack: HEAVY_DISPLAY },
  { family: 'Arial Narrow', label: 'Arial Narrow', category: 'MS Word Sans', fallbackStack: CONDENSED },
  { family: 'Arial Rounded MT Bold', label: 'Arial Rounded MT Bold', category: 'MS Word Sans', fallbackStack: GEOMETRIC },
  { family: 'Bahnschrift', label: 'Bahnschrift', category: 'MS Word Sans', fallbackStack: SANS },
  { family: 'Berlin Sans FB', label: 'Berlin Sans FB', category: 'MS Word Sans', fallbackStack: GEOMETRIC },
  { family: 'Berlin Sans FB Demi', label: 'Berlin Sans FB Demi', category: 'MS Word Sans', fallbackStack: GEOMETRIC },
  { family: 'Candara', label: 'Candara', category: 'MS Word Sans', fallbackStack: HUMANIST },
  { family: 'Candara Light', label: 'Candara Light', category: 'MS Word Sans', fallbackStack: HUMANIST },
  { family: 'Century Gothic', label: 'Century Gothic', category: 'MS Word Sans', fallbackStack: GEOMETRIC },
  { family: 'Corbel', label: 'Corbel', category: 'MS Word Sans', fallbackStack: HUMANIST },
  { family: 'Corbel Light', label: 'Corbel Light', category: 'MS Word Sans', fallbackStack: HUMANIST },
  { family: 'Dubai', label: 'Dubai', category: 'MS Word Sans', fallbackStack: HUMANIST },
  { family: 'Ebrima', label: 'Ebrima', category: 'MS Word Sans', fallbackStack: SANS },
  { family: 'Eras Bold ITC', label: 'Eras Bold ITC', category: 'MS Word Sans', fallbackStack: GEOMETRIC },
  { family: 'Eras Demi ITC', label: 'Eras Demi ITC', category: 'MS Word Sans', fallbackStack: GEOMETRIC },
  { family: 'Eras Light ITC', label: 'Eras Light ITC', category: 'MS Word Sans', fallbackStack: GEOMETRIC },
  { family: 'Eras Medium ITC', label: 'Eras Medium ITC', category: 'MS Word Sans', fallbackStack: GEOMETRIC },
  { family: 'Franklin Gothic Book', label: 'Franklin Gothic Book', category: 'MS Word Sans', fallbackStack: SANS },
  { family: 'Franklin Gothic Demi', label: 'Franklin Gothic Demi', category: 'MS Word Sans', fallbackStack: HEAVY_DISPLAY },
  { family: 'Franklin Gothic Heavy', label: 'Franklin Gothic Heavy', category: 'MS Word Sans', fallbackStack: HEAVY_DISPLAY },
  { family: 'Franklin Gothic Medium', label: 'Franklin Gothic Medium', category: 'MS Word Sans', fallbackStack: SANS },
  { family: 'Gadugi', label: 'Gadugi', category: 'MS Word Sans', fallbackStack: SANS },
  { family: 'Gill Sans MT', label: 'Gill Sans MT', category: 'MS Word Sans', fallbackStack: HUMANIST },
  { family: 'Gill Sans Ultra Bold', label: 'Gill Sans Ultra Bold', category: 'MS Word Sans', fallbackStack: HEAVY_DISPLAY },
  { family: 'Leelawadee UI', label: 'Leelawadee UI', category: 'MS Word Sans', fallbackStack: SANS },
  { family: 'Lucida Sans', label: 'Lucida Sans', category: 'MS Word Sans', fallbackStack: HUMANIST },
  { family: 'Lucida Sans Unicode', label: 'Lucida Sans Unicode', category: 'MS Word Sans', fallbackStack: HUMANIST },
  { family: 'Maiandra GD', label: 'Maiandra GD', category: 'MS Word Sans', fallbackStack: HUMANIST },
  { family: 'Malgun Gothic', label: 'Malgun Gothic', category: 'MS Word Sans', fallbackStack: SANS },
  { family: 'Microsoft JhengHei', label: 'Microsoft JhengHei', category: 'MS Word Sans', fallbackStack: SANS },
  { family: 'Microsoft New Tai Lue', label: 'Microsoft New Tai Lue', category: 'MS Word Sans', fallbackStack: SANS },
  { family: 'Microsoft PhagsPa', label: 'Microsoft PhagsPa', category: 'MS Word Sans', fallbackStack: SANS },
  { family: 'Microsoft Sans Serif', label: 'Microsoft Sans Serif', category: 'MS Word Sans', fallbackStack: SANS },
  { family: 'Microsoft Tai Le', label: 'Microsoft Tai Le', category: 'MS Word Sans', fallbackStack: SANS },
  { family: 'Microsoft YaHei', label: 'Microsoft YaHei', category: 'MS Word Sans', fallbackStack: SANS },
  { family: 'Microsoft Yi Baiti', label: 'Microsoft Yi Baiti', category: 'MS Word Sans', fallbackStack: SANS },
  { family: 'Myanmar Text', label: 'Myanmar Text', category: 'MS Word Sans', fallbackStack: SANS },
  { family: 'Nirmala UI', label: 'Nirmala UI', category: 'MS Word Sans', fallbackStack: SANS },
  { family: 'Segoe UI', label: 'Segoe UI', category: 'MS Word Sans', fallbackStack: SANS },
  { family: 'Segoe UI Black', label: 'Segoe UI Black', category: 'MS Word Sans', fallbackStack: HEAVY_DISPLAY },
  { family: 'Segoe UI Light', label: 'Segoe UI Light', category: 'MS Word Sans', fallbackStack: SANS },
  { family: 'Segoe UI Semibold', label: 'Segoe UI Semibold', category: 'MS Word Sans', fallbackStack: SANS },
  { family: 'Tahoma', label: 'Tahoma', category: 'MS Word Sans', fallbackStack: SANS },
  { family: 'Trebuchet MS', label: 'Trebuchet MS', category: 'MS Word Sans', fallbackStack: HUMANIST },
  { family: 'Tw Cen MT', label: 'Tw Cen MT', category: 'MS Word Sans', fallbackStack: GEOMETRIC },
  { family: 'Verdana', label: 'Verdana', category: 'MS Word Sans', fallbackStack: SANS },
  { family: 'Yu Gothic', label: 'Yu Gothic', category: 'MS Word Sans', fallbackStack: SANS },

  // MS Word Serif & Book Fonts
  { family: 'Aptos Serif', label: 'Aptos Serif', category: 'MS Word Serif', fallbackStack: SERIF },
  { family: 'Times New Roman', label: 'Times New Roman', category: 'MS Word Serif', fallbackStack: SERIF },
  { family: 'Cambria', label: 'Cambria', category: 'MS Word Serif', fallbackStack: BOOK_SERIF },
  { family: 'Cambria Math', label: 'Cambria Math', category: 'MS Word Serif', fallbackStack: BOOK_SERIF },
  { family: 'Georgia', label: 'Georgia', category: 'MS Word Serif', fallbackStack: SERIF },
  { family: 'Garamond', label: 'Garamond', category: 'MS Word Serif', fallbackStack: BOOK_SERIF },
  { family: 'Constantia', label: 'Constantia', category: 'MS Word Serif', fallbackStack: BOOK_SERIF },
  { family: 'Baskerville Old Face', label: 'Baskerville Old Face', category: 'MS Word Serif', fallbackStack: BOOK_SERIF },
  { family: 'Bell MT', label: 'Bell MT', category: 'MS Word Serif', fallbackStack: BOOK_SERIF },
  { family: 'Bodoni MT', label: 'Bodoni MT', category: 'MS Word Serif', fallbackStack: MODERN_SERIF },
  { family: 'Bodoni MT Poster Compressed', label: 'Bodoni MT Poster Compressed', category: 'MS Word Serif', fallbackStack: MODERN_SERIF },
  { family: 'Book Antiqua', label: 'Book Antiqua', category: 'MS Word Serif', fallbackStack: BOOK_SERIF },
  { family: 'Bookman Old Style', label: 'Bookman Old Style', category: 'MS Word Serif', fallbackStack: BOOK_SERIF },
  { family: 'Californian FB', label: 'Californian FB', category: 'MS Word Serif', fallbackStack: BOOK_SERIF },
  { family: 'Calisto MT', label: 'Calisto MT', category: 'MS Word Serif', fallbackStack: BOOK_SERIF },
  { family: 'Centaur', label: 'Centaur', category: 'MS Word Serif', fallbackStack: BOOK_SERIF },
  { family: 'Century', label: 'Century', category: 'MS Word Serif', fallbackStack: SERIF },
  { family: 'Century Schoolbook', label: 'Century Schoolbook', category: 'MS Word Serif', fallbackStack: SERIF },
  { family: 'Footlight MT Light', label: 'Footlight MT Light', category: 'MS Word Serif', fallbackStack: BOOK_SERIF },
  { family: 'Gloucester MT Extra Condensed', label: 'Gloucester MT Extra Condensed', category: 'MS Word Serif', fallbackStack: SERIF },
  { family: 'Goudy Old Style', label: 'Goudy Old Style', category: 'MS Word Serif', fallbackStack: BOOK_SERIF },
  { family: 'High Tower Text', label: 'High Tower Text', category: 'MS Word Serif', fallbackStack: BOOK_SERIF },
  { family: 'Imprint MT Shadow', label: 'Imprint MT Shadow', category: 'MS Word Serif', fallbackStack: SERIF },
  { family: 'Javanese Text', label: 'Javanese Text', category: 'MS Word Serif', fallbackStack: SERIF },
  { family: 'Lucida Bright', label: 'Lucida Bright', category: 'MS Word Serif', fallbackStack: BOOK_SERIF },
  { family: 'Lucida Fax', label: 'Lucida Fax', category: 'MS Word Serif', fallbackStack: SLAB_SERIF },
  { family: 'Microsoft Himalaya', label: 'Microsoft Himalaya', category: 'MS Word Serif', fallbackStack: SERIF },
  { family: 'MingLiU-ExtB', label: 'MingLiU-ExtB', category: 'MS Word Serif', fallbackStack: SERIF },
  { family: 'Modern No. 20', label: 'Modern No. 20', category: 'MS Word Serif', fallbackStack: MODERN_SERIF },
  { family: 'Mongolian Baiti', label: 'Mongolian Baiti', category: 'MS Word Serif', fallbackStack: SERIF },
  { family: 'Palatino Linotype', label: 'Palatino Linotype', category: 'MS Word Serif', fallbackStack: BOOK_SERIF },
  { family: 'Perpetua', label: 'Perpetua', category: 'MS Word Serif', fallbackStack: BOOK_SERIF },
  { family: 'Perpetua Titling MT', label: 'Perpetua Titling MT', category: 'MS Word Serif', fallbackStack: BOOK_SERIF },
  { family: 'Poor Richard', label: 'Poor Richard', category: 'MS Word Serif', fallbackStack: BOOK_SERIF },
  { family: 'Rockwell', label: 'Rockwell', category: 'MS Word Serif', fallbackStack: SLAB_SERIF },
  { family: 'Rockwell Condensed', label: 'Rockwell Condensed', category: 'MS Word Serif', fallbackStack: SLAB_SERIF },
  { family: 'Rockwell Extra Bold', label: 'Rockwell Extra Bold', category: 'MS Word Serif', fallbackStack: SLAB_SERIF },
  { family: 'SimSun', label: 'SimSun', category: 'MS Word Serif', fallbackStack: SERIF },
  { family: 'Sitka Banner', label: 'Sitka Banner', category: 'MS Word Serif', fallbackStack: BOOK_SERIF },
  { family: 'Sitka Display', label: 'Sitka Display', category: 'MS Word Serif', fallbackStack: BOOK_SERIF },
  { family: 'Sitka Text', label: 'Sitka Text', category: 'MS Word Serif', fallbackStack: BOOK_SERIF },
  { family: 'Sylfaen', label: 'Sylfaen', category: 'MS Word Serif', fallbackStack: SERIF },

  // MS Word Display, Script & Decorative Fonts
  { family: 'Impact', label: 'Impact', category: 'Display & Script', fallbackStack: HEAVY_DISPLAY },
  { family: 'Comic Sans MS', label: 'Comic Sans MS', category: 'Display & Script', fallbackStack: HANDWRITING },
  { family: 'Bauhaus 93', label: 'Bauhaus 93', category: 'Display & Script', fallbackStack: GEOMETRIC },
  { family: 'Bernard MT Condensed', label: 'Bernard MT Condensed', category: 'Display & Script', fallbackStack: CONDENSED },
  { family: 'Blackadder ITC', label: 'Blackadder ITC', category: 'Display & Script', fallbackStack: SCRIPT },
  { family: 'Bradley Hand ITC', label: 'Bradley Hand ITC', category: 'Display & Script', fallbackStack: HANDWRITING },
  { family: 'Britannic Bold', label: 'Britannic Bold', category: 'Display & Script', fallbackStack: HEAVY_DISPLAY },
  { family: 'Broadway', label: 'Broadway', category: 'Display & Script', fallbackStack: HEAVY_DISPLAY },
  { family: 'Brush Script MT', label: 'Brush Script MT', category: 'Display & Script', fallbackStack: SCRIPT },
  { family: 'Castellar', label: 'Castellar', category: 'Display & Script', fallbackStack: MODERN_SERIF },
  { family: 'Chiller', label: 'Chiller', category: 'Display & Script', fallbackStack: HANDWRITING },
  { family: 'Colonna MT', label: 'Colonna MT', category: 'Display & Script', fallbackStack: MODERN_SERIF },
  { family: 'Cooper Black', label: 'Cooper Black', category: 'Display & Script', fallbackStack: HEAVY_DISPLAY },
  { family: 'Copperplate Gothic Bold', label: 'Copperplate Gothic Bold', category: 'Display & Script', fallbackStack: SERIF },
  { family: 'Copperplate Gothic Light', label: 'Copperplate Gothic Light', category: 'Display & Script', fallbackStack: SERIF },
  { family: 'Curlz MT', label: 'Curlz MT', category: 'Display & Script', fallbackStack: HANDWRITING },
  { family: 'Edwardian Script ITC', label: 'Edwardian Script ITC', category: 'Display & Script', fallbackStack: SCRIPT },
  { family: 'Elephant', label: 'Elephant', category: 'Display & Script', fallbackStack: MODERN_SERIF },
  { family: 'Engravers MT', label: 'Engravers MT', category: 'Display & Script', fallbackStack: SERIF },
  { family: 'Felix Titling', label: 'Felix Titling', category: 'Display & Script', fallbackStack: BOOK_SERIF },
  { family: 'Forte', label: 'Forte', category: 'Display & Script', fallbackStack: SCRIPT },
  { family: 'Freestyle Script', label: 'Freestyle Script', category: 'Display & Script', fallbackStack: SCRIPT },
  { family: 'French Script MT', label: 'French Script MT', category: 'Display & Script', fallbackStack: SCRIPT },
  { family: 'Gabriola', label: 'Gabriola', category: 'Display & Script', fallbackStack: SCRIPT },
  { family: 'Gigi', label: 'Gigi', category: 'Display & Script', fallbackStack: HANDWRITING },
  { family: 'Goudy Stout', label: 'Goudy Stout', category: 'Display & Script', fallbackStack: HEAVY_DISPLAY },
  { family: 'Haettenschweiler', label: 'Haettenschweiler', category: 'Display & Script', fallbackStack: CONDENSED },
  { family: 'Harlow Solid Italic', label: 'Harlow Solid Italic', category: 'Display & Script', fallbackStack: SCRIPT },
  { family: 'Harrington', label: 'Harrington', category: 'Display & Script', fallbackStack: BOOK_SERIF },
  { family: 'Informal Roman', label: 'Informal Roman', category: 'Display & Script', fallbackStack: HANDWRITING },
  { family: 'Ink Free', label: 'Ink Free', category: 'Display & Script', fallbackStack: HANDWRITING },
  { family: 'Jokerman', label: 'Jokerman', category: 'Display & Script', fallbackStack: HANDWRITING },
  { family: 'Juice ITC', label: 'Juice ITC', category: 'Display & Script', fallbackStack: HANDWRITING },
  { family: 'Kristen ITC', label: 'Kristen ITC', category: 'Display & Script', fallbackStack: HANDWRITING },
  { family: 'Kunstler Script', label: 'Kunstler Script', category: 'Display & Script', fallbackStack: SCRIPT },
  { family: 'Lucida Calligraphy', label: 'Lucida Calligraphy', category: 'Display & Script', fallbackStack: SCRIPT },
  { family: 'Lucida Handwriting', label: 'Lucida Handwriting', category: 'Display & Script', fallbackStack: SCRIPT },
  { family: 'Magneto', label: 'Magneto', category: 'Display & Script', fallbackStack: SCRIPT },
  { family: 'Matura MT Script Capitals', label: 'Matura MT Script Capitals', category: 'Display & Script', fallbackStack: SCRIPT },
  { family: 'Mistral', label: 'Mistral', category: 'Display & Script', fallbackStack: SCRIPT },
  { family: 'Monotype Corsiva', label: 'Monotype Corsiva', category: 'Display & Script', fallbackStack: SCRIPT },
  { family: 'MV Boli', label: 'MV Boli', category: 'Display & Script', fallbackStack: HANDWRITING },
  { family: 'Niagara Engraved', label: 'Niagara Engraved', category: 'Display & Script', fallbackStack: CONDENSED },
  { family: 'Niagara Solid', label: 'Niagara Solid', category: 'Display & Script', fallbackStack: CONDENSED },
  { family: 'Old English Text MT', label: 'Old English Text MT', category: 'Display & Script', fallbackStack: GOTHIC },
  { family: 'Onyx', label: 'Onyx', category: 'Display & Script', fallbackStack: CONDENSED },
  { family: 'Palace Script MT', label: 'Palace Script MT', category: 'Display & Script', fallbackStack: SCRIPT },
  { family: 'Papyrus', label: 'Papyrus', category: 'Display & Script', fallbackStack: HANDWRITING },
  { family: 'Parchment', label: 'Parchment', category: 'Display & Script', fallbackStack: SCRIPT },
  { family: 'Playbill', label: 'Playbill', category: 'Display & Script', fallbackStack: CONDENSED },
  { family: 'Pristina', label: 'Pristina', category: 'Display & Script', fallbackStack: SCRIPT },
  { family: 'Rage Italic', label: 'Rage Italic', category: 'Display & Script', fallbackStack: SCRIPT },
  { family: 'Ravie', label: 'Ravie', category: 'Display & Script', fallbackStack: HEAVY_DISPLAY },
  { family: 'Segoe Print', label: 'Segoe Print', category: 'Display & Script', fallbackStack: HANDWRITING },
  { family: 'Segoe Script', label: 'Segoe Script', category: 'Display & Script', fallbackStack: SCRIPT },
  { family: 'Showcard Gothic', label: 'Showcard Gothic', category: 'Display & Script', fallbackStack: HEAVY_DISPLAY },
  { family: 'Snap ITC', label: 'Snap ITC', category: 'Display & Script', fallbackStack: HEAVY_DISPLAY },
  { family: 'Stencil', label: 'Stencil', category: 'Display & Script', fallbackStack: HEAVY_DISPLAY },
  { family: 'Tempus Sans ITC', label: 'Tempus Sans ITC', category: 'Display & Script', fallbackStack: HANDWRITING },
  { family: 'Viner Hand ITC', label: 'Viner Hand ITC', category: 'Display & Script', fallbackStack: HANDWRITING },
  { family: 'Vivaldi', label: 'Vivaldi', category: 'Display & Script', fallbackStack: SCRIPT },
  { family: 'Vladimir Script', label: 'Vladimir Script', category: 'Display & Script', fallbackStack: SCRIPT },
  { family: 'Wide Latin', label: 'Wide Latin', category: 'Display & Script', fallbackStack: HEAVY_DISPLAY },
  { family: 'Webdings', label: 'Webdings', category: 'Display & Script', fallbackStack: SANS },
  { family: 'Wingdings', label: 'Wingdings', category: 'Display & Script', fallbackStack: SANS },
  { family: 'Symbol', label: 'Symbol', category: 'Display & Script', fallbackStack: SERIF },
  { family: 'Marlett', label: 'Marlett', category: 'Display & Script', fallbackStack: SANS },

  // MS Word Monospace Fonts
  { family: 'Aptos Mono', label: 'Aptos Mono', category: 'MS Word Mono', fallbackStack: MONO },
  { family: 'Consolas', label: 'Consolas', category: 'MS Word Mono', fallbackStack: MONO },
  { family: 'Courier New', label: 'Courier New', category: 'MS Word Mono', fallbackStack: MONO },
  { family: 'Cascadia Code', label: 'Cascadia Code', category: 'MS Word Mono', fallbackStack: MONO },
  { family: 'Cascadia Mono', label: 'Cascadia Mono', category: 'MS Word Mono', fallbackStack: MONO },
  { family: 'Lucida Console', label: 'Lucida Console', category: 'MS Word Mono', fallbackStack: MONO },
  { family: 'Lucida Sans Typewriter', label: 'Lucida Sans Typewriter', category: 'MS Word Mono', fallbackStack: MONO },
  { family: 'OCR A Extended', label: 'OCR A Extended', category: 'MS Word Mono', fallbackStack: MONO },
];

export const ALL_BUILTIN_FONTS: FontOption[] = [...STUDIO_FONTS, ...MS_WORD_FONTS];

const BUILTIN_MAP = new Map<string, FontOption>(
  ALL_BUILTIN_FONTS.map((f) => [f.family.toLowerCase(), f])
);

export const FONT_FILE_INPUT_ACCEPT: string | undefined =
  typeof navigator !== 'undefined' && /android/i.test(navigator.userAgent)
    ? undefined
    : '.ttf,.otf,.woff,.woff2,.ttc,.dfont,.TTF,.OTF,.WOFF,.WOFF2,.TTC,font/ttf,font/otf,font/woff,font/woff2,font/sfnt,application/font-sfnt,application/x-font-ttf,application/x-font-truetype,application/x-font-opentype,application/font-woff,application/font-woff2,application/octet-stream';

const loadedCustomFontIds = new Set<string>();
const customFontBlobUrls = new Map<string, string>();
const fallbackOpentypeFonts = new Map<string, opentype.Font>();
const fallbackIdToFamily = new Map<string, string>();

export function getFallbackOpentypeFont(fontFamily: string): opentype.Font | undefined {
  const clean = (fontFamily || '').replace(/["'\\]/g, '').trim().toLowerCase();
  return clean ? fallbackOpentypeFonts.get(clean) : undefined;
}

function toArrayBufferCopy(raw: ArrayBuffer | ArrayBufferView): ArrayBuffer {
  if (raw instanceof ArrayBuffer) {
    return raw.slice(0);
  }
  const copy = new Uint8Array(raw.byteLength);
  copy.set(new Uint8Array(raw.buffer, raw.byteOffset, raw.byteLength));
  return copy.buffer;
}

function getFontMimeAndHint(format: string): { mime: string; formatHint: string } {
  switch (format.toLowerCase()) {
    case 'otf':
      return { mime: 'font/otf', formatHint: 'opentype' };
    case 'woff':
      return { mime: 'font/woff', formatHint: 'woff' };
    case 'woff2':
      return { mime: 'font/woff2', formatHint: 'woff2' };
    case 'ttf':
    default:
      return { mime: 'font/ttf', formatHint: 'truetype' };
  }
}

function sanitizeCssFamily(family: string): string {
  return family.replace(/["'\\;{}<>]/g, '').trim() || 'Custom Font';
}

function extractFirstFontFromTtc(buffer: ArrayBuffer): ArrayBuffer | null {
  try {
    if (buffer.byteLength < 16) return null;
    const view = new DataView(buffer);
    if (view.getUint32(0, false) !== 0x74746366) return null; // 'ttcf'
    const numFonts = view.getUint32(8, false);
    if (numFonts < 1) return null;
    const faceOffset = view.getUint32(12, false);
    if (faceOffset + 12 > buffer.byteLength) return null;

    const numTables = view.getUint16(faceOffset + 4, false);
    const dirEnd = faceOffset + 12 + numTables * 16;
    if (numTables === 0 || dirEnd > buffer.byteLength) return null;

    const headerSize = 12 + numTables * 16;
    let totalSize = headerSize;
    const tables: Array<{ tag: number; checkSum: number; offset: number; length: number; paddedLen: number }> = [];

    for (let i = 0; i < numTables; i++) {
      const recOff = faceOffset + 12 + i * 16;
      const tag = view.getUint32(recOff, false);
      const checkSum = view.getUint32(recOff + 4, false);
      const offset = view.getUint32(recOff + 8, false);
      const length = view.getUint32(recOff + 12, false);
      if (offset + length > buffer.byteLength) return null;
      const paddedLen = (length + 3) & ~3;
      tables.push({ tag, checkSum, offset, length, paddedLen });
      totalSize += paddedLen;
    }

    const out = new ArrayBuffer(totalSize);
    const outBytes = new Uint8Array(out);
    const outView = new DataView(out);
    outBytes.set(new Uint8Array(buffer, faceOffset, 12), 0);

    let cursor = headerSize;
    for (let i = 0; i < tables.length; i++) {
      const tbl = tables[i];
      const recOut = 12 + i * 16;
      outView.setUint32(recOut, tbl.tag, false);
      outView.setUint32(recOut + 4, tbl.checkSum, false);
      outView.setUint32(recOut + 8, cursor, false);
      outView.setUint32(recOut + 12, tbl.length, false);
      outBytes.set(new Uint8Array(buffer, tbl.offset, tbl.length), cursor);
      cursor += tbl.paddedLen;
    }
    return out;
  } catch {
    return null;
  }
}

function tryParseAndRepairFont(
  buffer: ArrayBuffer,
  familyName: string
): { font: opentype.Font; repairedBuffer: ArrayBuffer | null } | null {
  try {
    const font = opentype.parse(buffer, { lowMemory: false });
    if (!font || (font.numGlyphs <= 0 && !font.unitsPerEm)) {
      return null;
    }
    let repairedBuffer: ArrayBuffer | null = null;
    try {
      if (!font.names) {
        (font as unknown as { names: Record<string, unknown> }).names = {};
      }
      if (!font.names.fontFamily || !font.names.fontFamily.en) {
        font.names.fontFamily = { ...(font.names.fontFamily || {}), en: familyName };
      }
      if (!font.names.fontSubfamily || !font.names.fontSubfamily.en) {
        font.names.fontSubfamily = { ...(font.names.fontSubfamily || {}), en: 'Regular' };
      }
      if (!font.unitsPerEm || !Number.isFinite(font.unitsPerEm)) {
        font.unitsPerEm = 1000;
      }
      if (!Number.isFinite(font.ascender) || font.ascender === 0) {
        font.ascender = Math.round(font.unitsPerEm * 0.8);
      }
      if (!Number.isFinite(font.descender)) {
        font.descender = -Math.round(font.unitsPerEm * 0.2);
      }
      repairedBuffer = font.toArrayBuffer();
    } catch {
      repairedBuffer = null;
    }
    return { font, repairedBuffer };
  } catch {
    return null;
  }
}

export function unloadCustomFontFace(fontId: string): void {
  loadedCustomFontIds.delete(fontId);
  const mappedFamily = fallbackIdToFamily.get(fontId);
  if (mappedFamily) {
    fallbackOpentypeFonts.delete(mappedFamily);
    fallbackIdToFamily.delete(fontId);
  }
  const blobUrl = customFontBlobUrls.get(fontId);
  if (blobUrl) {
    URL.revokeObjectURL(blobUrl);
    customFontBlobUrls.delete(fontId);
  }
  if (typeof document !== 'undefined') {
    document
      .querySelectorAll(`style[data-custom-font-id="${fontId}"]`)
      .forEach((el) => el.remove());
  }
}

async function tryLoadNativeFontFace(
  recordId: string,
  cleanFamily: string,
  buf: ArrayBuffer,
  mime: string,
  formatHint: string
): Promise<boolean> {
  const quotedFamily = `"${cleanFamily}"`;
  const tryFontFace = async (familyArg: string, srcArg: ArrayBuffer | string): Promise<boolean> => {
    try {
      const face = new FontFace(familyArg, srcArg);
      const loaded = await face.load();
      document.fonts.add(loaded);
      return true;
    } catch {
      return false;
    }
  };

  // 1. Direct ArrayBuffer load (unquoted for Chrome, quoted for WebKit/Safari with digit-leading names)
  if (await tryFontFace(cleanFamily, buf.slice(0))) return true;
  if (await tryFontFace(quotedFamily, buf.slice(0))) return true;

  // 2. Blob URL FontFace load (workaround for WebViews where ArrayBuffer FontFace source fails)
  const existingBlobUrl = customFontBlobUrls.get(recordId);
  if (existingBlobUrl) {
    URL.revokeObjectURL(existingBlobUrl);
  }
  const blobUrl = URL.createObjectURL(new Blob([buf], { type: mime }));
  customFontBlobUrls.set(recordId, blobUrl);

  if (await tryFontFace(cleanFamily, `url("${blobUrl}")`)) return true;
  if (await tryFontFace(quotedFamily, `url("${blobUrl}")`)) return true;

  // 3. Injected @font-face CSS rule fallback
  if (typeof document !== 'undefined' && document.head) {
    try {
      document.head
        .querySelectorAll(`style[data-custom-font-id="${recordId}"]`)
        .forEach((el) => el.remove());
      const style = document.createElement('style');
      style.setAttribute('data-custom-font-id', recordId);
      style.textContent = `@font-face { font-family: "${cleanFamily}"; src: url("${blobUrl}") format("${formatHint}"); font-display: swap; }`;
      document.head.appendChild(style);
      const loadedList = await document.fonts.load(`16px "${cleanFamily}"`);
      if (loadedList.length > 0) {
        return true;
      }
      style.remove();
    } catch {
      // ignore
    }
  }

  return false;
}

export async function loadCustomFontFace(record: CustomFontRecord): Promise<boolean> {
  if (typeof window === 'undefined' || typeof FontFace === 'undefined') return false;
  if (loadedCustomFontIds.has(record.id)) return true;

  const buf = toArrayBufferCopy(record.data as ArrayBuffer | ArrayBufferView);
  const cleanFamily = sanitizeCssFamily(record.family);
  const { mime, formatHint } = getFontMimeAndHint(record.format);

  // Fast path: native browser FontFace / @font-face
  if (await tryLoadNativeFontFace(record.id, cleanFamily, buf, mime, formatHint)) {
    loadedCustomFontIds.add(record.id);
    return true;
  }

  // Unpack TrueType Collections (.ttc) into standalone SFNT face 0 if applicable
  let candidateBuf = buf;
  if (buf.byteLength >= 16) {
    const view = new DataView(buf);
    if (view.getUint32(0, false) === 0x74746366) {
      const unpacked = extractFirstFontFromTtc(buf);
      if (unpacked) {
        candidateBuf = unpacked;
        if (await tryLoadNativeFontFace(record.id, cleanFamily, unpacked, 'font/ttf', 'truetype')) {
          record.data = unpacked;
          record.format = 'ttf';
          loadedCustomFontIds.add(record.id);
          return true;
        }
      }
    }
  }

  // Repair legacy / retro SFNT font tables (e.g. 8bit operator JVE.ttf) with opentype.js
  const parsed = tryParseAndRepairFont(candidateBuf, cleanFamily);
  if (parsed) {
    if (parsed.repairedBuffer) {
      if (
        await tryLoadNativeFontFace(
          record.id,
          cleanFamily,
          parsed.repairedBuffer,
          'font/ttf',
          'truetype'
        )
      ) {
        record.data = parsed.repairedBuffer;
        record.format = 'ttf';
        loadedCustomFontIds.add(record.id);
        return true;
      }
    }

    // Universal vector path fallback: renders glyph outlines directly in Canvas2D even if browser OTS rejects the binary
    const key = cleanFamily.toLowerCase();
    fallbackOpentypeFonts.set(key, parsed.font);
    fallbackIdToFamily.set(record.id, key);
    loadedCustomFontIds.add(record.id);
    return true;
  }

  return false;
}

export async function readFontFileToRecord(
  file: File,
  existingFamilies: string[]
): Promise<CustomFontRecord> {
  const data = await file.arrayBuffer();
  if (data.byteLength < 12) {
    throw new Error(`"${file.name}" is empty or too small to be a valid font file.`);
  }

  const view = new DataView(data);
  const magic = view.getUint32(0, false);

  // Detect common non-font files accidentally picked (e.g. .zip archives or HTML pages)
  if (magic === 0x504b0304 || magic === 0x504b0506) {
    throw new Error(`"${file.name}" is a ZIP archive. Extract it first and select the .ttf or .otf file inside.`);
  }
  const headText = new TextDecoder().decode(new Uint8Array(data, 0, Math.min(32, data.byteLength))).trimStart();
  if (headText.startsWith('<!') || headText.toLowerCase().startsWith('<html')) {
    throw new Error(`"${file.name}" is an HTML webpage, not a font binary.`);
  }

  const extMatch = /\.([a-z0-9]+)$/i.exec(file.name);
  let ext = extMatch ? extMatch[1].toLowerCase() : '';

  // Infer format from binary magic bytes if filename extension is missing/ambiguous
  if (magic === 0x774f4646) ext = 'woff'; // 'wOFF'
  else if (magic === 0x774f4632) ext = 'woff2'; // 'wOF2'
  else if (magic === 0x4f54544f) ext = 'otf'; // 'OTTO'
  else if (magic === 0x00010000 || magic === 0x74727565 || magic === 0x74797031) ext = ext || 'ttf';
  else if (magic === 0x74746366) ext = 'ttc'; // 'ttcf'

  const validExts = new Set(['ttf', 'otf', 'woff', 'woff2', 'ttc', 'dfont']);
  const validMagics = new Set([
    0x00010000, // TrueType SFNT
    0x4f54544f, // OpenType CFF ('OTTO')
    0x74727565, // Apple TrueType ('true')
    0x74797031, // PostScript Type 1 SFNT ('typ1')
    0x774f4646, // WOFF1 ('wOFF')
    0x774f4632, // WOFF2 ('wOF2')
    0x74746366, // TrueType Collection ('ttcf')
  ]);

  let preParsedFont: opentype.Font | null = null;
  if (!validMagics.has(magic) && !validExts.has(ext)) {
    try {
      preParsedFont = opentype.parse(data, { lowMemory: false });
      ext = ext || 'ttf';
    } catch {
      throw new Error(`"${file.name}" is not a recognizable font file (.ttf, .otf, .woff, .woff2, .ttc).`);
    }
  }

  let baseRaw = file.name
    .replace(/\.[^/.]+$/, '')
    .replace(/_/g, ' ')
    .replace(/["'\\;{}<>]/g, '')
    .replace(/\s+/g, ' ')
    .trim();

  // If Android MediaStore provided an opaque numeric ID filename, read the internal font family name
  if (!baseRaw || /^\d+$/.test(baseRaw)) {
    try {
      const f = preParsedFont || opentype.parse(data, { lowMemory: false });
      const internal = f.getEnglishName?.('fontFamily') || f.names?.fontFamily?.en;
      if (internal && internal.trim()) {
        baseRaw = sanitizeCssFamily(internal);
      }
    } catch {
      // ignore
    }
  }

  const baseName = baseRaw || 'Custom Font';

  const existingSet = new Set(existingFamilies.map((f) => f.toLowerCase()));
  let family = baseName;
  let counter = 2;
  while (existingSet.has(family.toLowerCase())) {
    family = `${baseName} ${counter}`;
    counter += 1;
  }

  const record: CustomFontRecord = {
    id: uid('font'),
    family,
    fileName: file.name,
    format: ext || 'ttf',
    data,
    createdAt: Date.now(),
  };

  const ok = await loadCustomFontFace(record);
  if (!ok) {
    unloadCustomFontFace(record.id);
    throw new Error(`Could not parse "${file.name}". Supported formats: .ttf, .otf, .woff, .woff2, .ttc.`);
  }
  return record;
}

export function buildCanvasFontCss(fontFamily: string): string {
  const clean = (fontFamily || 'Outfit').replace(/["'\\]/g, '').trim() || 'Outfit';
  const found = BUILTIN_MAP.get(clean.toLowerCase());
  if (found) {
    return `"${clean}", ${found.fallbackStack}`;
  }
  return `"${clean}", sans-serif`;
}

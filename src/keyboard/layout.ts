/**
 * Accurate physical 87-key ANSI Tenkeyless (TKL) keyboard geometry
 * for the Cosmic Byte Firefly CB-GK-37.
 *
 * Every main-block row sums to exactly 15.00u, followed by a 0.25u physical gap
 * and a 3.00u navigation/arrow cluster (total width = 18.25u, height = 6.25u).
 */

export type KeyGroup = 'function' | 'number' | 'alpha' | 'modifier' | 'nav' | 'arrow';

export interface KeyDef {
  readonly keyId: string;
  readonly label: string;
  readonly subLabel?: string;
  readonly x: number; // Left edge in key units (u)
  readonly y: number; // Top edge in key units (u)
  readonly w: number; // Width in key units (u)
  readonly h: number; // Height in key units (u)
  readonly row: number; // Logical row 0..5
  readonly group: KeyGroup;
}

type GapSpec = readonly ['_gap', number];
type KeySpec = readonly [string, string, number, KeyGroup, string?];
type RowSpec = GapSpec | KeySpec;

export function buildGk37Layout(): KeyDef[] {
  const keys: KeyDef[] = [];

  const addRow = (rowIdx: number, y: number, items: RowSpec[]) => {
    let x = 0;
    for (const item of items) {
      if (item.length === 2) {
        x += item[1];
        continue;
      }
      const [keyId, label, w, group, subLabel] = item;
      keys.push({
        keyId,
        label,
        subLabel,
        x: Math.round(x * 10000) / 10000,
        y: Math.round(y * 10000) / 10000,
        w,
        h: 1.0,
        row: rowIdx,
        group,
      });
      x += w;
    }
  };

  // Row 0: Function Row (y=0.0, 0.25u extra separation below before number row)
  addRow(0, 0.0, [
    ['ESC', 'Esc', 1.0, 'function'],
    ['_gap', 1.0],
    ['F1', 'F1', 1.0, 'function'],
    ['F2', 'F2', 1.0, 'function'],
    ['F3', 'F3', 1.0, 'function'],
    ['F4', 'F4', 1.0, 'function'],
    ['_gap', 0.5],
    ['F5', 'F5', 1.0, 'function'],
    ['F6', 'F6', 1.0, 'function'],
    ['F7', 'F7', 1.0, 'function'],
    ['F8', 'F8', 1.0, 'function'],
    ['_gap', 0.5],
    ['F9', 'F9', 1.0, 'function'],
    ['F10', 'F10', 1.0, 'function'],
    ['F11', 'F11', 1.0, 'function'],
    ['F12', 'F12', 1.0, 'function'],
    ['_gap', 0.25],
    ['PRTSC', 'PrtSc', 1.0, 'nav'],
    ['SCRLK', 'ScrLk', 1.0, 'nav'],
    ['PAUSE', 'Pause', 1.0, 'nav'],
  ]);

  // Row 1: Number Row (y=1.25)
  addRow(1, 1.25, [
    ['GRAVE', '`', 1.0, 'number', '~'],
    ['1', '1', 1.0, 'number', '!'],
    ['2', '2', 1.0, 'number', '@'],
    ['3', '3', 1.0, 'number', '#'],
    ['4', '4', 1.0, 'number', '$'],
    ['5', '5', 1.0, 'number', '%'],
    ['6', '6', 1.0, 'number', '^'],
    ['7', '7', 1.0, 'number', '&'],
    ['8', '8', 1.0, 'number', '*'],
    ['9', '9', 1.0, 'number', '('],
    ['0', '0', 1.0, 'number', ')'],
    ['MINUS', '-', 1.0, 'number', '_'],
    ['EQUAL', '=', 1.0, 'number', '+'],
    ['BKSP', 'Backspace', 2.0, 'modifier'],
    ['_gap', 0.25],
    ['INS', 'Ins', 1.0, 'nav'],
    ['HOME', 'Home', 1.0, 'nav'],
    ['PGUP', 'PgUp', 1.0, 'nav'],
  ]);

  // Row 2: QWERTY Row (y=2.25)
  addRow(2, 2.25, [
    ['TAB', 'Tab', 1.5, 'modifier'],
    ['Q', 'Q', 1.0, 'alpha'],
    ['W', 'W', 1.0, 'alpha'],
    ['E', 'E', 1.0, 'alpha'],
    ['R', 'R', 1.0, 'alpha'],
    ['T', 'T', 1.0, 'alpha'],
    ['Y', 'Y', 1.0, 'alpha'],
    ['U', 'U', 1.0, 'alpha'],
    ['I', 'I', 1.0, 'alpha'],
    ['O', 'O', 1.0, 'alpha'],
    ['P', 'P', 1.0, 'alpha'],
    ['LBRACK', '[', 1.0, 'alpha', '{'],
    ['RBRACK', ']', 1.0, 'alpha', '}'],
    ['BSLASH', '\\', 1.5, 'alpha', '|'],
    ['_gap', 0.25],
    ['DEL', 'Del', 1.0, 'nav'],
    ['END', 'End', 1.0, 'nav'],
    ['PGDN', 'PgDn', 1.0, 'nav'],
  ]);

  // Row 3: Home Row (y=3.25)
  addRow(3, 3.25, [
    ['CAPS', 'Caps', 1.75, 'modifier'],
    ['A', 'A', 1.0, 'alpha'],
    ['S', 'S', 1.0, 'alpha'],
    ['D', 'D', 1.0, 'alpha'],
    ['F', 'F', 1.0, 'alpha'],
    ['G', 'G', 1.0, 'alpha'],
    ['H', 'H', 1.0, 'alpha'],
    ['J', 'J', 1.0, 'alpha'],
    ['K', 'K', 1.0, 'alpha'],
    ['L', 'L', 1.0, 'alpha'],
    ['SEMI', ';', 1.0, 'alpha', ':'],
    ['QUOTE', "'", 1.0, 'alpha', '"'],
    ['ENTER', 'Enter', 2.25, 'modifier'],
  ]);

  // Row 4: Shift Row (y=4.25)
  addRow(4, 4.25, [
    ['LSHIFT', 'Shift', 2.25, 'modifier'],
    ['Z', 'Z', 1.0, 'alpha'],
    ['X', 'X', 1.0, 'alpha'],
    ['C', 'C', 1.0, 'alpha'],
    ['V', 'V', 1.0, 'alpha'],
    ['B', 'B', 1.0, 'alpha'],
    ['N', 'N', 1.0, 'alpha'],
    ['M', 'M', 1.0, 'alpha'],
    ['COMMA', ',', 1.0, 'alpha', '<'],
    ['DOT', '.', 1.0, 'alpha', '>'],
    ['SLASH', '/', 1.0, 'alpha', '?'],
    ['RSHIFT', 'Shift', 2.75, 'modifier'],
    ['_gap', 1.25],
    ['UP', '▲', 1.0, 'arrow'],
  ]);

  // Row 5: Bottom Modifier Row (y=5.25)
  addRow(5, 5.25, [
    ['LCTRL', 'Ctrl', 1.25, 'modifier'],
    ['LWIN', 'Win', 1.25, 'modifier'],
    ['LALT', 'Alt', 1.25, 'modifier'],
    ['SPACE', 'Space', 6.25, 'modifier'],
    ['RALT', 'Alt', 1.25, 'modifier'],
    ['FN', 'Fn', 1.25, 'modifier'],
    ['MENU', 'App', 1.25, 'modifier'],
    ['RCTRL', 'Ctrl', 1.25, 'modifier'],
    ['_gap', 0.25],
    ['LEFT', '◀', 1.0, 'arrow'],
    ['DOWN', '▼', 1.0, 'arrow'],
    ['RIGHT', '▶', 1.0, 'arrow'],
  ]);

  return keys;
}

export const GK37_KEYS: KeyDef[] = buildGk37Layout();
export const GK37_KEY_MAP: Record<string, KeyDef> = Object.fromEntries(
  GK37_KEYS.map((k) => [k.keyId, k])
);
export const BOARD_WIDTH_U = 18.25;
export const BOARD_HEIGHT_U = 6.25;

export const ROW_LABELS: Record<number, string> = {
  0: 'Function Row',
  1: 'Number Row',
  2: 'QWERTY Row',
  3: 'Home Row',
  4: 'Shift Row',
  5: 'Bottom Row',
};

export const GROUP_LABELS: Record<KeyGroup, string> = {
  function: 'Function Keys',
  number: 'Number Row',
  alpha: 'Alphanumeric',
  modifier: 'Modifiers',
  nav: 'Navigation Cluster',
  arrow: 'Arrow Keys',
};

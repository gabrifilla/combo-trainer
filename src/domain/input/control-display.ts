import type { ControlDisplayLayout, Direction, TekkenButton } from '@/domain/training/types';
import type { InputBindings, LogicalInput } from '@/types/combo';

const directionLabels: Record<Direction, string> = {
  N: 'N',
  u: 'u',
  d: 'd',
  b: 'b',
  f: 'f',
  ub: 'ub',
  uf: 'uf',
  db: 'db',
  df: 'df',
};

const buttonLabels: Record<Exclude<ControlDisplayLayout, 'keyboard'>, Record<TekkenButton, string>> = {
  tekken: {
    1: '1',
    2: '2',
    3: '3',
    4: '4',
  },
  xbox: {
    1: 'X',
    2: 'Y',
    3: 'A',
    4: 'B',
  },
  playstation: {
    1: 'Square',
    2: 'Triangle',
    3: 'Cross',
    4: 'Circle',
  },
  arcade: {
    1: 'LP',
    2: 'RP',
    3: 'LK',
    4: 'RK',
  },
};

function logicalForButton(button: TekkenButton): LogicalInput {
  return button;
}

function formatKeyboardCode(code: string) {
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  if (code.startsWith('Arrow')) return code.replace('Arrow', '');
  if (code === 'Space') return 'Space';
  return code;
}

export function displayButton(button: TekkenButton, layout: ControlDisplayLayout, bindings?: InputBindings) {
  if (layout === 'keyboard') {
    return bindings ? formatKeyboardCode(bindings.keyboard[logicalForButton(button)]) || button : button;
  }

  return buttonLabels[layout][button];
}

export function displayDirection(direction: Direction, _layout: ControlDisplayLayout) {
  return directionLabels[direction];
}

export function displayCommandParts(
  direction: Direction | undefined,
  buttons: TekkenButton[],
  layout: ControlDisplayLayout,
  bindings?: InputBindings,
) {
  const parts: string[] = [];
  if (direction && direction !== 'N') parts.push(displayDirection(direction, layout));
  parts.push(...buttons.map((button) => displayButton(button, layout, bindings)));
  return parts.length > 0 ? parts.join(' + ') : 'N';
}

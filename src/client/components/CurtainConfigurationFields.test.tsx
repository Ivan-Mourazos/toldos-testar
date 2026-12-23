import { renderToStaticMarkup } from 'react-dom/server';
import { expect, test } from 'vitest';
import { createAwning } from '../constants';
import { CurtainConfigurationFields } from './CurtainConfigurationFields';
import { ReadModeContext } from './ReadMode';
import type { Awning } from '../types';

test('el tubo se elige con ET y se ve en lectura', () => {
  const html = (patch: Partial<Awning>, read = false) => renderToStaticMarkup(
    <ReadModeContext.Provider value={read}>
      <CurtainConfigurationFields awning={{ ...createAwning(), model: 'CORTINA', curtainBottomFinish: 'ET', ...patch }}
        update={() => {}} missing={() => false} bodyAllowanceCm={40} />
    </ReadModeContext.Provider>);
  expect(html({ curtainBottomFinish: 'TUBO DE CARGA' })).not.toContain('Tubo de la E.T.');
  expect(html({ curtainEtTube: 'Ø30' })).toContain('+ 8 cm de ET');
  expect(html({ curtainEtTube: 'Ø50' }, true)).toContain('Ø50');
  expect(html({ curtainEtTube: 'Otro' })).toContain('Marca de la E.T. (cm)');
  expect(html({ curtainEtTube: 'Otro', curtainEtName: '60×40' }, true)).toContain('60×40');
});

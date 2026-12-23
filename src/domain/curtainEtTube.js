// Aumento bajo el terminado y marca desde el corte inferior, en cm.
const tubes = {
  'Ø30': [10, 18, 'TUBGA30MM0MM1,5', 'TAPTUBO30BLAN', 'TAPTUBO30NEGR'],
  'Ø40': [12, 21, 'TUBGA40MM0MM1,5', 'TAPTUBO40REBL16', 'TAPTUBO40RENE11'],
  'Ø45': [13, 22.5, 'TUBGA45MM0MM1,5', 'TAPTUBO45REBLAN', 'TAPTUBO45RENE11'],
  'Ø50': [14, 24, 'TUBGA50MM0MM1,5', 'TAPTUBO50REBL16', 'TAPTUBO50RENE11'],
  '40×20': [12, 22, 'TUBGA40MM20MM2MM', 'TAPTUBO4X2BLAN', 'TAPTUBO4X2NEGR']
};
export const curtainEtOptions = [...Object.keys(tubes), 'Otro'];

/** @returns {Required<Pick<import('../client/types').Awning, 'curtainEtTube' | 'curtainEtName' | 'curtainEtIncreaseCm' | 'curtainEtMarkCm'>>} */
export function curtainEtFields(source = {}) {
  const curtainEtTube = curtainEtOptions.includes(source.curtainEtTube) ? source.curtainEtTube : 'Ø40';
  const custom = curtainEtTube === 'Otro';
  return {
    curtainEtTube,
    curtainEtName: custom ? String(source.curtainEtName || '').trim() : '',
    curtainEtIncreaseCm: custom ? finiteOrNull(source.curtainEtIncreaseCm) : null,
    curtainEtMarkCm: custom ? finiteOrNull(source.curtainEtMarkCm) : null
  };
}

function finiteOrNull(value) {
  return value == null || value === '' || !Number.isFinite(Number(value)) ? null : Number(value);
}

export function curtainEtTube(source = {}) {
  const fields = curtainEtFields(source);
  const type = fields.curtainEtTube;
  const [increase, mark, code, white, black] = tubes[type] || [fields.curtainEtIncreaseCm, fields.curtainEtMarkCm, '', '', ''];
  return { name: type === 'Otro' ? fields.curtainEtName : type, increase, mark, code, white, black,
    line: mark - 4, allowance: increase == null ? 0 : increase - 2 };
}

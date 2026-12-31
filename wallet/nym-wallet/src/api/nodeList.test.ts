import { findNodes, readNode, shortKey, sortNodes } from './nodeList';

const raw = (over: object = {}) => ({
  node_id: 14,
  identity_key: '2HiYsVvFTxhVBbqRFGLCEsjqu3dTRGqPT3G3EwjuCTM5',
  bonded: true,
  total_stake: 260795748270,
  original_pledge: 266408785,
  uptime: 1,
  performance_score: 0.9996,
  uncapped_saturation: 1.0047,
  current_role: null,
  geoip: null,
  description: {
    declared_role: { entry: false, exit_ipr: false, exit_nr: false, mixnode: true },
    build_information: { build_version: '1.46.0' },
    auxiliary_details: { location: 'GR' },
  },
  self_description: { moniker: 'NYMers.com' },
  rewarding_details: {
    unique_delegations: 17,
    cost_params: { interval_operating_cost: { amount: '1000000000' }, profit_margin_percent: '0.2' },
  },
  ...over,
});

describe('node list', () => {
  it('takes the shown numbers out of a record', () => {
    expect(readNode(raw())).toMatchObject({
      id: 14,
      name: 'NYMers.com',
      country: 'GR',
      gateway: false,
      active: false,
      margin: 0.2,
      cost: 1000,
      stake: 260795.74827,
      saturation: 1.0047,
    });
  });

  it('skips broken records and cleans names', () => {
    expect(readNode(raw({ bonded: false }))).toBeUndefined();
    expect(readNode(raw({ identity_key: '<script>' }))).toBeUndefined();
    expect(readNode(null)).toBeUndefined();
    expect(readNode(raw({ self_description: { moniker: 'a\u202Eb\n' } }))?.name).toBe('ab');
    expect(readNode(raw({ performance_score: 'x', rewarding_details: null }))).toMatchObject({
      performance: 0,
      margin: 0,
    });
  });

  it('sorts both ways and finds by name, key and country', () => {
    const a = readNode(raw({ node_id: 1, performance_score: 0.5, self_description: { moniker: 'b' } }))!;
    const b = readNode(raw({ node_id: 2, performance_score: 0.9, self_description: { moniker: '' } }))!;
    const c = readNode(raw({ node_id: 3, performance_score: 0.7, self_description: { moniker: 'A' } }))!;
    const ids = (nodes: { id: number }[]) => nodes.map(({ id }) => id);
    expect(ids(sortNodes([a, b, c], { by: 'performance', down: true }))).toStrictEqual([2, 3, 1]);
    expect(ids(sortNodes([a, b, c], { by: 'performance', down: false }))).toStrictEqual([1, 3, 2]);
    expect(ids(sortNodes([a, b, c], { by: 'name', down: false }))).toStrictEqual([3, 1, 2]);
    expect(ids(findNodes([a, b, c], '3'))).toStrictEqual([3]);
    expect(findNodes([a, b, c], '2hiy')).toHaveLength(3);
    expect(findNodes([a, b, c], 'gr')).toHaveLength(3);
    expect(shortKey(a.key)).toBe('2HiY…CTM5');
  });
});

import { checkNodeName, findNodes, namesakes, readNode, shortKey, sortNodes } from './nodeList';
import { findExplorerNymNodeByIdentity } from './nodeStatus';

jest.mock('./nodeStatus', () => ({ getNodeStatusBaseUrl: () => '', findExplorerNymNodeByIdentity: jest.fn() }));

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

describe('a name put on another node', () => {
  const directory = findExplorerNymNodeByIdentity as jest.Mock;
  const shown = readNode(raw())!;

  it('is noticed when the directory knows the key under another name or number', async () => {
    directory.mockResolvedValueOnce({ node_id: 14, description: { moniker: 'Mallory' } });
    expect(await checkNodeName(shown)).toStrictEqual({ is: 'renamed', name: 'Mallory' });
    directory.mockResolvedValueOnce({ node_id: 15, description: { moniker: 'NYMers.com' } });
    expect(await checkNodeName(shown)).toMatchObject({ is: 'other' });
    directory.mockResolvedValueOnce({ node_id: 14, description: { moniker: ' NYMers.com ' } });
    expect(await checkNodeName(shown)).toStrictEqual({ is: 'same' });
  });

  it('does not matter for a node shown by its number', async () => {
    const bare = readNode(raw({ self_description: { moniker: 'N/A' } }))!;
    expect(bare.name).toBe('');
    directory.mockResolvedValueOnce({ node_id: 14, description: { moniker: 'put act make' } });
    expect(await checkNodeName(bare)).toStrictEqual({ is: 'same' });
  });

  it('is never reported as checked without an answer', async () => {
    directory.mockResolvedValueOnce(null);
    expect(await checkNodeName(shown)).toStrictEqual({ is: 'unknown' });
    directory.mockResolvedValueOnce({ node_id: 14, description: null });
    expect(await checkNodeName(shown)).toStrictEqual({ is: 'nameless' });
    directory.mockRejectedValueOnce(new Error('offline'));
    expect(await checkNodeName(shown)).toStrictEqual({ is: 'unknown' });
  });

  it('counts nodes whose names look the same', () => {
    const key = (c: string) => shown.key.slice(0, -1) + c;
    const twin = readNode(raw({ node_id: 2, identity_key: key('A'), self_description: { moniker: 'NYМеrs com' } }))!;
    const far = readNode(raw({ node_id: 3, identity_key: key('B'), self_description: { moniker: 'Other' } }))!;
    const bare = readNode(raw({ node_id: 4, identity_key: key('C'), self_description: null }))!;
    expect(namesakes([shown, twin, far, bare], shown)).toStrictEqual([twin]);
    expect(namesakes([shown, twin, far, bare], bare)).toStrictEqual([]);
  });
});

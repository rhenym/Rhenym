import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Alert, Box, Button, ButtonBase, CircularProgress, Dialog, InputBase, Stack, Typography } from '@mui/material';
import { ArrowBack, Search } from '@mui/icons-material';
import {
  checkNodeName,
  fetchNodeList,
  findNodes,
  type ListedNode,
  namesakes,
  type NodeSort,
  type NodeSortKey,
  shortKey,
  sortNodes,
} from 'src/api/nodeList';
import type { Network } from 'src/types';
import { TauriLink as Link } from 'src/components/TauriLinkWrapper';
import { SimpleModal } from '../Modals/SimpleModal';
import { NodeStats } from './NodeStats';

const ROW = 36;
const COLUMNS = '20px minmax(0, 1fr) 58px 29px 33px 28px 32px 37px';

const HEADERS: { by: NodeSortKey; short: string; full: string; number?: boolean }[] = [
  { by: 'name', short: 'Node', full: 'Name' },
  { by: 'key', short: 'Key', full: 'Identity key' },
  { by: 'performance', short: 'Perf.', full: 'Performance', number: true },
  { by: 'saturation', short: 'Sat.', full: 'Stake saturation', number: true },
  { by: 'margin', short: 'Marg.', full: 'Profit margin', number: true },
  { by: 'cost', short: 'Cost', full: 'Operating cost', number: true },
  { by: 'stake', short: 'Stake', full: 'Total stake', number: true },
];

const percent = (share: number) => `${Math.floor(share * 100 + 1e-6)}%`;
const compact = (value: number) => {
  if (value >= 1e6) return `${(value / 1e6).toFixed(1)}M`;
  if (value >= 1e4) return `${Math.round(value / 1e3)}k`;
  if (value >= 1e3) return `${(value / 1e3).toFixed(1).replace('.0', '')}k`;
  return String(Math.round(value));
};
const flag = (country: string) =>
  country ? String.fromCodePoint(...[...country].map((c) => 0x1f1a5 + c.charCodeAt(0))) : '';
const nym = (value: number) => `${Math.round(value).toLocaleString('en').replace(/,/g, ' ')} NYM`;

const performanceColor = ({ performance }: ListedNode) => {
  if (performance >= 0.9) return 'primary.main';
  return performance >= 0.6 ? 'warning.main' : 'error.main';
};

const NodeRow = React.memo(
  ({ node, top, onPick }: { node: ListedNode; top: number; onPick: (node: ListedNode) => void }) => (
    <ButtonBase
      onClick={() => onPick(node)}
      sx={{
        position: 'absolute',
        insetInline: 0,
        top,
        height: ROW,
        display: 'grid',
        gridTemplateColumns: COLUMNS,
        columnGap: '5px',
        alignItems: 'center',
        px: 1.25,
        fontSize: 11,
        fontVariantNumeric: 'tabular-nums',
        textAlign: 'start',
        borderBottom: '1px solid',
        borderColor: 'divider',
        '& > span': { overflow: 'hidden', whiteSpace: 'nowrap' },
        '& > .n': { textAlign: 'end' },
        '&:hover, &.Mui-focusVisible': { bgcolor: 'action.hover' },
      }}
    >
      <span>{flag(node.country)}</span>
      <Box component="span" dir="auto" sx={{ textOverflow: 'ellipsis', fontWeight: 600 }}>
        {node.name || `#${node.id}`}
      </Box>
      <Box component="span" dir="ltr" sx={{ fontFamily: 'monospace', fontSize: 10, color: 'text.secondary' }}>
        {shortKey(node.key)}
      </Box>
      <Box component="span" className="n" sx={{ color: performanceColor(node) }}>
        {percent(node.performance)}
      </Box>
      <Box component="span" className="n" sx={{ color: node.saturation > 1 ? 'error.main' : 'text.primary' }}>
        {percent(node.saturation)}
      </Box>
      <span className="n">{percent(node.margin)}</span>
      <span className="n">{compact(node.cost)}</span>
      <span className="n">{compact(node.stake)}</span>
    </ButtonBase>
  ),
);
NodeRow.displayName = 'NodeRow';

/** Only the rows in view are drawn: there are about nine hundred nodes. */
const Rows = ({ nodes, onPick }: { nodes: ListedNode[]; onPick: (node: ListedNode) => void }) => {
  const box = useRef<HTMLDivElement>(null);
  const [view, setView] = useState({ from: 0, count: 40 });

  const measure = useCallback(() => {
    if (!box.current) return;
    const { scrollTop, clientHeight } = box.current;
    const from = Math.max(0, Math.floor(scrollTop / ROW / 5) * 5 - 10);
    const count = Math.ceil(clientHeight / ROW) + 25;
    setView((was) => (was.from === from && was.count === count ? was : { from, count }));
  }, []);

  useEffect(() => {
    if (box.current) box.current.scrollTop = 0;
    measure();
  }, [nodes, measure]);

  useEffect(() => {
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [measure]);

  return (
    <Box ref={box} onScroll={measure} data-testid="node-list" sx={{ flex: 1, minHeight: 0, overflowY: 'auto' }}>
      <Box sx={{ position: 'relative', height: nodes.length * ROW }}>
        {nodes.slice(view.from, view.from + view.count).map((node, i) => (
          <NodeRow key={node.id} node={node} top={(view.from + i) * ROW} onPick={onPick} />
        ))}
      </Box>
    </Box>
  );
};

type NodeCardProps = {
  node: ListedNode;
  network?: Network;
  /** How many other nodes have a name that looks the same. */
  twins: number;
  explorerUrl: string;
  onClose: () => void;
  onSelect: (node: ListedNode) => void;
};

const NodeCard = ({ node, network, twins, explorerUrl, onClose, onSelect }: NodeCardProps) => {
  const {
    data: check,
    isFetching,
    refetch,
  } = useQuery({
    queryKey: ['node-name', network, node.key, node.id, node.name],
    queryFn: () => checkNodeName(node, network),
    staleTime: 60000,
  });
  const place = [flag(node.country), node.city || node.country].filter(Boolean).join(' ');
  let okLabel = check?.is === 'renamed' ? `Select “${check.name}”` : 'Select node';
  if (isFetching) okLabel = 'Checking the node…';
  return (
    <SimpleModal
      open
      header="Select this node?"
      okLabel={okLabel}
      okDisabled={isFetching || (check?.is !== 'same' && check?.is !== 'renamed')}
      onOk={async () => onSelect(check?.is === 'renamed' ? { ...node, name: check.name } : node)}
      onClose={onClose}
      buttonFullWidth
      sx={{ maxWidth: 440, width: 'calc(100vw - 32px)', p: { xs: 2, sm: 3 } }}
    >
      <Stack gap={1} sx={{ pt: 1 }}>
        <Typography fontWeight={700} dir="auto" sx={{ overflowWrap: 'anywhere' }}>
          {node.name || `#${node.id}`}
        </Typography>
        <Typography
          dir="ltr"
          sx={{ fontFamily: 'monospace', fontSize: 12, color: 'text.secondary', wordBreak: 'break-all' }}
        >
          {node.key}
        </Typography>
        {check?.is === 'other' && (
          <Alert severity="error" sx={{ mb: 1 }}>
            <span>The Nym directory describes this key differently. Do not delegate to it from the list.</span>{' '}
            <span>{`Name in the directory: ${check.name || '-'}`}</span>
          </Alert>
        )}
        {check?.is === 'renamed' && (
          <Alert severity="error" sx={{ mb: 1 }}>
            <span>{`In the Nym directory this node is called “${check.name}”.`}</span>{' '}
            <span>Select it only if this is the node you want: the name in the list may be new or false.</span>
          </Alert>
        )}
        {check?.is === 'nameless' && (
          <Alert severity="warning" sx={{ mb: 1 }}>
            The Nym directory has no name for this node, so it cannot be selected here. Get the key from its operator
            and enter it by hand.
          </Alert>
        )}
        {check?.is === 'unknown' && !isFetching && (
          <Alert
            severity="warning"
            sx={{ mb: 1 }}
            action={
              <Button color="inherit" size="small" onClick={() => refetch()}>
                Check again
              </Button>
            }
          >
            The Nym directory did not answer, so the name is not checked and the node cannot be selected yet.
          </Alert>
        )}
        {check?.is !== 'other' && twins > 0 && (
          <Alert severity="info" sx={{ mb: 1 }}>
            {`Other nodes with this name: ${twins}. Anyone can choose any name, so compare the key.`}
          </Alert>
        )}
        {node.saturation > 1 && (
          <Alert severity="warning" sx={{ mb: 1 }}>
            This node is over saturated: the reward for each delegator is lower.
          </Alert>
        )}
        <NodeStats
          min={84}
          stats={[
            { label: 'Performance', value: percent(node.performance), color: performanceColor(node) },
            {
              label: 'Stake saturation',
              value: percent(node.saturation),
              color: node.saturation > 1 ? 'error.main' : undefined,
            },
            { label: 'Profit margin', value: percent(node.margin) },
            { label: 'Operating cost', value: nym(node.cost) },
            { label: 'Total stake', value: nym(node.stake) },
            { label: "Operator's stake", value: nym(node.pledge) },
            { label: 'Delegators', value: node.delegators },
            { label: 'In the active set', value: node.active ? 'Yes' : 'No' },
            { label: 'Type', value: node.gateway ? 'Gateway' : 'Mixnode' },
            { label: 'Location', value: place || '-' },
            { label: 'Node ID', value: node.id },
            { label: 'Version', value: node.version || '-' },
          ]}
        />
        <Link href={`${explorerUrl}/nodes/${node.id}`} target="_blank" text="Open in the explorer" fontSize={14} />
      </Stack>
    </SimpleModal>
  );
};

type NodeListDialogProps = {
  network?: Network;
  explorerUrl: string;
  onClose: () => void;
  onSelect: (node: ListedNode) => void;
};

/** Nodes with their numbers, one line each. Only the bar with "Go back", the search and the headings stays put. */
export const NodeListDialog = ({ network, explorerUrl, onClose, onSelect }: NodeListDialogProps) => {
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<NodeSort>({ by: 'performance', down: true });
  const [picked, setPicked] = useState<ListedNode>();
  const { data, isError, isFetching, refetch } = useQuery({
    queryKey: ['node-list'],
    queryFn: () => fetchNodeList(),
    retry: 1,
  });
  const nodes = useMemo(() => (data ? sortNodes(findNodes(data, query), sort) : []), [data, query, sort]);

  return (
    <Dialog
      fullScreen
      open
      onClose={onClose}
      PaperProps={{ sx: { bgcolor: 'background.default', backgroundImage: 'none', borderRadius: 0 } }}
    >
      <Box sx={{ flex: 'none', bgcolor: 'background.paper', borderBottom: '1px solid', borderColor: 'divider' }}>
        <Stack direction="row" alignItems="center" gap={1} sx={{ p: 1 }}>
          <Button
            startIcon={<ArrowBack sx={{ '[dir=rtl] &': { transform: 'scaleX(-1)' } }} />}
            onClick={onClose}
            sx={{ flexShrink: 0, minHeight: 44 }}
          >
            Go back
          </Button>
          <InputBase
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Name, key or country"
            startAdornment={<Search sx={{ fontSize: 20, marginInlineEnd: '4px', color: 'text.secondary' }} />}
            inputProps={{ 'aria-label': 'Find a node', autoCapitalize: 'none', spellCheck: false }}
            sx={{
              flex: 1,
              minWidth: 0,
              height: 40,
              px: 1,
              fontSize: 14,
              borderRadius: 3,
              border: '1px solid',
              borderColor: 'divider',
            }}
          />
        </Stack>
        <Box
          role="group"
          aria-label="Sorting"
          sx={{ display: 'grid', gridTemplateColumns: COLUMNS, columnGap: '5px', px: 1.25 }}
        >
          <Typography sx={{ fontSize: 9.5, alignSelf: 'center', color: 'text.secondary', whiteSpace: 'nowrap' }}>
            {data ? nodes.length : ''}
          </Typography>
          {HEADERS.map(({ by, short, full, number }) => (
            <ButtonBase
              key={by}
              title={full}
              aria-label={full}
              aria-pressed={sort.by === by}
              onClick={() =>
                setSort((was) => ({ by, down: was.by === by ? !was.down : by === 'performance' || by === 'stake' }))
              }
              sx={{
                minHeight: 34,
                justifyContent: number ? 'flex-end' : 'flex-start',
                fontSize: 9.5,
                fontWeight: 700,
                whiteSpace: 'nowrap',
                position: 'relative',
                color: sort.by === by ? 'primary.main' : 'text.secondary',
              }}
            >
              {short}
              {sort.by === by && (
                <Box
                  component="span"
                  aria-hidden
                  sx={{ position: 'absolute', bottom: 0, insetInlineEnd: number ? 0 : 'auto', fontSize: 8 }}
                >
                  {sort.down ? '▼' : '▲'}
                </Box>
              )}
            </ButtonBase>
          ))}
        </Box>
      </Box>
      {!data && isFetching && (
        <Box sx={{ display: 'grid', placeItems: 'center', flex: 1 }}>
          <CircularProgress size={36} aria-label="Loading the node list" />
        </Box>
      )}
      {!data && isError && !isFetching && (
        <Alert
          severity="warning"
          sx={{ m: 2 }}
          action={
            <Button size="small" onClick={() => refetch()}>
              Try again
            </Button>
          }
        >
          The node list did not load. Check your connection.
        </Alert>
      )}
      {data && !nodes.length && (
        <Typography color="text.secondary" sx={{ p: 3, textAlign: 'center' }}>
          Nothing found.
        </Typography>
      )}
      {!!nodes.length && <Rows nodes={nodes} onPick={setPicked} />}
      {picked && (
        <NodeCard
          node={picked}
          network={network}
          twins={data ? namesakes(data, picked).length : 0}
          explorerUrl={explorerUrl}
          onClose={() => setPicked(undefined)}
          onSelect={onSelect}
        />
      )}
    </Dialog>
  );
};

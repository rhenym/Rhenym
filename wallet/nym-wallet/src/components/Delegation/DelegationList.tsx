import React from 'react';
import {
  Alert,
  AlertTitle,
  Box,
  Button,
  FormControl,
  IconButton,
  InputLabel,
  MenuItem,
  Select,
  Skeleton,
  Stack,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';
import { ArrowDownward, ArrowUpward, LockOutlined, WarningAmberOutlined } from '@mui/icons-material';
import { decimalToFloatApproximation, decimalToPercentage, DelegationWithEverything } from '@nymproject/types';
import { useSortDelegations } from 'src/hooks/useSortDelegations';
import { useNavigate } from 'react-router-dom';
import { TauriLink as Link } from 'src/components/TauriLinkWrapper';
import { format } from 'date-fns';
import { Undelegate } from 'src/svg-icons';
import {
  toPercentIntegerString,
  isFullyUnbondedDelegation,
  formatUnbondedNodeLabel,
  shouldHideDelegationFromList,
  searchDelegations,
} from 'src/utils';
import { shortKey } from 'src/api/nodeList';
import { DelegationListItemActions, DelegationsActionsMenu } from './DelegationActions';
import { PendingDelegationCard } from './PendingDelegationCard';
import { isDelegation, isPendingDelegation, TDelegations, useDelegationContext } from '../../context/delegations';
import { NodeStats, type NodeStat } from './NodeStats';
import { ErrorModal } from '../Modals/ErrorModal';

export type Order = 'asc' | 'desc';
type AdditionalTypes = { profit_margin_percent: number; operating_cost: number };
export type SortingKeys = keyof AdditionalTypes | keyof DelegationWithEverything;

const shouldBeFiltered = (item: TDelegations[number]): boolean => shouldHideDelegationFromList(item);

const SORT_FIELD_OPTIONS: { id: SortingKeys; label: string }[] = [
  { id: 'delegated_on_iso_datetime', label: 'Delegated on' },
  { id: 'node_identity', label: 'Node ID' },
  { id: 'avg_uptime_percent', label: 'Routing score' },
  { id: 'profit_margin_percent', label: 'Profit margin' },
  { id: 'operating_cost', label: 'Operating cost' },
  { id: 'stake_saturation', label: 'Stake saturation' },
  { id: 'amount', label: 'Delegation' },
  { id: 'unclaimed_rewards', label: 'Reward' },
];

const hasPruningError = (item: any): boolean => {
  if (!isDelegation(item) || !item.errors) return false;

  return (
    (item.errors.includes('height') && item.errors.includes('not available')) ||
    item.errors.includes('Due to pruning strategies')
  );
};

const getStakeSaturation = (item: DelegationWithEverything) =>
  !item.stake_saturation ? '-' : `${decimalToPercentage(item.stake_saturation)}%`;

/** "1572.670000 nym" as "1572.67": the full number of digits is on the balance page and in the explorer. */
const shortAmount = (value?: string, digits = 2) => {
  const amount = parseFloat(value ?? '');
  return Number.isFinite(amount) ? String(Number(amount.toFixed(digits))) : '-';
};

const saturationNumeric = (item: DelegationWithEverything): number | undefined => {
  if (!item.stake_saturation) return undefined;
  return decimalToFloatApproximation(item.stake_saturation);
};

type DelegatedNodeProps = {
  item: DelegationWithEverything;
  explorerUrl: string;
  onAction: (action: DelegationListItemActions) => void;
  onShowErrors: () => void;
};

/** A node with your stake: who and how much in the first line, its numbers in the second. */
const DelegatedNode = ({ item, explorerUrl, onAction, onShowErrors }: DelegatedNodeProps) => {
  const gone = isFullyUnbondedDelegation(item);
  const saturation = saturationNumeric(item);
  const cost = item.cost_params?.interval_operating_cost;
  const uptime = item.avg_uptime_percent;
  const stats: NodeStat[] = [
    { label: 'Reward', value: shortAmount(item.unclaimed_rewards?.amount), color: 'primary.main' },
    { label: 'Perf.', value: uptime != null && String(uptime) !== '-' ? `${uptime}%` : '-' },
    { label: 'Sat.', value: getStakeSaturation(item), color: (saturation ?? 0) > 1 ? 'error.main' : undefined },
    {
      label: 'Marg.',
      value: item.cost_params?.profit_margin_percent
        ? `${toPercentIntegerString(item.cost_params.profit_margin_percent)}%`
        : '-',
    },
    { label: 'Cost', value: cost ? String(Math.round(Number(cost.amount))) : '-' },
    {
      label: 'Since',
      value: item.delegated_on_iso_datetime ? format(new Date(item.delegated_on_iso_datetime), 'dd.MM.yy') : '-',
    },
  ];

  return (
    <Box
      component="li"
      sx={{ px: 1.5, pt: 0.5, pb: 1.25, borderRadius: 3, border: '1px solid', borderColor: 'divider' }}
    >
      <Stack direction="row" alignItems="center" gap={0.75} sx={{ minHeight: 40 }}>
        {item.errors && (
          <IconButton size="small" onClick={onShowErrors} aria-label="Open to view a list of errors that occurred">
            <WarningAmberOutlined color="warning" fontSize="small" />
          </IconButton>
        )}
        {item.uses_vesting_contract_tokens && (
          <Tooltip title="Delegation uses locked tokens">
            <LockOutlined sx={{ color: 'text.secondary', fontSize: 18 }} />
          </Tooltip>
        )}
        <Box sx={{ flex: 1, minWidth: 0, whiteSpace: 'nowrap', '& *': { fontFamily: 'monospace' } }}>
          {gone ? (
            <Typography variant="body2" color="text.secondary" noWrap>
              {formatUnbondedNodeLabel(item.mix_id)}
            </Typography>
          ) : (
            <Link
              target="_blank"
              href={`${explorerUrl}/nodes/${item.mix_id}`}
              text={shortKey(item.node_identity)}
              color="text.primary"
              fontSize={13}
            />
          )}
        </Box>
        <Typography sx={{ fontSize: 13, fontWeight: 700, whiteSpace: 'nowrap', textTransform: 'uppercase' }}>
          {shortAmount(item.amount.amount)} {item.amount.denom}
        </Typography>
        {!item.pending_events.length && !gone && (
          <DelegationsActionsMenu
            onActionClick={onAction}
            disableRedeemingRewards={!item.unclaimed_rewards || item.unclaimed_rewards.amount === '0'}
            disableDelegateMore={item.mixnode_is_unbonding}
          />
        )}
        {!item.pending_events.length && gone && (
          <IconButton size="small" aria-label="Undelegate" onClick={() => onAction('undelegate')}>
            <Undelegate />
          </IconButton>
        )}
      </Stack>
      {gone ? (
        <Typography variant="caption" color="warning.main">
          This node has unbonded and it does not exist anymore. You need to undelegate from it to get your stake and
          outstanding rewards (if any) back.
        </Typography>
      ) : (
        <NodeStats stats={stats} />
      )}
      {item.pending_events.length > 0 && (
        <Typography variant="caption" color="text.secondary" component="p" sx={{ mt: 0.75 }}>
          Your changes will take effect when the new epoch starts. There is a new epoch every hour.
        </Typography>
      )}
    </Box>
  );
};

export const DelegationList: FCWithChildren<{
  items: TDelegations;
  onItemActionClick?: (item: DelegationWithEverything, action: DelegationListItemActions) => void;
  explorerUrl: string;
  nextEpoch?: string | Error;
}> = ({ items, onItemActionClick, explorerUrl, nextEpoch }) => {
  const [order, setOrder] = React.useState<Order>('asc');
  const [orderBy, setOrderBy] = React.useState<SortingKeys>('delegated_on_iso_datetime');
  const [identityFilter, setIdentityFilter] = React.useState('');
  const navigate = useNavigate();

  const {
    delegationItemErrors,
    setDelegationItemErrors,
    totalDelegations,
    totalRewards,
    totalDelegationsAndRewards,
    isLoading: delegationsSummaryLoading,
  } = useDelegationContext();

  const sorted = useSortDelegations(items, order, orderBy);

  const filteredItems = React.useMemo(() => {
    if (!sorted) return [];
    return sorted.filter((item) => !shouldBeFiltered(item));
  }, [sorted]);

  const activeDelegations = React.useMemo(
    () => filteredItems.filter((item): item is DelegationWithEverything => isDelegation(item)),
    [filteredItems],
  );

  const pendingItems = React.useMemo(() => filteredItems.filter((item) => isPendingDelegation(item)), [filteredItems]);

  const searchNeedle = identityFilter.trim().toLowerCase();

  const displayedDelegations = React.useMemo(
    () => searchDelegations(activeDelegations, identityFilter),
    [activeDelegations, identityFilter],
  );

  const activeCount = activeDelegations.length;

  const hasPruningErrors = React.useMemo(() => filteredItems?.some((item) => hasPruningError(item)), [filteredItems]);

  const navigateToSettings = () => {
    navigate('/settings');
  };

  const formatErrorMessage = (message: string) => {
    if (message.includes('height') && message.includes('not available')) {
      return 'Due to pruning strategies from validators, please navigate to the Settings tab and change your RPC node for your validator to retrieve your delegations.';
    }
    return message;
  };

  const pendingKey = (item: any, suffix: string) =>
    `pending-${item.event?.mix_id}-${item.event?.address ?? ''}-${item.event?.kind ?? ''}-${
      item.node_identity ?? ''
    }-${suffix}`;

  const nextEpochLine =
    nextEpoch instanceof Error || !nextEpoch ? null : (
      <Typography fontSize={14} color="text.secondary" sx={{ lineHeight: 1.5 }}>
        Next epoch starts at <strong>{nextEpoch}</strong>
      </Typography>
    );

  const emptyTableMessage = searchNeedle ? 'No delegations match your search.' : 'No delegations to show.';

  return (
    <>
      {hasPruningErrors && (
        <Alert
          severity="warning"
          sx={{ mb: 2 }}
          action={
            <Button color="inherit" size="small" onClick={navigateToSettings}>
              Go to Settings
            </Button>
          }
        >
          <AlertTitle>Data Pruning Detected</AlertTitle>
          <Typography>
            Some delegation details cannot be retrieved because of data pruning on the validator. Please navigate to the
            Settings tab and change your RPC node to fix this issue.
          </Typography>
        </Alert>
      )}

      <Stack spacing={2} sx={{ width: '100%' }}>
        <Stack spacing={2}>
          <Box sx={{ maxWidth: 800 }}>
            <Typography variant="h6" component="h2">
              Delegations
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
              {activeCount} active
            </Typography>
          </Box>

          <Stack spacing={1}>
            {activeCount > 3 && (
              <TextField
                size="small"
                label="Search identity"
                value={identityFilter}
                onChange={(e) => setIdentityFilter(e.target.value)}
                sx={{ '& .MuiOutlinedInput-root': { borderRadius: 3 } }}
              />
            )}
            {activeCount > 1 && (
              <Stack direction="row" spacing={1}>
                <FormControl
                  size="small"
                  sx={{ flex: 1, minWidth: 0, '& .MuiOutlinedInput-root': { borderRadius: 3 } }}
                >
                  <InputLabel id="delegation-sort-field-label">Sort by</InputLabel>
                  <Select
                    labelId="delegation-sort-field-label"
                    label="Sort by"
                    value={orderBy}
                    onChange={(e) => setOrderBy(e.target.value as SortingKeys)}
                  >
                    {SORT_FIELD_OPTIONS.map((opt) => (
                      <MenuItem key={opt.id} value={opt.id}>
                        {opt.label}
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>
                <IconButton
                  aria-label={order === 'asc' ? 'Ascending' : 'Descending'}
                  onClick={() => setOrder(order === 'asc' ? 'desc' : 'asc')}
                  sx={{ width: 40, height: 40 }}
                >
                  {order === 'asc' ? <ArrowUpward fontSize="small" /> : <ArrowDownward fontSize="small" />}
                </IconButton>
              </Stack>
            )}
            {nextEpochLine ? <Box sx={{ pt: 0.25 }}>{nextEpochLine}</Box> : null}
          </Stack>
        </Stack>

        <Box
          sx={{
            p: 1.5,
            borderRadius: 3,
            border: '1px solid',
            borderColor: 'divider',
          }}
        >
          <NodeStats
            min={76}
            stats={[
              {
                label: 'Total delegations',
                value: totalDelegationsAndRewards,
              },
              {
                label: 'Original delegations',
                value: totalDelegations,
              },
              {
                label: 'Total rewards',
                value: totalRewards,
              },
            ].map(({ label, value }) => ({
              label,
              value: delegationsSummaryLoading ? <Skeleton width={70} height={17} /> : shortAmount(value),
            }))}
          />
        </Box>

        {pendingItems.length > 0 && (
          <Stack spacing={1}>
            <Typography variant="subtitle2" color="text.secondary">
              Pending
            </Typography>
            <Stack spacing={2}>
              {pendingItems.map((item: any, index: number) => (
                <PendingDelegationCard key={pendingKey(item, `p-${index}`)} item={item} explorerUrl={explorerUrl} />
              ))}
            </Stack>
          </Stack>
        )}

        <ErrorModal
          open={Boolean(delegationItemErrors)}
          title={`Delegation errors for Node ID ${delegationItemErrors?.nodeId || 'unknown'}`}
          message={
            delegationItemErrors?.errors ? formatErrorMessage(delegationItemErrors.errors) : 'An unknown error occurred'
          }
          onClose={() => setDelegationItemErrors(undefined)}
        />
        {displayedDelegations.length === 0 && (
          <Typography variant="body2" color="text.secondary">
            {emptyTableMessage}
          </Typography>
        )}
        <Stack component="ul" spacing={1} sx={{ listStyle: 'none', m: 0, p: 0 }}>
          {displayedDelegations.map((item) => (
            <DelegatedNode
              key={`${item.mix_id}-${item.node_identity}`}
              item={item}
              explorerUrl={explorerUrl}
              onAction={(action) => onItemActionClick?.(item, action)}
              onShowErrors={() => setDelegationItemErrors({ nodeId: item.node_identity, errors: item.errors! })}
            />
          ))}
        </Stack>
      </Stack>
    </>
  );
};

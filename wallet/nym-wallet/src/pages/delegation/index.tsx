import React, { FC, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { whileVisible } from 'src/utils/whileVisible';
import { useLocation, useNavigate } from 'react-router-dom';
import { FormatListBulleted } from '@mui/icons-material';
import { Alert, AlertTitle, Box, Button, CircularProgress, LinearProgress, Stack, Typography } from '@mui/material';
import { DecCoin, decimalToFloatApproximation, DelegationWithEverything, FeeDetails } from '@nymproject/types';
import { TauriLink as Link } from 'src/components/TauriLinkWrapper';
import { AppContext, urls } from 'src/context/main';
import { DelegationList } from 'src/components/Delegation/DelegationList';
import { DelegationHelp, DelegationIntro } from 'src/components/Delegation/DelegationHelp';
import { NodeListDialog } from 'src/components/Delegation/NodeListDialog';
import { hasNodeList } from 'src/api/nodeList';
import { TPoolOption } from 'src/components';
import { Console } from 'src/utils/console';
import { OverSaturatedBlockerModal } from 'src/components/Delegation/DelegateBlocker';
import { getSpendableCoins, migrateVestedDelegations, userBalance } from 'src/requests';
import { LoadingModal } from 'src/components/Modals/LoadingModal';
import { getIntervalAsDate, toPercentIntegerString } from 'src/utils';
import { DelegationContextProvider, isDelegation, TDelegations, useDelegationContext } from '../../context/delegations';
import { RewardsContextProvider, useRewardsContext } from '../../context/rewards';
import { DelegateModal } from '../../components/Delegation/DelegateModal';
import { UndelegateModal } from '../../components/Delegation/UndelegateModal';
import { DelegationListItemActions } from '../../components/Delegation/DelegationActions';
import { RedeemModal } from '../../components/Rewards/RedeemModal';
import { DelegationModal, DelegationModalProps } from '../../components/Delegation/DelegationModal';
import { VestingWarningModal } from '../../components/VestingWarningModal';
import { PageLayout } from '../../layouts';

export const Delegation: FC = () => {
  const [showNewDelegationModal, setShowNewDelegationModal] = useState<boolean>(false);
  const [pickedNode, setPickedNode] = useState<{ key: string; id: number }>();
  const navigate = useNavigate();
  const { search } = useLocation();
  const [showDelegateMoreModal, setShowDelegateMoreModal] = useState<boolean>(false);
  const [showUndelegateModal, setShowUndelegateModal] = useState<boolean>(false);
  const [showRedeemRewardsModal, setShowRedeemRewardsModal] = useState<boolean>(false);
  const [confirmationModalProps, setConfirmationModalProps] = useState<DelegationModalProps | undefined>();
  const [currentDelegationListActionItem, setCurrentDelegationListActionItem] = useState<DelegationWithEverything>();
  const [saturationError, setSaturationError] = useState<{ action: 'compound' | 'delegate'; saturation: string }>();
  const [nextEpoch, setNextEpoch] = useState<string | Error>();
  const [showVestingWarningModal, setShowVestingWarningModal] = useState<boolean>(false);
  const [showVestingMigrationProgressModal, setShowVestingMigrationProgressModal] = useState<boolean>(false);

  const {
    clientDetails,
    network,
    userBalance: { balance, originalVesting, fetchBalance },
  } = useContext(AppContext);

  const {
    delegations,
    isLoading,
    isFetching,
    isError,
    addDelegation,
    undelegate,
    undelegateVesting,
    refresh: refreshDelegations,
  } = useDelegationContext();

  const delegationsUseVestingTokens: boolean = React.useMemo(
    () => Boolean(delegations?.filter((d) => isDelegation(d) && d.uses_vesting_contract_tokens).length),
    [delegations],
  );

  const { claimRewards } = useRewardsContext();

  const refreshWithData = useCallback(async () => {
    await refreshDelegations();
  }, [refreshDelegations]);

  // If an action modal is open, don't show the loading modal
  const isActionModalOpen =
    showNewDelegationModal ||
    showDelegateMoreModal ||
    showUndelegateModal ||
    showRedeemRewardsModal ||
    confirmationModalProps ||
    saturationError;

  const getAllBalances = async () => {
    const resBalance = (await userBalance()).printable_balance;
    let resVesting: DecCoin | undefined;
    try {
      resVesting = await getSpendableCoins();
    } catch (e) {
      // ignore errors
    }

    return {
      balance: resBalance,
      balanceVested: resVesting ? `${resVesting.amount} ${resVesting.denom}` : undefined,
    };
  };

  const getNextInterval = useCallback(async () => {
    try {
      const { nextEpoch: newNextEpoch } = await getIntervalAsDate();
      setNextEpoch(newNextEpoch);
    } catch {
      setNextEpoch(Error());
    }
  }, []);

  const refreshWithIntervalUpdate = useCallback(async () => {
    await refreshWithData();
    await getNextInterval();
  }, [refreshWithData, getNextInterval]);

  const refreshWithIntervalUpdateRef = useRef(refreshWithIntervalUpdate);
  refreshWithIntervalUpdateRef.current = refreshWithIntervalUpdate;

  useEffect(
    () =>
      whileVisible(() => {
        refreshWithIntervalUpdateRef.current().catch((err) => {
          Console.error(err);
        });
      }, 5 * 60 * 1000),
    [],
  );

  const doMigrateNow = async () => {
    setShowVestingMigrationProgressModal(true);
    await migrateVestedDelegations();
    await refreshDelegations();
    setShowVestingMigrationProgressModal(false);
  };

  useEffect(() => {
    getNextInterval().catch((err) => {
      Console.error(err);
    });
  }, [clientDetails, getNextInterval]);

  const prevConfirmationModalProps = useRef<DelegationModalProps | undefined>(undefined);
  useEffect(() => {
    if (prevConfirmationModalProps.current !== undefined && confirmationModalProps === undefined) {
      refreshWithIntervalUpdate().catch((err) => {
        Console.error(err);
      });
    }
    prevConfirmationModalProps.current = confirmationModalProps;
  }, [confirmationModalProps, refreshWithIntervalUpdate]);

  const handleDelegationItemActionClick = (item: DelegationWithEverything, action: DelegationListItemActions) => {
    if (
      (action === 'delegate' || action === 'compound') &&
      item.stake_saturation &&
      decimalToFloatApproximation(item.stake_saturation) > 1
    ) {
      setSaturationError({ action, saturation: item.stake_saturation });
      return;
    }

    if (item.uses_vesting_contract_tokens) {
      setShowVestingWarningModal(true);
      return;
    }

    setCurrentDelegationListActionItem(item);
    // eslint-disable-next-line default-case
    switch (action) {
      case 'delegate':
        setShowDelegateMoreModal(true);
        break;
      case 'undelegate':
        setShowUndelegateModal(true);
        break;
      case 'redeem':
        setShowRedeemRewardsModal(true);
        break;
    }
  };

  const handleNewDelegation = async (
    mix_id: number,
    _: string,
    amount: DecCoin,
    tokenPool: TPoolOption,
    fee?: FeeDetails,
  ) => {
    setConfirmationModalProps({
      status: 'loading',
      action: 'delegate',
    });
    setShowNewDelegationModal(false);
    setCurrentDelegationListActionItem(undefined);
    try {
      const tx = await addDelegation(
        {
          mix_id,
          amount,
        },
        tokenPool,
        fee,
      );

      const balances = await getAllBalances();

      setConfirmationModalProps({
        status: 'success',
        action: 'delegate',
        message: 'This operation can take up to one hour to process',
        ...balances,
        transactions: [{ url: `${urls(network).blockExplorer}/tx/${tx.transaction_hash}`, hash: tx.transaction_hash }],
      });
    } catch (e) {
      Console.error('Failed to addDelegation', e);
      setConfirmationModalProps({
        status: 'error',
        action: 'delegate',
        message: (e as Error).message,
      });
    }
  };

  const handleDelegateMore = async (
    mix_id: number,
    identityKey: string,
    amount: DecCoin,
    tokenPool: TPoolOption,
    fee?: FeeDetails,
  ) => {
    if (currentDelegationListActionItem?.node_identity !== identityKey || !clientDetails) {
      setConfirmationModalProps({
        status: 'error',
        action: 'delegate',
      });
      return;
    }

    setConfirmationModalProps({
      status: 'loading',
      action: 'delegate',
    });
    setShowDelegateMoreModal(false);
    setCurrentDelegationListActionItem(undefined);

    try {
      const tx = await addDelegation(
        {
          mix_id,
          amount,
        },
        tokenPool,
        fee,
      );
      const balances = await getAllBalances();

      setConfirmationModalProps({
        status: 'success',
        action: 'delegate',
        ...balances,
        transactions: [{ url: `${urls(network).blockExplorer}/tx/${tx.transaction_hash}`, hash: tx.transaction_hash }],
      });
    } catch (e) {
      Console.error('Failed to addMoreDelegation', e);
      setConfirmationModalProps({
        status: 'error',
        action: 'delegate',
        message: (e as Error).message,
      });
    }
  };

  const handleUndelegate = async (
    mixId: number,
    // identityKey is no longer used
    _: string,
    usesVestingContractTokens: boolean,
    fee?: FeeDetails,
  ) => {
    setConfirmationModalProps({
      status: 'loading',
      action: 'undelegate',
    });
    setShowUndelegateModal(false);
    setCurrentDelegationListActionItem(undefined);
    let tx;
    try {
      if (usesVestingContractTokens) {
        tx = await undelegateVesting(mixId);
      } else {
        tx = await undelegate(mixId, fee?.fee);
      }

      const balances = await getAllBalances();

      setConfirmationModalProps({
        status: 'success',
        action: 'undelegate',
        message: 'This operation can take up to one hour to process',
        ...balances,
        transactions: [
          {
            url: `${urls(network).blockExplorer}/tx/${tx.transaction_hash}`,
            hash: tx.transaction_hash,
          },
        ],
      });
    } catch (e) {
      Console.error('Failed to undelegate', e);
      setConfirmationModalProps({
        status: 'error',
        action: 'undelegate',
        message: e instanceof Error ? e.message : String(e),
      });
    }
  };

  const handleRedeem = async (mixId: number, identityKey: string, fee?: FeeDetails) => {
    setConfirmationModalProps({
      status: 'loading',
      action: 'redeem',
    });
    setShowRedeemRewardsModal(false);
    setCurrentDelegationListActionItem(undefined);

    try {
      const txs = await claimRewards(mixId, fee);
      setConfirmationModalProps({
        status: 'success',
        action: 'redeem',
        transactions: txs.map((tx) => ({
          url: `${urls(network).blockExplorer}/tx/${tx.transaction_hash}`,
          hash: tx.transaction_hash,
        })),
      });
    } catch (e) {
      Console.error('Failed to claimRewards', e);
      setConfirmationModalProps({
        status: 'error',
        action: 'redeem',
        message: (e as Error).message,
      });
    }
  };

  const nodeListButton = hasNodeList(network) ? (
    <Button variant="outlined" startIcon={<FormatListBulleted />} onClick={() => navigate('?nodes')} sx={{ py: 1 }}>
      Nym node list
    </Button>
  ) : (
    <Link href={`${urls(network).networkExplorer}/nodes`} target="_blank" rel="noreferrer" text="network explorer" />
  );

  const delegationsComponent = (delegationItems: TDelegations | undefined) => {
    if (delegationItems === undefined) {
      return (
        <Box sx={{ py: 10, display: 'flex', justifyContent: 'center', alignItems: 'center' }}>
          <CircularProgress size={36} aria-label="Loading delegations" />
        </Box>
      );
    }

    if (delegationItems.length > 0) {
      return (
        <>
          {delegationsUseVestingTokens && (
            <>
              <Alert severity="warning">
                <AlertTitle sx={{ fontWeight: 600 }}>
                  Some of your delegations are using tokens from the vesting contract!
                </AlertTitle>
                <Typography>
                  In order to claim your rewards, you will need to migrate them out of the vesting contract.{' '}
                </Typography>
                <Typography mt={1}>
                  <strong>Never fear</strong>, if you do not migrate them,{' '}
                  <strong>you will continue to get rewards</strong>. However, please migrate your delegations as soon as
                  possible.
                </Typography>
                <Button
                  variant="contained"
                  size="small"
                  sx={{ mt: 1 }}
                  onClick={() => setShowVestingWarningModal(true)}
                >
                  Migrate now
                </Button>
              </Alert>
              <VestingWarningModal
                kind="delegations"
                isVisible={showVestingWarningModal}
                handleMigrate={doMigrateNow}
                handleClose={() => setShowVestingWarningModal(false)}
              />
              {showVestingMigrationProgressModal && <LoadingModal text="Migrating delegations, please wait..." />}
            </>
          )}
          <DelegationList
            explorerUrl={urls(network).networkExplorer}
            items={delegationItems}
            onItemActionClick={handleDelegationItemActionClick}
            nextEpoch={nextEpoch}
          />
        </>
      );
    }

    return (
      <Stack direction={{ xs: 'column', sm: 'row' }} gap={2}>
        {nodeListButton}
        <Button
          variant="contained"
          disableElevation
          onClick={() => {
            setPickedNode(undefined);
            setShowNewDelegationModal(true);
          }}
          sx={{ py: 1, px: 5, color: 'primary.contrastText' }}
        >
          Delegate
        </Button>
      </Stack>
    );
  };

  return (
    <>
      <PageLayout>
        <Stack spacing={3}>
          <Box
            sx={{
              p: { xs: 2, md: 3 },
              maxWidth: '100%',
              overflowX: 'hidden',
              borderRadius: 4,
              bgcolor: 'background.paper',
              border: (t) => `1px solid ${t.palette.divider}`,
              boxShadow: (t) => t.palette.nym.nymWallet.shadows.light,
            }}
          >
            <Stack spacing={2}>
              <DelegationIntro onHelp={() => navigate('?help')} />
              {isError && (
                <Alert severity="error">Could not load delegation data. Check your connection and try again.</Alert>
              )}
              {!!delegations?.length && (
                <Stack
                  direction={{ xs: 'column', sm: 'row' }}
                  alignItems={{ xs: 'stretch', sm: 'center' }}
                  justifyContent="space-between"
                  gap={2}
                >
                  {nodeListButton}
                  <Button
                    variant="contained"
                    disableElevation
                    onClick={() => {
                      setPickedNode(undefined);
                      setShowNewDelegationModal(true);
                    }}
                    sx={{
                      py: 1,
                      px: 4,
                      color: 'primary.contrastText',
                      flexShrink: 0,
                      alignSelf: { xs: 'stretch', sm: 'center' },
                    }}
                  >
                    New delegation
                  </Button>
                </Stack>
              )}

              {isFetching && delegations !== undefined && !isActionModalOpen && (
                <LinearProgress
                  sx={{
                    height: 3,
                    borderRadius: 3,
                    '& .MuiLinearProgress-bar': { borderRadius: 3 },
                  }}
                />
              )}

              <Box sx={{ width: '100%', overflowX: 'hidden' }}>{delegationsComponent(delegations)}</Box>
            </Stack>
          </Box>
        </Stack>
      </PageLayout>

      {/* these windows are pages of their own for the back button of the phone */}
      {search === '?help' && <DelegationHelp onClose={() => navigate(-1)} />}
      {search === '?nodes' && hasNodeList(network) && (
        <NodeListDialog
          network={network}
          explorerUrl={urls(network).networkExplorer}
          onClose={() => navigate(-1)}
          onSelect={({ key, id }) => {
            navigate(-1);
            setPickedNode({ key, id });
            setShowNewDelegationModal(true);
          }}
        />
      )}

      {showNewDelegationModal && (
        <DelegateModal
          identityKey={pickedNode?.key}
          listedNodeId={pickedNode?.id}
          open={showNewDelegationModal}
          onClose={() => setShowNewDelegationModal(false)}
          onOk={handleNewDelegation}
          header="Delegate"
          buttonText="Delegate stake"
          denom={clientDetails?.display_mix_denom || 'nym'}
          accountBalance={balance?.printable_balance}
          rewardInterval="weekly"
          hasVestingContract={Boolean(originalVesting)}
        />
      )}

      {currentDelegationListActionItem && showDelegateMoreModal && (
        <DelegateModal
          open={showDelegateMoreModal}
          onClose={() => setShowDelegateMoreModal(false)}
          onOk={handleDelegateMore}
          header="Delegate more"
          buttonText="Delegate more"
          identityKey={currentDelegationListActionItem.node_identity}
          denom={clientDetails?.display_mix_denom || 'nym'}
          accountBalance={balance?.printable_balance}
          nodeUptimePercentage={currentDelegationListActionItem.avg_uptime_percent}
          profitMarginPercentage={
            currentDelegationListActionItem.cost_params?.profit_margin_percent &&
            toPercentIntegerString(currentDelegationListActionItem.cost_params?.profit_margin_percent)
          }
          rewardInterval="weekly"
          hasVestingContract={Boolean(originalVesting)}
        />
      )}

      {currentDelegationListActionItem && showUndelegateModal && (
        <UndelegateModal
          open={showUndelegateModal}
          onClose={() => setShowUndelegateModal(false)}
          onOk={handleUndelegate}
          usesVestingContractTokens={currentDelegationListActionItem.uses_vesting_contract_tokens}
          currency={currentDelegationListActionItem.amount.denom}
          amount={+currentDelegationListActionItem.amount.amount}
          mixId={currentDelegationListActionItem.mix_id}
          identityKey={currentDelegationListActionItem.node_identity}
        />
      )}

      {currentDelegationListActionItem?.unclaimed_rewards && showRedeemRewardsModal && (
        <RedeemModal
          open={showRedeemRewardsModal}
          onClose={() => setShowRedeemRewardsModal(false)}
          onOk={(mixId, identity, fee) => handleRedeem(mixId, identity, fee)}
          message="Claim rewards"
          denom={clientDetails?.display_mix_denom || 'nym'}
          mixId={currentDelegationListActionItem.mix_id}
          identityKey={currentDelegationListActionItem?.node_identity}
          amount={+currentDelegationListActionItem.unclaimed_rewards.amount}
          usesVestingTokens={currentDelegationListActionItem.uses_vesting_contract_tokens}
        />
      )}

      {confirmationModalProps && (
        <DelegationModal
          {...confirmationModalProps}
          open={Boolean(confirmationModalProps)}
          onClose={async () => {
            setConfirmationModalProps(undefined);
            await fetchBalance();
          }}
        />
      )}

      {!!saturationError && (
        <OverSaturatedBlockerModal
          open={Boolean(saturationError)}
          onClose={() => setSaturationError(undefined)}
          header={`Node saturation: ${
            Math.round(decimalToFloatApproximation(saturationError.saturation) * 100000) / 1000
          }%`}
          subHeader="This node is over saturated. Choose a new mix node to delegate to and start compounding rewards."
        />
      )}
    </>
  );
};

export const DelegationPage: FC = () => (
  <DelegationContextProvider>
    <RewardsContextProvider>
      <Delegation />
    </RewardsContextProvider>
  </DelegationContextProvider>
);

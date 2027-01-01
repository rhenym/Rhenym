import React, { useContext, useEffect, useState } from 'react';
import Big from 'big.js';
import { DecCoin } from '@nymproject/types';
import { AppContext, urls } from 'src/context';
import { useGetFee } from 'src/hooks/useGetFee';
import { send, unknownTransfer } from 'src/requests';
import { Console } from 'src/utils/console';
import { simulateSend } from 'src/requests/simulate';
import { validateNymAddress } from 'src/utils/validateNymAddress';
import type { ChatPayment } from 'src/utils/chatPayment';
import { LoadingModal } from '../Modals/LoadingModal';
import { SendDetailsModal } from './SendDetailsModal';
import { SendErrorModal } from './SendErrorModal';
import { SendInputModal } from './SendInputModal';
import { SendSuccessModal } from './SendSuccessModal';
import { SendUnknownModal } from './SendUnknownModal';
import { TTransactionDetails } from './types';

/** Extra NYM left in the account after Max to absorb minor gas / rounding drift. */
const MAX_SEND_FEE_RESERVE = '0.01';
const MIN_SEND_AMOUNT = '0.000001';

type SendModalProps = {
  onClose: () => void;
  /** Fills in the fields for a transfer prepared in the chat. */
  payment?: ChatPayment;
  /** `unknown`: the transfer may have gone through, but the network has not confirmed it. */
  onSent?: (amount: string, to: string, hash: string, unknown?: boolean) => void;
  /** A transfer reported as unknown turned out not to have gone through. */
  onFailed?: () => void;
  /** A payment whose recipient and amount are not up to the person. `purpose` says what it is for. */
  fixed?: { to: string; amount: string; purpose: string };
};

export const SendModal = ({ onClose, payment, onSent, onFailed, fixed }: SendModalProps) => {
  const preset = fixed ?? payment;
  const [tip, setTip] = useState('');
  const [toAddress, setToAddress] = useState<string>(preset?.to ?? '');
  const [amount, setAmount] = useState<DecCoin | undefined>(
    preset?.amount ? { amount: preset.amount, denom: 'nym' } : undefined,
  );
  const [modal, setModal] = useState<'send' | 'send details'>('send');
  const [error, setError] = useState<string>();
  const [sendError, setSendError] = useState<string>();
  const [unknown, setUnknown] = useState<{ amount: string; to: string; hash: string }>();
  const [isLoading, setIsLoading] = useState(false);
  const [memo, setMemo] = useState<string>('');
  const [txDetails, setTxDetails] = useState<TTransactionDetails>();
  const [amountFieldKey, setAmountFieldKey] = useState(0);
  const [maxAmountLoading, setMaxAmountLoading] = useState(false);

  const { clientDetails, userBalance, network } = useContext(AppContext);
  const { fee, getFee } = useGetFee();

  // removes any zero-width spaces and trailing white space
  const sanitizeAddress = (address: string) => address.replace(/[\u200B-\u200D\uFEFF]/g, '').trim();

  const handleMaxAmount = async () => {
    setError(undefined);
    if (!userBalance.balance?.amount) {
      setError('Balance unavailable.');
      return;
    }
    if (!validateNymAddress(toAddress)) {
      setError('Enter a valid recipient address to estimate network fees for Max.');
      return;
    }

    const balDec = userBalance.balance.amount;
    setMaxAmountLoading(true);
    try {
      const probe = await simulateSend({
        address: toAddress,
        amount: balDec,
        memo: memo || '',
      });
      if (!probe.amount?.amount) {
        setError('Could not estimate network fee. Try again.');
        return;
      }

      const balanceBig = new Big(balDec.amount);
      const feeBig = new Big(probe.amount.amount);
      const reserveBig = new Big(MAX_SEND_FEE_RESERVE);
      let maxBig = balanceBig.minus(feeBig).minus(reserveBig);

      if (maxBig.lte(0)) {
        setError('Balance is too low to send after the network fee.');
        return;
      }

      const refined = await simulateSend({
        address: toAddress,
        amount: { amount: maxBig.toString(), denom: balDec.denom },
        memo: memo || '',
      });
      if (refined.amount?.amount) {
        maxBig = balanceBig.minus(new Big(refined.amount.amount)).minus(reserveBig);
      }

      if (maxBig.lte(0) || maxBig.lt(new Big(MIN_SEND_AMOUNT))) {
        setError(
          `Max sendable amount is below the minimum (${MIN_SEND_AMOUNT} ${(
            clientDetails?.display_mix_denom || 'nym'
          ).toUpperCase()}).`,
        );
        return;
      }

      const rounded = maxBig.round(6, 0);
      let amountStr = rounded.toFixed(6).replace(/\.?0+$/, '');
      if (amountStr === '' || amountStr === '.') {
        amountStr = MIN_SEND_AMOUNT;
      }

      setAmount({ amount: amountStr, denom: balDec.denom });
      setAmountFieldKey((k) => k + 1);
    } catch (e) {
      setError(String(e));
    } finally {
      setMaxAmountLoading(false);
    }
  };

  const handleOnNext = async () => {
    if (amount) {
      setIsLoading(true);
      setError(undefined);
      try {
        await getFee(simulateSend, { address: toAddress, amount, memo });
        setModal('send details');
      } catch (e) {
        setError(e as string);
      } finally {
        setIsLoading(false);
      }
    } else {
      setError('An amount is required');
    }
  };

  const showSent = (value: string, hash: string) =>
    setTxDetails({
      amount: `${value} ${clientDetails?.display_mix_denom.toUpperCase()}`,
      txUrl: `${urls(network).blockExplorer}/tx/${hash}`,
    });

  const handleSend = async ({ val, to }: { val: DecCoin; to: string }) => {
    setIsLoading(true);
    setError(undefined);
    try {
      const txResponse = await send({ amount: val, address: to, memo: memo || '', fee: fee?.fee });
      showSent(val.amount, txResponse.tx_hash);
      onSent?.(val.amount, to, txResponse.tx_hash);
    } catch (e) {
      Console.error(e as string);
      const reason = e instanceof Error ? e.message : String(e);
      const hash = unknownTransfer(reason);
      if (hash) {
        setUnknown({ amount: val.amount, to, hash });
        onSent?.(val.amount, to, hash, true);
      } else if (/out of gas/.test(reason)) {
        setSendError('The network fee turned out higher than expected, so the transfer did not go through.');
      } else {
        setSendError(reason);
      }
    } finally {
      setIsLoading(false);
    }
  };

  if (isLoading) return <LoadingModal />;

  if (sendError) return <SendErrorModal onClose={onClose} error={sendError} />;

  if (unknown)
    return (
      <SendUnknownModal
        hash={unknown.hash}
        txUrl={`${urls(network).blockExplorer}/tx/${unknown.hash}`}
        onDone={() => {
          onSent?.(unknown.amount, unknown.to, unknown.hash);
          showSent(unknown.amount, unknown.hash);
          setUnknown(undefined);
        }}
        onFailed={() => {
          onFailed?.();
          setUnknown(undefined);
          setSendError('The network turned the transfer down.');
        }}
        onClose={onClose}
      />
    );

  if (txDetails) return <SendSuccessModal txDetails={txDetails} onClose={onClose} />;

  if (modal === 'send details')
    return (
      <SendDetailsModal
        fromAddress={clientDetails?.client_address}
        toAddress={toAddress}
        amount={amount}
        fee={fee}
        onClose={onClose}
        onPrev={() => setModal('send')}
        onSend={handleSend}
        denom={clientDetails?.display_mix_denom || 'nym'}
        memo={memo}
        recipientName={payment?.name}
        toDeveloper={Boolean(fixed)}
        tip={fixed && tip}
      />
    );

  return (
    <SendInputModal
      fromAddress={clientDetails?.client_address}
      toAddress={toAddress}
      amount={amount}
      balance={userBalance.balance?.printable_balance}
      onClose={onClose}
      onNext={handleOnNext}
      error={error}
      denom={clientDetails?.display_mix_denom}
      memo={memo}
      onAmountChange={(value) => setAmount(value)}
      onAddressChange={(value) => setToAddress(sanitizeAddress(value))}
      onMemoChange={(value) => setMemo(value)}
      amountFieldKey={amountFieldKey}
      onMaxAmount={handleMaxAmount}
      maxAmountLoading={maxAmountLoading}
      recipientName={payment?.name}
      purpose={fixed?.purpose}
      tip={tip}
      onTipChange={(value) => {
        setTip(value);
        if (fixed) setAmount({ amount: new Big(fixed.amount).plus(value || 0).toFixed(), denom: 'nym' });
      }}
    />
  );
};

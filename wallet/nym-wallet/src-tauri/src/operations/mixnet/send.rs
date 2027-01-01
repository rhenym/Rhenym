use crate::error::BackendError;
use crate::state::WalletState;
use cosmrs::bank::MsgSend;
use cosmrs::tx::Msg;
use nym_types::currency::DecCoin;
use nym_types::transaction::{SendTxResult, TransactionDetails};
use nym_validator_client::nyxd::cosmwasm_client::client_traits::SigningCosmWasmClient;
use nym_validator_client::nyxd::error::NyxdError;
use nym_validator_client::nyxd::{AccountId, Fee, Hash, TendermintRpcClientExt};
use sha2::{Digest, Sha256};
use std::str::FromStr;

/// The transaction is already in the queue of the node, so an earlier copy of it may still go through.
const ALREADY_QUEUED: u32 = 19;

/// Whether the network has certainly turned the transfer down. Everything else that goes wrong after
/// the transaction has left the phone, such as a lost connection, says nothing about its fate.
fn turned_down(error: &NyxdError) -> bool {
    match error {
        NyxdError::BroadcastTxErrorDeliverTx { code, .. }
        | NyxdError::BroadcastTxErrorCheckTx { code, .. } => *code != ALREADY_QUEUED,
        _ => false,
    }
}

#[tauri::command]
pub async fn send(
    address: &str,
    amount: DecCoin,
    memo: String,
    fee: Option<Fee>,
    state: tauri::State<'_, WalletState>,
) -> Result<SendTxResult, BackendError> {
    let guard = state.read().await;
    let amount_base = guard.attempt_convert_to_base_coin(amount.clone())?;

    let to_address = AccountId::from_str(address)?;
    let nyxd = &guard.current_client()?.nyxd;
    let from_address = nyxd.address();
    let fee_amount = guard.convert_tx_fee(fee.as_ref());
    log::info!(
        ">>> Send: display_amount = {amount}, base_amount = {amount_base}, from = {from_address}, to = {to_address}, fee = {fee:?}",
    );

    let message = MsgSend {
        from_address: from_address.clone(),
        to_address: to_address.clone(),
        amount: vec![amount_base.into()],
    }
    .to_any()
    .map_err(|_| NyxdError::SerializationError("MsgSend".to_owned()))?;
    let fee = fee.unwrap_or(Fee::Auto(Some(nyxd.simulated_gas_multiplier())));
    let fee = nyxd
        .determine_transaction_fee(&from_address, std::slice::from_ref(&message), fee, &memo)
        .await?;
    let signed = nyxd
        .sign(&from_address, vec![message], fee, memo, None)
        .await?
        .to_bytes()
        .map_err(|_| NyxdError::SerializationError("Tx".to_owned()))?;

    // known before anything is sent: if the connection breaks, the transfer can still be looked up
    let hash = Hash::Sha256(Sha256::digest(&signed).into());
    log::info!("... tx hash = {hash}");

    let raw_res = match TendermintRpcClientExt::broadcast_tx(nyxd, signed, None, None).await {
        Ok(response) => response,
        Err(error) if turned_down(&error) => return Err(error.into()),
        Err(error) => {
            log::warn!("The outcome of {hash} is not known: {error}");
            nyxd.get_tx(hash)
                .await
                .map_err(|_| BackendError::SendOutcomeUnknown {
                    hash: hash.to_string(),
                })?
        }
    };
    if raw_res.tx_result.code.is_err() {
        return Err(NyxdError::BroadcastTxErrorDeliverTx {
            hash: raw_res.hash,
            height: Some(raw_res.height),
            code: raw_res.tx_result.code.value(),
            raw_log: raw_res.tx_result.log,
        }
        .into());
    }

    log::info!("<<< tx hash = {}", raw_res.hash);
    let res = SendTxResult::new(
        raw_res,
        TransactionDetails::new(amount, from_address.to_string(), to_address.to_string()),
        fee_amount,
    );
    log::trace!("<<< {res:?}");
    Ok(res)
}

/// What became of a transfer: `true` if it went through, `false` if it failed, nothing if it is not on the chain yet.
#[tauri::command]
pub async fn send_outcome(
    hash: String,
    state: tauri::State<'_, WalletState>,
) -> Result<Option<bool>, BackendError> {
    let hash = Hash::from_str(&hash).map_err(|_| BackendError::SendOutcomeUnknown { hash })?;
    let guard = state.read().await;
    Ok(guard
        .current_client()?
        .nyxd
        .get_tx(hash)
        .await
        .ok()
        .map(|found| found.tx_result.code.is_ok()))
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::time::Duration;

    fn refused(code: u32) -> NyxdError {
        NyxdError::BroadcastTxErrorDeliverTx {
            hash: Hash::None,
            height: None,
            code,
            raw_log: String::new(),
        }
    }

    #[test]
    fn only_a_refusal_by_the_network_is_final() {
        assert!(turned_down(&refused(5)));
        assert!(!turned_down(&refused(ALREADY_QUEUED)));
        assert!(!turned_down(&NyxdError::BroadcastTimeout {
            hash: Hash::None,
            timeout: Duration::from_secs(60),
        }));
    }
}

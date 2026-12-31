// SPDX-License-Identifier: Apache-2.0

//! Access to the Rhenym chat for people who support the network or the developer.
//!
//! Any one of these on mainnet opens the chat:
//! - at least [`MIN_UNYM`] delegated, or pledged to a bonded node, for as long as it stays there.
//!   Whoever opens the chat this way first agrees to keep that stake for [`MONTH_SECS`], counted from
//!   the end of the trial if they agree during it, and until
//!   then this wallet refuses to withdraw it, see [`allow_unstake`]. It is a rule of this wallet
//!   only: the contract would accept the withdrawal from any other one;
//! - transfers to [`DEVELOPER_ADDRESS`]: every [`MIN_UNYM`] pays for [`MONTH_SECS`]. Paid time never
//!   overlaps the trial: what is paid during it starts when it ends;
//! - a trial of [`TRIAL_SECS`], once per recovery phrase and once per installation.
//!
//! Time comes from the chain, so moving the phone's clock changes nothing. The start of the trial is
//! remembered on the phone and, as an anonymous signed mark, on the servers of the chat's name
//! directory, see [`super::chat_keys`]. The page talks to those servers and hands the marks over.
//!
//! The result is left as a short-lived pass in the app's private storage. The chat runs in another
//! process and only ever sees that pass: it never gets the mnemonic, the password or the client.

use crate::error::BackendError;
use crate::operations::chat_keys::{ChatKeys, TrialMark};
use crate::state::WalletState;
use bip39::Mnemonic;
use cosmrs::tendermint::abci::Event;
use nym_mixnet_contract_common::pending_events::PendingEpochEventKind;
use nym_mixnet_contract_common::NodeId;
use nym_validator_client::nyxd::contract_traits::{MixnetQueryClient, PagedMixnetQueryClient};
use nym_validator_client::nyxd::error::NyxdError;
use nym_validator_client::nyxd::{AccountId, TendermintRpcClientExt};
use nym_wallet_types::network::Network;
use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::ops::Range;
use std::path::PathBuf;
use std::str::FromStr;
use std::sync::{Mutex, MutexGuard, PoisonError};
use std::time::{Duration, Instant, SystemTime, UNIX_EPOCH};
use zeroize::Zeroizing;

/// Where people can send NYM to open the chat. If it is not a valid address, that option is not offered.
pub const DEVELOPER_ADDRESS: &str = "n1rhenymtnnwfmang5elx522eztu9lx65dvewdtd";

/// 100 NYM. Each option has to reach it on its own; the options are not added together.
const MIN_UNYM: u128 = 100_000_000;
const DENOM: &str = "unym";

const DAY_SECS: u64 = 24 * 60 * 60;
/// What one payment of [`MIN_UNYM`] buys.
const MONTH_SECS: u64 = 30 * DAY_SECS;
const TRIAL_SECS: u64 = 7 * DAY_SECS;
/// The longest the chat opens without asking the chain again.
const PASS_SECS: u64 = 7 * DAY_SECS;
const PASS_FILE: &str = "chat-pass.json";
const TRIAL_FILE: &str = "chat-trial.json";
const STAKE_FILE: &str = "chat-stake.json";

#[derive(Debug, Serialize)]
pub struct ChatAccess {
    allowed: bool,
    /// Amounts in NYM. `None` when the chain could not be asked.
    delegated: Option<f64>,
    bonded: Option<f64>,
    /// Transferred towards the next month, on top of the months already paid for
    sent: Option<f64>,
    /// Unix time in seconds, only while it lies ahead
    paid_until: Option<u64>,
    trial_until: Option<u64>,
    trial_available: bool,
    /// There is enough stake, but its owner has not agreed to keep it for a month yet
    stake_needs_consent: bool,
    /// Unix time in seconds until which this wallet does not withdraw the stake
    locked_until: Option<u64>,
    /// The same for someone who would agree right now
    would_lock_until: Option<u64>,
    minimum: f64,
    developer_address: Option<String>,
    mainnet: bool,
}

#[derive(Serialize, Deserialize)]
struct Pass {
    /// Unix time in seconds, by the phone's clock
    until: u64,
    /// The end of the trial while nothing else keeps the chat open: the chat reminds of it
    #[serde(default, skip_serializing_if = "Option::is_none")]
    trial: Option<u64>,
}

#[derive(Serialize, Deserialize)]
struct Trial {
    /// Unix time in seconds, by the chain's clock
    started: u64,
}

/// By account address: when the agreed month starts, by the chain's clock.
type StakeConsents = HashMap<String, u64>;

/// What the person chose on the chat page.
#[derive(Clone, Copy, Debug, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "snake_case")]
pub enum ChatAction {
    AcceptStake,
}

/// A withdrawal that is about to happen.
#[derive(Clone, Copy, Debug)]
pub(crate) enum Unstake {
    Delegation(NodeId),
    Bond,
    /// Part of the pledge, in `unym`
    Pledge(u128),
}

struct Stake {
    delegations: Vec<(NodeId, u128)>,
    bonded: u128,
}

impl Stake {
    fn delegated(&self) -> u128 {
        self.delegations.iter().map(|(_, amount)| amount).sum()
    }

    fn enough(&self) -> bool {
        self.delegated() >= MIN_UNYM || self.bonded >= MIN_UNYM
    }

    fn without(mut self, unstake: Unstake) -> Self {
        match unstake {
            Unstake::Delegation(node) => self.delegations.retain(|(id, _)| *id != node),
            Unstake::Bond => self.bonded = 0,
            Unstake::Pledge(amount) => self.bonded = self.bonded.saturating_sub(amount),
        }
        self
    }
}

fn developer() -> Option<AccountId> {
    AccountId::from_str(DEVELOPER_ADDRESS).ok()
}

fn to_nym(unym: u128) -> f64 {
    unym as f64 / 1_000_000.0
}

fn private_file(name: &str) -> Option<PathBuf> {
    crate::app_paths::data_local_dir().map(|dir| dir.join(name))
}

/// The chat may be reading the file right now, so never leave a half-written one behind.
fn write_private<T: Serialize>(name: &str, value: &T) -> std::io::Result<()> {
    let path =
        private_file(name).ok_or_else(|| std::io::Error::from(std::io::ErrorKind::NotFound))?;
    if let Some(dir) = path.parent() {
        std::fs::create_dir_all(dir)?;
    }
    let tmp = path.with_extension("tmp");
    std::fs::write(&tmp, serde_json::to_vec(value)?)?;
    std::fs::rename(tmp, path)
}

/// Lets the chat open for `secs` from now, `trial` of which are left if it is only a trial. The chat
/// compares both with the phone's own clock.
fn write_pass(secs: u64, trial: Option<u64>) -> std::io::Result<()> {
    let now = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap_or_default()
        .as_secs();
    write_private(
        PASS_FILE,
        &Pass {
            until: now + secs,
            trial: trial.map(|left| now + left),
        },
    )
}

fn remove_pass() {
    if let Some(path) = private_file(PASS_FILE) {
        let _ = std::fs::remove_file(path);
    }
}

fn stake_consents() -> StakeConsents {
    private_file(STAKE_FILE)
        .and_then(|path| std::fs::read(path).ok())
        .and_then(|bytes| serde_json::from_slice(&bytes).ok())
        .unwrap_or_default()
}

/// The time of the trial, if it was ever started. An unreadable file counts as a used trial.
fn trial_time() -> Option<Range<u64>> {
    let bytes = std::fs::read(private_file(TRIAL_FILE)?).ok()?;
    Some(
        serde_json::from_slice::<Trial>(&bytes)
            .map_or(0..0, |trial| trial.started..trial.started + TRIAL_SECS),
    )
}

/// Turns payments, as `(time, unym)` from the oldest, into the end of the paid time and the rest
/// that does not make a full month yet. A payment made early extends the current month, and one made
/// during the trial starts to count when the trial is over.
fn paid(payments: &[(u64, u128)], trial: Option<&Range<u64>>) -> (u64, u128) {
    let (mut until, mut rest) = (0, 0);
    for (time, amount) in payments {
        rest += amount;
        let months = rest / MIN_UNYM;
        if months > 0 {
            rest %= MIN_UNYM;
            let from = trial
                .filter(|trial| trial.contains(time))
                .map_or(*time, |trial| trial.end);
            // more than a century ahead is as good as forever
            until = until.max(from) + months.min(1_200) as u64 * MONTH_SECS;
        }
    }
    (until, rest)
}

/// When the month of a stake starts if its owner agrees `now`: the days left of the trial come on top.
fn month_from(now: u64, trial: Option<&Range<u64>>) -> u64 {
    trial
        .filter(|trial| trial.contains(&now))
        .map_or(now, |trial| trial.end)
}

/// Sum of the `unym` part of a coin list such as `100000000unym,5unyx`.
fn unym_in(coins: &str) -> u128 {
    coins
        .split(',')
        .filter_map(|coin| coin.trim().strip_suffix(DENOM))
        .filter_map(|amount| amount.parse::<u128>().ok())
        .sum()
}

/// What `from` sent to `to` in one transaction, according to its `transfer` events.
fn transferred(events: &[Event], from: &str, to: &str) -> u128 {
    events
        .iter()
        .filter(|event| event.kind == "transfer")
        .map(|event| {
            let get = |name: &str| {
                event
                    .attributes
                    .iter()
                    .find(|a| a.key_str().is_ok_and(|key| key == name))
                    .and_then(|a| a.value_str().ok())
                    .unwrap_or_default()
            };
            if get("sender") == from && get("recipient") == to {
                unym_in(get("amount"))
            } else {
                0
            }
        })
        .sum()
}

/// Delegations by node. One that is already on its way out does not count.
async fn delegations<C>(client: &C, owner: &AccountId) -> Result<Vec<(NodeId, u128)>, NyxdError>
where
    C: PagedMixnetQueryClient + Send + Sync,
{
    let (delegations, events) = tokio::try_join!(
        client.get_all_delegator_delegations(owner),
        client.get_all_pending_epoch_events()
    )?;
    let me = owner.to_string();
    let leaving: Vec<NodeId> = events
        .iter()
        .filter_map(|event| match &event.event.kind {
            PendingEpochEventKind::Undelegate { owner, node_id, .. } if owner.as_str() == me => {
                Some(*node_id)
            }
            _ => None,
        })
        .collect();
    Ok(delegations
        .iter()
        .filter(|d| d.amount.denom == DENOM && !leaving.contains(&d.node_id))
        .map(|d| (d.node_id, d.amount.amount.u128()))
        .collect())
}

/// The operator's stake in a node that is not being unbonded. Legacy mixnodes and gateways count too.
async fn bonded<C>(client: &C, owner: &AccountId) -> Result<u128, NyxdError>
where
    C: MixnetQueryClient + Send + Sync,
{
    if let Some(node) = client.get_owned_nymnode(owner).await?.details {
        let bond = node.bond_information;
        return Ok(
            if bond.is_unbonding || bond.original_pledge.denom != DENOM {
                0
            } else {
                bond.original_pledge.amount.u128()
            },
        );
    }
    if let Some(node) = client.get_owned_mixnode(owner).await?.mixnode_details {
        let bond = node.bond_information;
        return Ok(
            if bond.is_unbonding || bond.original_pledge.denom != DENOM {
                0
            } else {
                bond.original_pledge.amount.u128()
            },
        );
    }
    let gateway = client.get_owned_gateway(owner).await?.gateway;
    Ok(gateway
        .filter(|g| g.pledge_amount.denom == DENOM)
        .map_or(0, |g| g.pledge_amount.amount.u128()))
}

async fn block_time<C>(client: &C, height: Option<u32>) -> Result<u64, NyxdError>
where
    C: TendermintRpcClientExt + Send + Sync,
{
    let block = TendermintRpcClientExt::get_block(client, height).await?;
    Ok(block.block.header.time.unix_timestamp().max(0) as u64)
}

/// Every successful transfer from one account to the other, from the oldest.
async fn payments<C>(
    client: &C,
    from: &AccountId,
    to: &AccountId,
) -> Result<Vec<(u64, u128)>, NyxdError>
where
    C: TendermintRpcClientExt + Send + Sync,
{
    let (from, to) = (from.to_string(), to.to_string());
    let query = format!("transfer.recipient='{to}' AND transfer.sender='{from}'")
        .parse()
        .expect("addresses always make a valid query");
    let mut payments = Vec::new();
    for tx in TendermintRpcClientExt::search_tx(client, query).await? {
        let amount = transferred(&tx.tx_result.events, &from, &to);
        if tx.tx_result.code.is_ok() && amount > 0 {
            let height = u32::try_from(tx.height.value()).ok();
            payments.push((block_time(client, height).await?, amount));
        }
    }
    payments.sort_unstable();
    Ok(payments)
}

/// Called by every command that takes stake out of the contract, before it does so.
///
/// Within the agreed month it refuses a withdrawal that would leave less than [`MIN_UNYM`] staked.
/// Anything beyond that amount is free to go, and so is a delegation to a node that has left the
/// network. After the month nothing is refused any more, whatever else the chain fails to answer.
/// Accounts that never opened the chat with their stake are not affected in any way.
///
/// Says whether the stake stops being enough. Then [`stake_withdrawn`] has to be called, but only once
/// the transaction went through: a failed one must not cost the person their agreement.
pub(crate) async fn allow_unstake(
    state: &tauri::State<'_, WalletState>,
    unstake: Unstake,
) -> Result<bool, BackendError> {
    let guard = state.read().await;
    let client = guard.current_client()?;
    let me = client.nyxd.address();
    if guard.current_network() != Network::MAINNET {
        return Ok(false);
    }
    let Some(accepted) = stake_consents().get(me.as_ref()).copied() else {
        return Ok(false);
    };

    let nyxd = &client.nyxd;
    let until = accepted + MONTH_SECS;
    let now = block_time(nyxd, None).await?;
    let stake = tokio::try_join!(delegations(nyxd, &me), bonded(nyxd, &me)).map(
        |(delegations, bonded)| {
            Stake {
                delegations,
                bonded,
            }
            .without(unstake)
        },
    );
    if now >= until {
        // the month is over; if the stake is unknown, the next check of the chat sorts it out
        return Ok(stake.is_ok_and(|stake| !stake.enough()));
    }
    if stake?.enough() {
        return Ok(false);
    }

    let node_is_gone = match unstake {
        Unstake::Delegation(node) => nyxd
            .get_nymnode_details(node)
            .await?
            .details
            .is_none_or(|details| details.bond_information.is_unbonding),
        _ => false,
    };
    if !node_is_gone {
        return Err(BackendError::ChatStakeLocked { until: date(until) });
    }

    Ok(true)
}

/// The withdrawal announced to [`allow_unstake`] went through: the stake no longer keeps the chat
/// open, so it closes right away, unless the trial or a paid month still covers it.
pub(crate) async fn stake_withdrawn(state: &tauri::State<'_, WalletState>) {
    let guard = state.read().await;
    let Ok(client) = guard.current_client() else {
        return;
    };
    let nyxd = &client.nyxd;
    let me = nyxd.address();
    let mut consents = stake_consents();
    consents.remove(me.as_ref());
    if let Err(err) = write_private(STAKE_FILE, &consents) {
        log::error!("chat stake record not saved: {err}");
    }
    let Ok(now) = block_time(nyxd, None).await else {
        remove_pass();
        return;
    };
    let trial = trial_time();
    let paid_until = match developer() {
        Some(to) => payments(nyxd, &me, &to)
            .await
            .map_or(0, |all| paid(&all, trial.as_ref()).0),
        None => 0,
    };
    let open_until = paid_until.max(trial.map_or(0, |trial| trial.end));
    let trial_left = (paid_until <= now).then(|| open_until.saturating_sub(now));
    if open_until <= now || write_pass((open_until - now).min(PASS_SECS), trial_left).is_err() {
        remove_pass();
    }
}

/// When the owner of the account typed its phrase to delete the profile. A request to go on comes back
/// through the chat, and other apps could imitate that one.
static REMOVAL_CONFIRMED: Mutex<Option<Confirmed>> = Mutex::new(None);

/// How long the chat has to erase its part. After that the phrase has to be typed again.
const REMOVAL_TIME: Duration = Duration::from_secs(10 * 60);

/// Both clocks are watched: the first one stands still while the phone sleeps, the second can be moved.
struct Confirmed(Instant, SystemTime);

impl Confirmed {
    fn now() -> Self {
        Self(Instant::now(), SystemTime::now())
    }

    fn holds(&self) -> bool {
        self.0.elapsed() < REMOVAL_TIME && self.1.elapsed().is_ok_and(|time| time < REMOVAL_TIME)
    }
}

fn removal() -> MutexGuard<'static, Option<Confirmed>> {
    REMOVAL_CONFIRMED
        .lock()
        .unwrap_or_else(PoisonError::into_inner)
}

/// Whether this is the phrase of the account that is signed in. If so, the profile may be deleted.
#[tauri::command]
pub async fn confirm_profile_removal(
    mnemonic: String,
    state: tauri::State<'_, WalletState>,
) -> Result<bool, BackendError> {
    let mnemonic = Zeroizing::new(mnemonic);
    let same = match mnemonic.parse::<Mnemonic>().ok().as_ref().and_then(ChatKeys::new) {
        Some(typed) => typed.phrase() == state.read().await.chat_keys()?.phrase(),
        None => false,
    };
    *removal() = same.then(Confirmed::now);
    Ok(same)
}

/// Deletes the saved wallet from the phone. The records of the trial and of the agreed stake stay:
/// signing in again with the same phrase must not reset them.
#[tauri::command]
pub async fn remove_profile() -> Result<bool, BackendError> {
    if !removal().take().is_some_and(|confirmed| confirmed.holds()) {
        return Ok(false);
    }
    remove_pass();
    crate::wallet_storage::delete_wallet_files()?;
    Ok(true)
}

fn date(unix: u64) -> String {
    time::OffsetDateTime::from_unix_timestamp(unix as i64)
        .map(|time| time.date().to_string())
        .unwrap_or_default()
}

/// A signed mark that the trial starts now. It counts once the page has stored it on the servers and
/// passed it to [`chat_access`].
#[tauri::command]
pub async fn chat_trial_mark(
    state: tauri::State<'_, WalletState>,
) -> Result<TrialMark, BackendError> {
    let guard = state.read().await;
    let now = block_time(&guard.current_client()?.nyxd, None).await?;
    guard
        .chat_keys()?
        .mark(now)
        .ok_or(BackendError::ClientNotInitialized)
}

/// Of the marks that the servers returned, those that this phrase really signed.
#[tauri::command]
pub async fn chat_own_marks(
    marks: Vec<TrialMark>,
    state: tauri::State<'_, WalletState>,
) -> Result<Vec<TrialMark>, BackendError> {
    Ok(state.read().await.chat_keys()?.own(marks))
}

/// The chat's own phrase, computed from the wallet's. The page passes it to the chat's process.
#[tauri::command]
pub async fn chat_phrase(state: tauri::State<'_, WalletState>) -> Result<String, BackendError> {
    Ok(state.read().await.chat_keys()?.phrase().to_string())
}

/// Asks the chain whether this account may use the chat, and renews or withdraws its pass.
#[tauri::command]
pub async fn chat_access(
    action: Option<ChatAction>,
    marks: Option<Vec<TrialMark>>,
    state: tauri::State<'_, WalletState>,
) -> Result<ChatAccess, BackendError> {
    let guard = state.read().await;
    let client = guard.current_client()?;
    let mainnet = guard.current_network() == Network::MAINNET;
    let me = client.nyxd.address();
    let developer = developer();

    let mut access = ChatAccess {
        allowed: false,
        delegated: None,
        bonded: None,
        sent: None,
        paid_until: None,
        trial_until: None,
        trial_available: false,
        stake_needs_consent: false,
        locked_until: None,
        would_lock_until: None,
        minimum: to_nym(MIN_UNYM),
        developer_address: developer.as_ref().map(ToString::to_string),
        mainnet,
    };
    if !mainnet {
        return Ok(access); // sandbox tokens are free; the mainnet pass, if any, stays as it is
    }

    let nyxd = &client.nyxd;
    let now = block_time(nyxd, None).await?;
    let transfers = async {
        match &developer {
            Some(to) => payments(nyxd, &me, to).await,
            None => Ok(Vec::new()),
        }
    };
    let (delegations, bond, transfers) =
        tokio::join!(delegations(nyxd, &me), bonded(nyxd, &me), transfers);

    if trial_time().is_none() {
        // either just published by the page, or left there by an earlier installation
        if let Some(started) = guard
            .chat_keys()?
            .trial_started(marks.as_deref().unwrap_or_default())
        {
            let started = started.min(now);
            write_private(TRIAL_FILE, &Trial { started })
                .map_err(|_| BackendError::UnknownStorageDirectory)?;
        }
    }
    let trial = trial_time();
    let transfers = transfers.map(|payments| paid(&payments, trial.as_ref()));
    let month = month_from(now, trial.as_ref());
    let trial = trial.map(|trial| trial.end);

    let failed = delegations.is_err() || bond.is_err() || transfers.is_err();
    let stake = Stake {
        delegations: delegations
            .as_ref()
            .map_or_else(|_| Vec::new(), Clone::clone),
        bonded: bond.as_ref().map_or(0, |amount| *amount),
    };
    let mut consents = stake_consents();
    let known = consents.len();
    let accept = action == Some(ChatAction::AcceptStake) && stake.enough();
    if accept {
        consents.entry(me.to_string()).or_insert(month);
    } else if !stake.enough() && !failed {
        consents.remove(me.as_ref()); // withdrawn elsewhere: a new stake starts a new month
    }
    if consents.len() != known {
        let saved = write_private(STAKE_FILE, &consents);
        if accept {
            saved.map_err(|_| BackendError::UnknownStorageDirectory)?;
        }
    }
    let accepted = consents.get(me.as_ref()).copied();
    let staked = stake.enough() && accepted.is_some();

    let paid_until = transfers.as_ref().map_or(0, |(until, _)| *until);
    let open_until =
        paid_until
            .max(trial.unwrap_or(0))
            .max(if staked { now + PASS_SECS } else { 0 });

    access.allowed = open_until > now;
    access.paid_until = Some(paid_until).filter(|until| *until > now);
    access.trial_until = trial.filter(|until| *until > now);
    access.trial_available = trial.is_none();
    access.stake_needs_consent = stake.enough() && accepted.is_none();
    access.would_lock_until = Some(month + MONTH_SECS);
    access.locked_until = accepted
        .map(|accepted| accepted + MONTH_SECS)
        .filter(|until| staked && *until > now);
    let show = |name: &str, amount: Result<u128, NyxdError>| {
        amount
            .map_err(|err| log::warn!("chat access: {name} unavailable: {err}"))
            .ok()
            .map(to_nym)
    };
    access.delegated = show("delegations", delegations.map(|_| stake.delegated()));
    access.bonded = show("bond", bond);
    access.sent = show("transfers", transfers.map(|(_, rest)| rest));

    if access.allowed {
        let trial_left = (paid_until <= now && !staked).then(|| open_until - now);
        if let Err(err) = write_pass((open_until - now).min(PASS_SECS), trial_left) {
            log::error!("chat pass not saved: {err}");
        }
    } else if !failed {
        remove_pass(); // a network failure alone never closes the chat
    }
    log::info!("chat access: {}", access.allowed);
    Ok(access)
}

#[cfg(test)]
mod tests {
    use super::*;

    const ME: &str = "n1me";
    const DEV: &str = "n1dev";

    fn transfer(from: &str, to: &str, amount: &str) -> Event {
        Event::new(
            "transfer",
            [("recipient", to), ("sender", from), ("amount", amount)],
        )
    }

    #[test]
    fn reads_unym_from_coin_lists() {
        assert_eq!(unym_in("100000000unym"), MIN_UNYM);
        assert_eq!(unym_in("7unyx,100000000unym"), MIN_UNYM);
        assert_eq!(unym_in("100000000unyx"), 0);
        assert_eq!(unym_in(""), 0);
        assert_eq!(unym_in("-5unym"), 0);
    }

    #[test]
    fn counts_only_my_transfers_to_the_developer() {
        let events = [
            transfer(ME, DEV, "60000000unym"),
            transfer(ME, "n1fees", "5000unym"),
            transfer("n1other", DEV, "900000000unym"),
            transfer(DEV, ME, "900000000unym"),
            transfer(ME, DEV, "40000000unym"),
        ];
        assert_eq!(transferred(&events, ME, DEV), MIN_UNYM);
    }

    #[test]
    fn every_hundred_pays_for_a_month() {
        let day = |n: u64| 1_800_000_000 + n * DAY_SECS;
        let paid = |payments: &[(u64, u128)]| super::paid(payments, None);
        assert_eq!(paid(&[]), (0, 0));
        assert_eq!(paid(&[(day(0), MIN_UNYM - 1)]), (0, MIN_UNYM - 1));
        assert_eq!(paid(&[(day(0), MIN_UNYM)]), (day(30), 0));
        assert_eq!(paid(&[(day(0), 2 * MIN_UNYM)]), (day(60), 0));
        // two halves: the month starts when the second one arrives
        let half = MIN_UNYM / 2;
        assert_eq!(paid(&[(day(0), half), (day(5), half)]), (day(35), 0));
        // paid early: added to the current month; paid late: starts anew
        assert_eq!(
            paid(&[(day(0), MIN_UNYM), (day(20), MIN_UNYM)]),
            (day(60), 0)
        );
        assert_eq!(
            paid(&[(day(0), MIN_UNYM), (day(90), MIN_UNYM)]),
            (day(120), 0)
        );
        assert!(paid(&[(day(0), u128::MAX)]).0 > day(30));
    }

    #[test]
    fn what_is_paid_during_the_trial_starts_after_it() {
        let day = |n: u64| 1_800_000_000 + n * DAY_SECS;
        let trial = day(0)..day(7);
        let paid = |payments: &[(u64, u128)]| super::paid(payments, Some(&trial)).0;
        assert_eq!(paid(&[(day(1), MIN_UNYM)]), day(37));
        assert_eq!(paid(&[(day(1), 2 * MIN_UNYM)]), day(67));
        assert_eq!(paid(&[(day(1), MIN_UNYM), (day(6), MIN_UNYM)]), day(67));
        // the last day belongs to the trial, afterwards it no longer matters
        assert_eq!(paid(&[(day(7), MIN_UNYM)]), day(37));
        assert_eq!(paid(&[(day(9), MIN_UNYM)]), day(39));
        // a month that was already running when the trial began is not pushed back
        assert_eq!(
            super::paid(&[(day(0) - 1, MIN_UNYM)], Some(&trial)).0,
            day(30) - 1
        );
    }

    #[test]
    fn a_stake_agreed_during_the_trial_is_held_for_a_month_after_it() {
        let trial = 1_000..1_000 + TRIAL_SECS;
        assert_eq!(month_from(1_000 + DAY_SECS, Some(&trial)), trial.end);
        assert_eq!(month_from(trial.end, Some(&trial)), trial.end);
        assert_eq!(month_from(trial.end + 5, Some(&trial)), trial.end + 5);
        assert_eq!(month_from(7, None), 7);
    }

    #[test]
    fn only_the_stake_that_keeps_the_chat_open_is_held() {
        let stake = |bonded| Stake {
            delegations: vec![(1, MIN_UNYM), (2, 5), (3, MIN_UNYM - 5)],
            bonded,
        };
        // small or spare delegations may go
        assert!(stake(0).without(Unstake::Delegation(2)).enough());
        assert!(stake(0).without(Unstake::Delegation(1)).enough());
        assert!(!stake(0)
            .without(Unstake::Delegation(1))
            .without(Unstake::Delegation(2))
            .enough());
        // the bond may go while the delegations are enough, and the other way round
        assert!(stake(MIN_UNYM).without(Unstake::Bond).enough());
        let bond = |bonded| Stake {
            delegations: vec![(1, 7)],
            bonded,
        };
        assert!(!bond(MIN_UNYM).without(Unstake::Bond).enough());
        assert!(!bond(MIN_UNYM).without(Unstake::Pledge(1)).enough());
        assert!(bond(MIN_UNYM + 1).without(Unstake::Pledge(1)).enough());
        assert!(!bond(5).without(Unstake::Pledge(MIN_UNYM)).enough());
        // together they are not added up
        assert!(!Stake {
            delegations: vec![(1, MIN_UNYM - 1)],
            bonded: MIN_UNYM - 1
        }
        .enough());
    }

    #[test]
    fn a_confirmed_removal_does_not_hold_forever() {
        let ago = |secs| Duration::from_secs(secs);
        let confirmed = |real, wall| {
            Confirmed(
                Instant::now().checked_sub(ago(real)).unwrap(),
                SystemTime::now() - ago(wall),
            )
            .holds()
        };
        assert!(Confirmed::now().holds());
        assert!(confirmed(60, 60));
        // the phone slept: only the wall clock went on
        assert!(!confirmed(5, 3_600));
        assert!(!Confirmed(Instant::now(), SystemTime::now() + ago(3_600)).holds());
    }

    #[test]
    fn ignores_other_events() {
        let mut event = transfer(ME, DEV, "900000000unym");
        event.kind = "coin_spent".to_string();
        assert_eq!(transferred(&[event], ME, DEV), 0);
    }
}

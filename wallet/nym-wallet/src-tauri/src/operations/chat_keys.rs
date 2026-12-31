// SPDX-License-Identifier: Apache-2.0

//! Keys that the chat gets from the wallet's recovery phrase.
//!
//! One phrase opens both, but the chat must never hold the phrase that controls the money. So it
//! gets a phrase of its own, computed from the wallet's one: the same wallet phrase always gives the
//! same chat account, and there is no way back from the chat's phrase to the wallet's.
//!
//! The second key signs the mark that the trial has been used. The mark lives on the public servers
//! that hold the chat's name directory. It carries nothing but the time and a public key that cannot
//! be linked to the wallet's address or to the chat account.

use bip39::Mnemonic;
use hmac::{Hmac, Mac};
use k256::schnorr::{Signature, SigningKey, VerifyingKey};
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256, Sha512};
use zeroize::Zeroizing;

// changing either label gives everyone a new chat account or a new trial
const CHAT_LABEL: &[u8] = b"rhenym/chat/v1";
const TRIAL_LABEL: &[u8] = b"rhenym/trial/v1";

/// Application-specific data, one record per author and `d` tag (NIP-78)
const MARK_KIND: u32 = 30078;
const MARK_TAG: &str = "rhenym-trial";

pub(crate) struct ChatKeys {
    phrase: Zeroizing<String>,
    trial: SigningKey,
}

/// The mark as the servers store it (a NIP-01 event)
#[derive(Clone, Debug, Serialize, Deserialize)]
pub struct TrialMark {
    id: String,
    pubkey: String,
    created_at: u64,
    kind: u32,
    tags: Vec<Vec<String>>,
    content: String,
    sig: String,
}

fn derive(seed: &[u8], label: &[u8]) -> Zeroizing<[u8; 32]> {
    let mut mac = Hmac::<Sha512>::new_from_slice(label).expect("any key length will do");
    mac.update(seed);
    let mut out = Zeroizing::new([0u8; 32]);
    out.copy_from_slice(&mac.finalize().into_bytes()[..32]);
    out
}

impl ChatKeys {
    pub(crate) fn new(wallet: &Mnemonic) -> Option<Self> {
        let seed = Zeroizing::new(wallet.to_seed(""));
        let phrase = Mnemonic::from_entropy(derive(&seed[..], CHAT_LABEL).as_slice()).ok()?;
        Some(ChatKeys {
            phrase: Zeroizing::new(phrase.to_string()),
            trial: SigningKey::from_bytes(derive(&seed[..], TRIAL_LABEL).as_slice()).ok()?,
        })
    }

    pub(crate) fn phrase(&self) -> &str {
        &self.phrase
    }

    fn pubkey(&self) -> String {
        hex::encode(self.trial.verifying_key().to_bytes())
    }

    pub(crate) fn mark(&self, started: u64) -> Option<TrialMark> {
        let mut mark = TrialMark {
            id: String::new(),
            pubkey: self.pubkey(),
            created_at: started,
            kind: MARK_KIND,
            tags: vec![vec!["d".to_string(), MARK_TAG.to_string()]],
            content: String::new(),
            sig: String::new(),
        };
        let id = mark.hash()?;
        let signature = self.trial.sign_raw(&id, &[0u8; 32]).ok()?;
        mark.id = hex::encode(id);
        mark.sig = hex::encode(signature.to_bytes());
        Some(mark)
    }

    /// Leaves only the marks signed with our own key.
    pub(crate) fn own(&self, marks: Vec<TrialMark>) -> Vec<TrialMark> {
        let me = self.pubkey();
        marks
            .into_iter()
            .filter(|mark| mark.pubkey == me && mark.is_valid())
            .collect()
    }

    /// When the trial started, by the oldest of our own marks among whatever the servers returned.
    pub(crate) fn trial_started(&self, marks: &[TrialMark]) -> Option<u64> {
        marks
            .iter()
            .filter(|mark| mark.pubkey == self.pubkey() && mark.is_valid())
            .map(|mark| mark.created_at)
            .min()
    }
}

impl TrialMark {
    fn hash(&self) -> Option<[u8; 32]> {
        let event = serde_json::json!([
            0,
            self.pubkey,
            self.created_at,
            self.kind,
            self.tags,
            self.content
        ]);
        Some(Sha256::digest(serde_json::to_vec(&event).ok()?).into())
    }

    fn is_valid(&self) -> bool {
        let check = || {
            let id = self.hash()?;
            let key = VerifyingKey::from_bytes(&hex::decode(&self.pubkey).ok()?).ok()?;
            let signature = Signature::try_from(&hex::decode(&self.sig).ok()?[..]).ok()?;
            key.verify_raw(&id, &signature).ok()?;
            Some(hex::encode(id) == self.id)
        };
        self.kind == MARK_KIND
            && self.tags.iter().any(|tag| tag[..] == ["d", MARK_TAG])
            && check().unwrap_or(false)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const WALLET: &str = "abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon art";

    fn keys(phrase: &str) -> ChatKeys {
        ChatKeys::new(&phrase.parse().unwrap()).unwrap()
    }

    #[test]
    fn the_chat_phrase_is_stable_and_not_the_wallets() {
        let phrase = keys(WALLET).phrase().to_string();
        assert_eq!(phrase, keys(WALLET).phrase());
        assert_ne!(phrase, WALLET);
        assert_eq!(phrase.split(' ').count(), 24);
        // a release that changes this would cut everyone off from their chat account
        assert_eq!(
            phrase,
            "nature latin student february celery stool short pencil cotton laptop plug before \
             caution proud million veteran song yard powder arrive endorse smart assume glad"
        );
        let other = "legal winner thank year wave sausage worth useful legal winner thank yellow";
        assert_eq!(keys(other).phrase().split(' ').count(), 24);
        assert_ne!(phrase, keys(other).phrase());
    }

    #[test]
    fn only_our_own_untouched_marks_count() {
        let me = keys(WALLET);
        let other =
            keys("legal winner thank year wave sausage worth useful legal winner thank yellow");
        let mark = me.mark(1_800_000_000).unwrap();
        assert_eq!(me.trial_started(&[]), None);
        assert_eq!(me.trial_started(&[mark.clone()]), Some(1_800_000_000));
        assert_eq!(
            me.trial_started(&[mark.clone(), me.mark(1_700_000_000).unwrap()]),
            Some(1_700_000_000)
        );
        assert_eq!(other.trial_started(&[mark.clone()]), None);
        let mut moved = mark.clone();
        moved.created_at += 1;
        assert_eq!(me.trial_started(&[moved]), None);
        let mut unsigned = mark;
        unsigned.sig = "00".repeat(64);
        assert_eq!(me.trial_started(&[unsigned.clone()]), None);
        assert_eq!(me.own(vec![unsigned, me.mark(5).unwrap()]).len(), 1);
        assert!(other.own(vec![me.mark(5).unwrap()]).is_empty());
    }
}

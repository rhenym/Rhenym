import React from 'react';
import { HelpDialog, HelpIntro, type HelpPart } from '../Help/HelpDialog';
import { ChoosePicture, ChosenPicture, GivePicture, ReturnPicture, RewardPicture } from './DelegationPictures';

const PARTS: HelpPart[] = [
  {
    title: 'What it is',
    Picture: GivePicture,
    lines: [
      'You add your NYM to the stake of a node, a server that carries the traffic of the Nym network. The NYM stay yours: the operator of the node cannot spend them.',
    ],
  },
  {
    title: 'What it is for',
    Picture: ChosenPicture,
    lines: [
      'Every hour the network chooses which nodes will work. The more stake a node has and the better it performs, the higher its chance.',
      'You help reliable nodes and get a share of their reward. A delegation of 100 NYM or more also opens the chat.',
    ],
  },
  {
    title: 'How the reward is counted',
    Picture: RewardPicture,
    lines: [
      'A reward comes for every hour in which the node was chosen and worked. The operator first takes the operating cost and the profit margin, the rest is split between everyone by their stake.',
      'The reward is added to your delegation by itself and then earns too. You can claim it at any time.',
    ],
  },
  {
    title: 'How to choose a node',
    Picture: ChoosePicture,
    lines: [
      'Performance: the closer to 100%, the better.',
      'Saturation: below 100%. The stake above the limit earns nothing, and everyone on the node gets less.',
      'Margin and operating cost: the lower they are, the more is left for you.',
      'It is safer to split a large amount between several nodes.',
    ],
  },
  {
    title: 'How to get the NYM back',
    Picture: ReturnPicture,
    lines: [
      'Press the three dots next to the node and choose “Undelegate”. The whole amount comes back with the reward, usually within an hour. A part cannot be taken out.',
      'If the delegation opens the chat, it cannot be withdrawn in this app for the first 30 days, and after it is withdrawn the chat closes.',
      'If you agreed to this during the trial, its remaining days are added to the 30.',
    ],
  },
  {
    title: 'What to keep in mind',
    lines: [
      'The reward is not guaranteed: if the node is not chosen, works badly or shuts down, there is none.',
      'The network does not take away delegated NYM for the mistakes of a node, but their price can go down as well as up.',
      'Each operation has a small network fee, so leave a little NYM on the balance.',
    ],
  },
];

export const DelegationIntro = ({ onHelp }: { onHelp: () => void }) => (
  <HelpIntro
    title="Delegation"
    label="More about delegation"
    text="You add your NYM to a node of the Nym network: it gets more work, and you get a share of its reward. The NYM stay yours and can be taken back."
    onHelp={onHelp}
  />
);

export const DelegationHelp = ({ onClose }: { onClose: () => void }) => (
  <HelpDialog title="Delegation in simple words" parts={PARTS} onClose={onClose} />
);

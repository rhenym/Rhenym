import React from 'react';
import { HelpDialog, HelpIntro, type HelpPart } from '../Help/HelpDialog';
import { RewardPicture, ReturnPicture } from '../Delegation/DelegationPictures';
import { OwnNodePicture, PledgePicture, SteadyPicture } from './BondingPictures';
import {
  AnswersPicture,
  CheckPicture,
  EnterPicture,
  FundPicture,
  InstallPicture,
  LinkPicture,
  NeedPicture,
} from './InstallPictures';

const PARTS: HelpPart[] = [
  {
    title: 'What it is',
    Picture: PledgePicture,
    lines: [
      'Bonding adds your own server to the Nym network as a node. For this you lock a pledge of at least 100 NYM.',
      'The pledge shows that the operator is serious. It stays yours, counts as stake of the node and comes back when you stop.',
    ],
  },
  {
    title: 'How it differs from delegation',
    Picture: OwnNodePicture,
    lines: [
      'Bonding: the node is yours. You need a server that is always on, and some experience with Linux.',
      'Delegation: you support someone else’s node. No server is needed, a few taps are enough.',
      'If you have no server of your own, choose delegation.',
    ],
  },
  {
    title: 'Step 1. What you need',
    Picture: NeedPicture,
    lines: [
      'A server (VPS) with Ubuntu 26.04 or Debian 13 and its own IPv4 and IPv6 addresses. The processor matters most: a real one at 2.8 GHz or more. One server carries one node.',
      'At least 101 NYM on your balance: 100 for the pledge and the rest for fees. Another 10 NYM go to the node’s own account in step 6. One account can bond one node.',
      'A domain that leads to the server. The free name from the hosting provider will do, for example vmi1234567.contaboserver.net. Without a domain the node will not appear in the Rhenym list.',
    ],
  },
  {
    title: 'Step 2. Sign in to the server',
    Picture: EnterPicture,
    lines: [
      'On a computer open PowerShell or Terminal, on a phone any SSH app. Type the command, but put the address of your server instead of 203.0.113.10. Then enter the password from the hosting provider: it stays invisible while you type.',
      { command: 'ssh root@203.0.113.10' },
      'If the hosting provider has its own firewall, open these ports in its panel: 22, 80, 1789, 1790, 8080, 8443, 9000, 9001 and 41264 (TCP), 51264 (UDP).',
    ],
  },
  {
    title: 'Step 3. Start the installer',
    Picture: InstallPicture,
    lines: [
      'This is the official Nym program. It downloads the latest node, sets it up, gets a certificate and makes the node start by itself after a reboot.',
      {
        command:
          'cd ~ && wget -O nym-node-cli.py https://raw.githubusercontent.com/nymtech/nym/refs/heads/develop/scripts/nym-node-setup/nym-node-cli.py && chmod +x nym-node-cli.py && ./nym-node-cli.py install',
      },
      'Read the conditions on the screen. If you agree with them, type ACCEPT and press Enter.',
    ],
  },
  {
    title: 'Step 4. Answer the questions',
    Picture: AnswersPicture,
    lines: [
      'Node mode: type entry-gateway. People connect to such a node directly, and it can appear in the Rhenym list. An exit-gateway also lets other people’s traffic out to the internet, and complaints about it come to you. A mixnode only passes packets on.',
      'WireGuard: type n if you do not want NymVPN traffic to go out to the internet from your server.',
      'Hostname: your domain. Location: the country of the server in two letters, for example DE.',
      'Email, moniker (the name of the node) and description: anyone can see them, so do not give a personal address. SSH port: just press Enter if you have not changed it.',
    ],
  },
  {
    title: 'Step 5. Bond the node in the app',
    Picture: LinkPicture,
    lines: [
      'When the installation is over, the server shows the Identity Key and the address of the node and waits. Do not close the window.',
      'Press “Bond” on this page. Paste the Identity Key and enter the address of the node: your domain or IP. Leave the port as it is.',
      'Set the pledge from 100 NYM, the operating cost and the profit margin. After that the app shows a long message.',
      'Copy the message, paste it on the server and press Enter. The server answers with a signature: copy it, paste it in the app and confirm. Then press 1 and Enter on the server.',
      'The message and the signature are not secret: you can send them to yourself between the phone and the computer. Never enter your recovery phrase on the server.',
    ],
  },
  {
    title: 'Step 6. Top up the node’s account',
    Picture: FundPicture,
    lines: [
      'The node has its own account and pays small network fees from it. This command on the server shows its address:',
      { command: "curl -s http://127.0.0.1:8080/api/v2/auxiliary-details | grep -o 'n1[a-z0-9]*'" },
      'Send 10 NYM to it from your balance. With less than 1 NYM there the node gets a lower score and is chosen less often.',
    ],
  },
  {
    title: 'Step 7. Check the node and save its keys',
    Picture: CheckPicture,
    lines: [
      'This command on the server must answer “active”. The node joins the network with the next epoch, within an hour.',
      { command: 'systemctl is-active nym-node' },
      'Put the keys of the node into one file on the server:',
      { command: 'tar czf ~/nym-node-keys.tar.gz -C ~ .nym' },
      'Then download it: run this in a new window on your computer, with the address of your server. Without these keys the node cannot be restored if the server is lost. Do not show the file to anyone.',
      { command: 'scp root@203.0.113.10:nym-node-keys.tar.gz .' },
      'If the node is not in the Rhenym list after a few hours, open “Chats”, tap the network line at the top and choose “Your node in the list”: there is a ready command.',
    ],
  },
  {
    title: 'How the operator earns',
    Picture: RewardPicture,
    lines: [
      'A reward comes for every hour in which the node was chosen and worked. From it you first get the operating cost and the profit margin you have set.',
      'The rest is split between you and those who delegated to the node, by the size of the stake.',
    ],
  },
  {
    title: 'How to earn more',
    Picture: SteadyPicture,
    lines: [
      'Keep the node on and up to date: performance matters most when nodes are chosen.',
      'Attract delegations: the closer the saturation is to 100%, the better the chance. Above 100% the reward of everyone gets smaller.',
      'A high margin and cost put delegators off.',
    ],
  },
  {
    title: 'How to stop',
    Picture: ReturnPicture,
    lines: [
      'Choose “Unbond” in the settings of the node. The pledge comes back with the reward, usually within an hour.',
      'The node leaves the network and loses all its delegations for good, so do not unbond just to update the server.',
      'If the bond opens the chat, it cannot be withdrawn in this app for the first 30 days, and after it is withdrawn the chat closes.',
      'If you agreed to this during the trial, its remaining days are added to the 30.',
    ],
  },
  {
    title: 'What to keep in mind',
    lines: [
      'The reward is not guaranteed, while the server has to be paid for every month.',
      'The price of NYM can go down as well as up.',
    ],
  },
];

export const BondingIntro = ({ onHelp }: { onHelp: () => void }) => (
  <HelpIntro
    title="Bonding"
    label="More about bonding and installing a node"
    text="You run a node of the Nym network on your own server and lock a pledge of at least 100 NYM for it. The node earns rewards for its work. The NYM stay yours and come back when you stop."
    onHelp={onHelp}
  />
);

export const BondingHelp = ({ onClose }: { onClose: () => void }) => (
  <HelpDialog title="Bonding in simple words" parts={PARTS} onClose={onClose} />
);

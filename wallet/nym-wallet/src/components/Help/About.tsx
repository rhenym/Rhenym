import React from 'react';
import { Typography } from '@mui/material';
import { HelpDialog, type HelpPart } from './HelpDialog';
import {
  AppPicture,
  DecentralPicture,
  MachinePicture,
  NoisePicture,
  RoutePicture,
  ShieldPicture,
  ThanksPicture,
  TracesPicture,
} from './AboutPictures';

const PARTS: HelpPart[] = [
  {
    title: 'Why encryption alone is not enough',
    Picture: TracesPicture,
    lines: [
      'Most messengers hide the text. What stays visible is whom you write to, when, how often and from where. These traces are called metadata.',
      'They are enough to see your friends, habits, work and plans without reading a single word.',
    ],
  },
  {
    title: 'How Nym hides the traces',
    Picture: RoutePicture,
    lines: [
      'Your phone wraps every message in several layers of encryption and sends it through five nodes: an entry node, three mixing nodes and the node of the person you write to.',
      'Each node knows only its neighbours: where the packet came from and where it goes next. None of them sees both ends of the route.',
      'The mixing nodes hold every packet for a random moment, so packets leave in a different order than they came in.',
    ],
  },
  {
    title: 'Noise that protects',
    Picture: NoisePicture,
    lines: [
      'All packets are the same size. Between the real ones the phone sends empty ones that look exactly the same.',
      'Someone who watches your connection sees an even stream and cannot tell when you are writing and when you are silent.',
    ],
  },
  {
    title: 'Why there is no centre',
    Picture: DecentralPicture,
    lines: [
      'An ordinary service has an owner and servers through which everything passes. They can be hacked, bought, switched off or made to hand over the data.',
      'Nym is run by independent people in many countries. No one of them sees the whole picture, and there is no one who could give it away.',
      'The route is chosen by your phone, anew for every packet. To follow you, someone would have to watch a large part of the network at once.',
      'NYM hold this together: nodes earn them for honest work, and everyone who delegates helps to choose the reliable ones.',
    ],
  },
  {
    title: 'Privacy in the age of AI',
    Picture: MachinePicture,
    lines: [
      'What once took many analysts, a machine now does in seconds: it gathers traces from everywhere, links them, recognises a person and guesses what they will do next.',
      'In bad hands this means total surveillance, tailor-made fraud, and pressure on people through what is known about them. It needs no text, traces are enough.',
      'Nym takes away the raw material. Packets look alike, their order is mixed, the real ones are lost among the empty ones. What was not collected cannot be analysed.',
      'Privacy is not a wish to hide something wrong. It is the right to think, talk and make mistakes without being watched.',
    ],
  },
  {
    title: 'What this app adds',
    Picture: ShieldPicture,
    lines: [
      'No phone number, no email, no sign-up. Your name in the chat is computed from your recovery phrase.',
      'Messages are encrypted on your phone and opened only on the phone of the other person. Until it is online, they wait at its node, still encrypted. There is no server with your conversations.',
      'Everything opens with one phrase, yet the part that handles messages never sees the keys to your NYM.',
      'The app locks by itself when it stays minimised or closed for too long.',
    ],
  },
  {
    title: 'What to keep in mind',
    lines: [
      'Nobody can honestly promise complete anonymity. Nym makes watching you very hard, not impossible.',
      'The entry node and the directory of names see your internet address, but not whom you write to through Nym. In the background the chat saves data and sends almost no empty packets; this can be changed in its settings.',
      'Transfers, delegations and balances are recorded on the public blockchain, and the wallet connects to it directly.',
      'Whoever has your recovery phrase or your unlocked phone sees everything.',
    ],
  },
  {
    title: 'Thank you',
    Picture: ThanksPicture,
    lines: [
      'To the developers and researchers of Nym, who have spent years turning the idea of an anonymous network into one that works, and who opened its code to everyone. This app is built on their wallet, their network and their tools.',
      'To the operators whose nodes carry other people’s messages day and night, and to everyone who supports them with a delegation.',
      'Rhenym is an independent app and is not affiliated with Nym Technologies SA.',
    ],
  },
];

/** What a person should know before trusting the app: how the network hides them, and where its limits are. */
export const About = ({ onClose }: { onClose: () => void }) => (
  <HelpDialog title="Next generation of privacy" parts={PARTS} onClose={onClose}>
    <AppPicture />
    <Typography variant="body1" sx={{ lineHeight: 1.6 }}>
      Rhenym is a NYM wallet and a private messenger in one app. Everything you write here travels through Nym, a
      network built so that nobody can find out who talks to whom. Today it is one of the strongest ways to stay private
      online.
    </Typography>
  </HelpDialog>
);

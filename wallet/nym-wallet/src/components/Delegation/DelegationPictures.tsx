import React from 'react';
import { Coin, Frame, Person, Server } from '../Help/pictures';

/** You add NYM to a node. */
export const GivePicture = () => (
  <Frame>
    <Person x={52} y={62} />
    <path className="a" d="M92 60h118M202 52l9 8-9 8" />
    <Coin x={118} y={40} />
    <Coin x={148} y={40} />
    <Coin x={178} y={40} />
    <Server x={262} y={62} lit />
  </Frame>
);

/** A node with more stake is chosen to carry the traffic. */
export const ChosenPicture = () => (
  <Frame>
    <Server x={60} y={56} />
    <Server x={160} y={56} lit />
    <Server x={260} y={56} />
    <Coin x={60} y={102} r={9} />
    <Coin x={140} y={102} r={9} />
    <Coin x={160} y={102} r={9} />
    <Coin x={180} y={102} r={9} />
    <Coin x={260} y={102} r={9} />
    <path className="a" d="M96 56h26M198 56h26M116 50l7 6-7 6M218 50l7 6-7 6" />
    <path className="a" d="M150 12l7 7 13-13" />
  </Frame>
);

/** Every hour the reward is split between the operator and the delegators. */
export const RewardPicture = () => (
  <Frame>
    <circle className="g" cx={52} cy={60} r={27} />
    <path className="a" d="M52 43v17l12 8" />
    <path className="l" d="M90 60h28M111 54l8 6-8 6" />
    <Server x={156} y={62} lit />
    <path className="l" d="M190 52l38-20M190 70l38 18" />
    <Person x={258} y={40} />
    <Coin x={246} y={92} />
    <Coin x={272} y={92} />
    <Coin x={298} y={92} />
  </Frame>
);

/** Saturation: stake above the limit does not earn. */
export const ChoosePicture = () => (
  <Frame>
    <rect className="p" x={56} y={62} width={44} height={42} rx={5} />
    <rect className="p" x={138} y={44} width={44} height={60} rx={5} />
    <rect className="p" x={220} y={36} width={44} height={68} rx={5} />
    <path className="e" d="M220 36v-13a5 5 0 0 1 5-5h34a5 5 0 0 1 5 5v13z" />
    <path className="l" strokeDasharray="5 6" d="M28 36h264" />
    <path className="l" d="M28 104h264" />
    <text className="s" x={30} y={29}>
      100%
    </text>
    <path className="a" d="M150 26l7 7 13-13" />
  </Frame>
);

/** The NYM come back to you. */
export const ReturnPicture = () => (
  <Frame>
    <Server x={58} y={62} />
    <path className="a" d="M94 60h118M204 52l9 8-9 8" />
    <Coin x={122} y={40} />
    <Coin x={152} y={40} />
    <Coin x={182} y={40} />
    <circle className="g" cx={152} cy={90} r={14} />
    <path className="a" d="M152 82v8l6 4" />
    <Person x={262} y={62} />
  </Frame>
);

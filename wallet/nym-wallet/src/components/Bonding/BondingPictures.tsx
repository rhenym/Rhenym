import React from 'react';
import { Coin, Frame, Lock, Person, Server } from '../Help/pictures';

/** A pledge joins your server to the network. */
export const PledgePicture = () => (
  <Frame>
    <Person x={46} y={62} />
    <path className="a" d="M80 60h42M114 52l9 8-9 8" />
    <circle className="g" cx={156} cy={60} r={27} />
    <Coin x={156} y={74} r={9} />
    <Lock x={156} y={50} />
    <path className="a" d="M190 60h42M224 52l9 8-9 8" />
    <Server x={270} y={62} lit />
  </Frame>
);

/** Several people support one node; its owner runs the machine. */
export const OwnNodePicture = () => (
  <Frame>
    <Server x={88} y={58} lit />
    <Person x={36} y={62} />
    <path className="a" d="M66 102h44" />
    <path className="l" strokeDasharray="5 6" d="M160 14v92" />
    <Server x={286} y={58} />
    <Coin x={196} y={32} />
    <Coin x={196} y={60} />
    <Coin x={196} y={88} />
    <path className="l" d="M214 34l36 18M214 60h36M214 86l36-18" />
  </Frame>
);

/** A clock that never stops and stake that grows up to the limit. */
export const SteadyPicture = () => (
  <Frame>
    <Server x={62} y={62} lit />
    <path className="a" d="M104 78a22 22 0 1 0 6-22M104 46l5 11 12-3" />
    <path className="l" d="M126 48v14l9 6" />
    <path className="l" strokeDasharray="5 6" d="M178 30h116" />
    <path className="l" d="M178 100h116" />
    <rect className="p" x={186} y={78} width={24} height={22} rx={4} />
    <rect className="p" x={222} y={56} width={24} height={44} rx={4} />
    <rect className="p" x={258} y={36} width={24} height={64} rx={4} />
  </Frame>
);

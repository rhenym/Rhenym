import React from 'react';
import { Coin, Frame, Hex, Phone, Server } from '../Help/pictures';

const Tick = ({ x, y }: { x: number; y: number }) => <path className="a" d={`M${x - 6} ${y}l4 5 8-10`} />;

/** A window with a command line. */
const Terminal = ({ x, y, w = 92 }: { x: number; y: number; w?: number }) => (
  <g>
    <rect className="f" x={x - w / 2} y={y - 32} width={w} height={64} rx={8} />
    <path className="l" d={`M${x - w / 2} ${y - 18}h${w}`} />
    <path className="a" d={`M${x - w / 2 + 12} ${y - 6}l7 6-7 6M${x - w / 2 + 26} ${y + 7}h18`} />
  </g>
);

/** A server, money and a name. */
export const NeedPicture = () => (
  <Frame>
    <Server x={54} y={62} lit />
    <path className="a" d="M103 60h16M111 52v16" />
    <Coin x={150} y={60} r={20} />
    <path className="a" d="M181 60h16M189 52v16" />
    <rect className="g" x={212} y={42} width={92} height={36} rx={18} />
    <circle className="p" cx={230} cy={60} r={5} />
    <path className="l" d="M244 60h44" />
  </Frame>
);

/** From your computer to the server. */
export const EnterPicture = () => (
  <Frame>
    <Terminal x={76} y={56} w={104} />
    <path className="l" d="M56 100h40" />
    <path className="a" d="M146 60h62M199 51l9 9-9 9" />
    <Server x={258} y={62} lit />
  </Frame>
);

/** The program comes down to the server and starts the node. */
export const InstallPicture = () => (
  <Frame>
    <path className="f" d="M38 66a17 17 0 0 1 2-34a24 24 0 0 1 45-3a19 19 0 0 1 3 37z" />
    <path className="a" d="M64 50v44M55 85l9 9 9-9" />
    <Terminal x={166} y={62} />
    <path className="a" d="M222 62h20M234 54l8 8-8 8" />
    <Server x={280} y={62} lit />
  </Frame>
);

/** Questions with short answers. */
export const AnswersPicture = () => (
  <Frame>
    <rect className="f" x={62} y={12} width={196} height={96} rx={10} />
    {[32, 60, 88].map((y, i) => (
      <g key={y}>
        <path className="l" d={`M80 ${y}h${[48, 34, 42][i]}`} />
        <rect className="g" x={142} y={y - 10} width={70} height={20} rx={10} />
        <path className="l" d={`M154 ${y}h${[40, 26, 34][i]}`} />
        <Tick x={234} y={y} />
      </g>
    ))}
  </Frame>
);

/** The message goes to the server, the signature comes back. */
export const LinkPicture = () => (
  <Frame>
    <Phone x={48} y={60}>
      <Hex x={48} y={60} r={11} lit />
    </Phone>
    <path className="a" d="M86 40h34M184 40h34M209 32l9 8-9 8" />
    <rect className="f" x={126} y={27} width={52} height={26} rx={6} />
    <path className="l" d="M136 36h32M136 44h20" />
    <path className="a" d="M218 84h-34M120 84h-34M95 76l-9 8 9 8" />
    <rect className="g" x={126} y={71} width={52} height={26} rx={6} />
    <path className="a" d="M136 86c5-10 9-10 8-3s5 5 9-2 5 6 14 1" />
    <Server x={266} y={62} lit />
  </Frame>
);

/** Money for the node itself. */
export const FundPicture = () => (
  <Frame>
    <Phone x={56} y={60}>
      <Coin x={56} y={60} r={12} />
    </Phone>
    <path className="a" d="M94 60h92M177 51l9 9-9 9" />
    <Coin x={128} y={36} r={11} />
    <Server x={246} y={62} lit />
    <circle className="g" cx={284} cy={94} r={15} />
    <Coin x={284} y={94} r={9} />
  </Frame>
);

/** The node is in the network, and its keys are put away. */
export const CheckPicture = () => (
  <Frame>
    <path className="l" d="M40 34l36 26M40 88l36-26M76 60l42-28M76 60l42 30" />
    <Hex x={40} y={34} r={13} />
    <Hex x={40} y={88} r={13} />
    <Hex x={118} y={32} r={13} />
    <Hex x={118} y={90} r={13} />
    <Hex x={77} y={60} r={19} lit />
    <Tick x={76} y={60} />
    <path className="l" strokeDasharray="5 6" d="M160 14v92" />
    <path className="g" d="M196 36h28l8 9h56v50a6 6 0 0 1-6 6h-80a6 6 0 0 1-6-6z" />
    <circle className="a" cx={226} cy={74} r={9} />
    <path className="a" d="M235 74h28M254 74v8M263 74v6" />
  </Frame>
);

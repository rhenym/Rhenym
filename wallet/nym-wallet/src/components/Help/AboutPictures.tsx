import React from 'react';
import { Coin, Eye, Frame, Hex, Lock, Person, Phone, Server } from './pictures';

/** One phone: messages and NYM. */
export const AppPicture = () => (
  <Frame>
    <Phone x={160} y={60}>
      <path className="a" d="M147 38h26v16h-16l-6 6v-6h-4z" />
      <Coin x={160} y={80} r={9} />
    </Phone>
    <Hex x={92} y={60} lit />
    <Hex x={52} y={36} />
    <Hex x={52} y={84} />
    <Hex x={228} y={60} lit />
    <Hex x={268} y={36} />
    <Hex x={268} y={84} />
    <path className="l" d="M68 45l8 5M68 75l8-5M252 45l-8 5M252 75l-8-5M110 60h24M186 60h24" />
  </Frame>
);

/** The text is locked, but who writes to whom is in plain sight. */
export const TracesPicture = () => (
  <Frame>
    <Person x={48} y={74} />
    <Person x={272} y={74} />
    <path className="l" d="M80 72h62M178 72h62M232 64l9 8-9 8" />
    <Lock x={160} y={72} />
    <Eye x={160} y={24} />
    <path className="l" strokeDasharray="4 5" d="M134 34L70 56M186 34l64 22" />
  </Frame>
);

/** Phone, entry, three layers of mixing nodes, the node of the other person. */
export const RoutePicture = () => {
  const layers = [112, 160, 208];
  const rows = [26, 60, 94];
  return (
    <Frame>
      {layers
        .slice(0, 2)
        .map((x) =>
          rows.map((from) =>
            rows.map((to) => <path key={`${x}${from}${to}`} className="t" d={`M${x} ${from}L${x + 48} ${to}`} />),
          ),
        )}
      {rows.map((y) => (
        <path key={y} className="t" d={`M66 60L112 ${y}M208 ${y}L254 60`} />
      ))}
      <path className="a" d="M34 60h32L112 94L160 26L208 60L254 60h32" />
      {layers.map((x) =>
        rows.map((y) => (
          <Hex
            key={`${x}${y}`}
            x={x}
            y={y}
            r={13}
            lit={`${x}${y}` === '11294' || `${x}${y}` === '16026' || `${x}${y}` === '20860'}
          />
        )),
      )}
      <Hex x={66} y={60} r={13} lit />
      <Hex x={254} y={60} r={13} lit />
      <rect className="g" x={12} y={42} width={22} height={36} rx={5} />
      <rect className="g" x={286} y={42} width={22} height={36} rx={5} />
    </Frame>
  );
};

/** Real packets among empty ones: all look alike. */
export const NoisePicture = () => (
  <Frame>
    {[34, 62, 90].map((y, row) =>
      Array.from({ length: 5 }, (_, i) => {
        const real = (i * 2 + row * 3) % 5 === 1;
        return (
          <g key={`${y}${i}`}>
            <rect className={real ? 'p' : 'f'} x={22 + i * 24} y={y - 8} width={18} height={16} rx={3} />
            <rect className="f" x={190 + i * 24} y={y - 8} width={18} height={16} rx={3} />
          </g>
        );
      }),
    )}
    <path className="a" d="M148 60h24M164 52l9 8-9 8" />
  </Frame>
);

/** One owner who sees everything, against many who see a little. */
export const DecentralPicture = () => {
  const ring = [0, 1, 2, 3, 4, 5].map((i) => {
    const a = (Math.PI / 3) * i + Math.PI / 6;
    return [Math.round(236 + 42 * Math.cos(a)), Math.round(60 + 42 * Math.sin(a))];
  });
  return (
    <Frame>
      {[
        [28, 26],
        [28, 94],
        [124, 26],
        [124, 94],
      ].map(([x, y]) => (
        <g key={`${x}${y}`}>
          <path className="l" d={`M${x} ${y}L76 60`} />
          <circle className="f" cx={x} cy={y} r={8} />
        </g>
      ))}
      <Server x={76} y={62} />
      <circle className="e" cx={100} cy={32} r={6} />
      <path className="l" strokeDasharray="5 6" d="M160 14v92" />
      {ring.map(([x, y], i) =>
        ring
          .slice(i + 1)
          .map(([x2, y2]) => <path key={`${x}${y}${x2}${y2}`} className="t" d={`M${x} ${y}L${x2} ${y2}`} />),
      )}
      {ring.map(([x, y]) => (
        <Hex key={`${x}${y}`} x={x} y={y} r={12} lit />
      ))}
    </Frame>
  );
};

/** Clear traces make a profile; mixed ones do not. */
export const MachinePicture = () => (
  <Frame>
    <path className="l" d="M20 22h44M20 34h44M20 46h44" />
    <path className="l" d="M76 34h30M99 27l8 7-8 7" />
    <rect className="f" x={122} y={14} width={76} height={92} rx={10} />
    <path className="l" d="M134 14v-7M160 14v-7M186 14v-7M134 106v7M160 106v7M186 106v7" />
    <text className="s" x={160} y={64} style={{ textAnchor: 'middle', fontWeight: 700, fontSize: 20 }}>
      AI
    </text>
    <path className="l" d="M210 34h26M229 27l8 7-8 7" />
    <circle className="e" cx={270} cy={26} r={8} />
    <path className="e" d="M255 48a15 13 0 0 1 30 0z" />
    <path className="a" d="M20 78l9 8 8-13 9 17 8-11 10 7M20 96l10-6 9 9 8-12 9 9 8-6" />
    <path className="a" d="M76 86h30M99 79l8 7-8 7" />
    <path className="a" d="M210 86h26M229 79l8 7-8 7" />
    <circle className="g" cx={270} cy={86} r={17} />
    <text className="s" x={270} y={92} style={{ textAnchor: 'middle', fontWeight: 700, fontSize: 17 }}>
      ?
    </text>
  </Frame>
);

/** Everything is locked on the phone. */
export const ShieldPicture = () => (
  <Frame>
    <Phone x={92} y={60}>
      <Lock x={92} y={62} />
    </Phone>
    <path className="l" strokeDasharray="5 6" d="M126 60h68" />
    <Lock x={160} y={36} />
    <Phone x={228} y={60}>
      <Lock x={228} y={62} />
    </Phone>
  </Frame>
);

export const ThanksPicture = () => (
  <Frame>
    <path className="p" d="M160 98C112 66 122 26 146 26c8 0 13 6 14 11 1-5 6-11 14-11 24 0 34 40-14 72z" />
    {[
      [40, 40],
      [70, 78],
      [280, 40],
      [250, 78],
    ].map(([x, y]) => (
      <Hex key={`${x}${y}`} x={x} y={y} r={15} lit />
    ))}
    <path className="t" d="M53 47l8 20M86 74l42-10M267 47l-8 20M234 74l-42-10" />
  </Frame>
);

import type { PieceType } from '../../../rules/index.ts';

/** The Boxwood silhouettes, defined once per page and drawn with <use>. */
export function PieceShapes() {
  return (
    <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true">
      <symbol id="pc-pawn" viewBox="0 0 100 100">
        <path d="M50 14a15 15 0 0 1 9 27c6 8 9 20 9 34h6v11H26V75h6c0-14 3-26 9-34a15 15 0 0 1 9-27z" />
      </symbol>
      <symbol id="pc-rook" viewBox="0 0 100 100">
        <path d="M28 14h11v9h7v-9h8v9h7v-9h11v24h-6l3 37h6v11H25V75h6l3-37h-6z" />
      </symbol>
      <symbol id="pc-bishop" viewBox="0 0 100 100">
        <path
          d="M50 8a6 6 0 0 1 4 10c10 8 15 18 12 29l-5 8h4v8h-5l4 12h7v11H29V75h7l4-12h-5v-8h4l-5-8c-3-11 2-21 12-29a6 6 0 0 1 4-10zm1 18-7 14 5 3 7-14z"
          fillRule="evenodd"
        />
      </symbol>
      <symbol id="pc-knight" viewBox="0 0 100 100">
        <path
          d="M44 10l8 8c16 4 22 20 20 57h4v11H26V75h6c0-14 8-20 12-30l-12 6-7-9 15-22zm4 20a3.5 3.5 0 1 0 .1 0z"
          fillRule="evenodd"
        />
      </symbol>
      <symbol id="pc-queen" viewBox="0 0 100 100">
        <path d="M20 30 31 56 36 24 44 52 50 18 56 52 64 24 69 56 80 30 73 64H27z" />
        <circle cx="20" cy="26" r="6" />
        <circle cx="36" cy="19" r="6" />
        <circle cx="50" cy="13" r="6.5" />
        <circle cx="64" cy="19" r="6" />
        <circle cx="80" cy="26" r="6" />
        <rect x="25" y="62" width="50" height="9" rx="3" />
        <path d="M29 71h42l5 8H24z" />
        <rect x="20" y="78" width="60" height="11" rx="3" />
      </symbol>
      <symbol id="pc-king" viewBox="0 0 100 100">
        <path d="M45 3h10v7h8v9h-8v11H45V19h-8v-9h8z" />
        <path d="M24 46c0-15 15-18 26-11 11-7 26-4 26 11l-5 18H29z" />
        <circle cx="50" cy="49" r="5" />
        <rect x="26" y="62" width="48" height="9" rx="3" />
        <path d="M30 71h40l5 8H25z" />
        <rect x="20" y="78" width="60" height="11" rx="3" />
      </symbol>
    </svg>
  );
}

const SIZE = 0.86;

/** One piece, centred on the origin, one cell wide. */
export function PieceShape({ type }: { type: PieceType }) {
  return (
    <use
      href={`#pc-${type}`}
      className="sil"
      x={-SIZE / 2}
      y={-SIZE / 2}
      width={SIZE}
      height={SIZE}
    />
  );
}

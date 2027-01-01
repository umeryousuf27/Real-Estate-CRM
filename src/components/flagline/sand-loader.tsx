/** Hourglass ("sand timer") loading indicator in the gold theme. The shared app loader. */
export function SandLoader({ size = 40, label = "Loading" }: { size?: number; label?: string }) {
  return (
    <span className="sand-loader" role="status" aria-label={label}>
      <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden>
        <g className="sand-glass">
          {/* caps + the two bulbs meeting at the neck */}
          <path className="sand-frame" d="M5.5 4h13M5.5 20h13" />
          <path className="sand-frame" d="M7 4 17 4 12 12 17 20 7 20 12 12Z" />
          {/* sand: draining from the top bulb, mounding in the bottom */}
          <path className="sand-fill" d="M9 9h6l-3 3z" />
          <path className="sand-fill" d="M7.8 19h8.4L12 15z" />
          {/* falling stream through the neck */}
          <line className="sand-stream" x1="12" y1="12" x2="12" y2="19" />
        </g>
      </svg>
    </span>
  );
}

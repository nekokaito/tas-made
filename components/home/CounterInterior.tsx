const yarnColors = [
  "var(--counter-ink)",
  "var(--counter-cream)",
  "var(--counter-sage)",
  "var(--counter-trim)",
  "var(--counter-pink)",
];

function YarnRow({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      {yarnColors.map((color, i) => (
        <g
          key={color}
          transform={`translate(${i * 27} ${(i % 2) * -3}) rotate(${i % 2 ? 14 : -14})`}
        >
          <ellipse
            rx="17"
            ry="15"
            fill={color}
            stroke="var(--counter-trim)"
            strokeWidth="1.4"
          />
          <ellipse rx="17" ry="15" fill="url(#counter-thread)" />
          <path
            d="M-12 8Q-4 -5 11 -10M-9 11Q0 -3 14 -7M-4 13Q2 3 15 -3"
            fill="none"
            stroke="var(--counter-cream)"
            opacity=".65"
          />
        </g>
      ))}
    </g>
  );
}

export default function CounterInterior() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 880 420"
      preserveAspectRatio="none"
      className="absolute inset-0 h-full w-full"
    >
      <defs>
        <pattern
          id="counter-thread"
          width="5"
          height="5"
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(32)"
        >
          <path
            d="M0 0V5"
            stroke="var(--counter-ink)"
            opacity=".27"
            strokeWidth="2"
          />
        </pattern>
        <pattern
          id="counter-wall"
          width="34"
          height="32"
          patternUnits="userSpaceOnUse"
        >
          <rect width="34" height="32" fill="var(--counter-cream)" />
          <path d="M2 0V32" stroke="var(--counter-trim)" opacity=".45" />
          <path
            d="m17 13 2 4 2-4-2-4z"
            fill="var(--counter-trim)"
            opacity=".38"
          />
        </pattern>
        <pattern
          id="counter-stripes"
          width="80"
          height="85"
          patternUnits="userSpaceOnUse"
          patternTransform="skewX(-7)"
        >
          <rect width="80" height="85" fill="var(--counter-cream)" />
          <rect width="40" height="85" fill="var(--counter-pink)" />
          <path
            d="M2 0V85M38 0V85"
            stroke="var(--counter-trim)"
            strokeDasharray="3 3"
          />
        </pattern>
        <radialGradient id="counter-light">
          <stop stopColor="var(--counter-cream)" stopOpacity=".88" />
          <stop offset="1" stopColor="var(--counter-cream)" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect data-wall="" width="880" height="420" fill="url(#counter-wall)" />
      {[18, 710].map((x) => (
        <g key={x} data-shelf="">
          <rect
            x={x}
            y="107"
            width="151"
            height="175"
            rx="22"
            fill="var(--counter-trim)"
            stroke="var(--counter-trim)"
            strokeWidth="5"
          />
          <rect
            x={x + 8}
            y="115"
            width="135"
            height="157"
            rx="17"
            fill="var(--counter-sage)"
          />
          {[178, 252].map((y) => (
            <g key={y}>
              <g data-yarn="">
                {x === 18 && y === 178 ? (
                  <g
                    data-shelf-bag=""
                    transform={`translate(${x + 48} ${y - 62})`}
                  >
                    <path
                      d="M14 30C9 -4 43 -5 39 30"
                      fill="none"
                      stroke="#748461"
                      strokeWidth="3.5"
                    />
                    <path
                      d="M4 25Q25 30 50 24L55 55Q29 68 1 56Z"
                      fill="var(--counter-cream)"
                      stroke="var(--counter-trim)"
                      strokeWidth="2"
                    />
                    <path
                      d="M4 25Q25 30 50 24L55 55Q29 68 1 56Z"
                      fill="url(#counter-thread)"
                    />
                    <path
                      d="M26 55Q31 46 27 39M29 51q10-9 14-4-5 7-14 4"
                      fill="#859671"
                      stroke="#748461"
                    />
                    <g transform="translate(26 39)" fill="#dfad50">
                      {Array.from({ length: 8 }, (_, i) => (
                        <ellipse
                          key={i}
                          cy="-6"
                          rx="3.5"
                          ry="6"
                          transform={`rotate(${45 * i})`}
                        />
                      ))}
                      <circle r="5" fill="#82593f" />
                    </g>
                  </g>
                ) : (
                  <>
                    <YarnRow x={x + 21} y={y - 13} />
                    <path
                      d={`M${x + 3} ${y - 11}h144l-6 11H${x + 10}z`}
                      fill="var(--counter-pink)"
                      stroke="var(--counter-trim)"
                    />
                    <path
                      d={`M${x + 8} ${y - 7}h132`}
                      stroke="var(--counter-cream)"
                      strokeDasharray="4 2"
                      strokeWidth="3"
                    />
                  </>
                )}
              </g>
              <rect
                x={x - 4}
                y={y}
                width="159"
                height="9"
                rx="3"
                fill="var(--counter-trim)"
              />
              <path d={`M${x} ${y + 2}h151`} stroke="var(--counter-cream)" />
            </g>
          ))}
        </g>
      ))}
      {[111, 769].map((x) => (
        <g key={x} data-lamp="" style={{ transformOrigin: `${x}px 0px` }}>
          <path d={`M${x} 0v81`} stroke="var(--counter-ink)" strokeWidth="3" />
          <circle
            data-light=""
            cx={x}
            cy="106"
            r="50"
            fill="url(#counter-light)"
          />
          <ellipse cx={x} cy="98" rx="9" ry="12" fill="var(--counter-cream)" />
          <path
            d={`M${x - 26} 96q7-23 22-23h8q15 0 22 23z`}
            fill="var(--counter-sage)"
            stroke="var(--counter-ink)"
            strokeWidth="2"
          />
          <ellipse cx={x} cy="97" rx="27" ry="4" fill="var(--counter-cream)" />
        </g>
      ))}
      <g data-awning="">
        <path d="M0 0h880v44H0z" fill="url(#counter-stripes)" />
        {Array.from({ length: 22 }, (_, i) => (
          <path
            key={i}
            d={`M${40 * i} 40h40v12q-20 25-40 0z`}
            fill={i % 2 ? "var(--counter-cream)" : "var(--counter-pink)"}
            stroke="var(--counter-trim)"
            strokeWidth="1"
          />
        ))}
      </g>
      {[0, 1].map((side) => (
        <g
          key={side}
          transform={side ? "translate(880 0) scale(-1 1)" : undefined}
        >
          <g data-vine="">
            <path
              d="M-4 55Q63 73 23 164"
              fill="none"
              stroke="var(--counter-trim)"
              strokeWidth="3"
            />
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <g
                key={i}
                transform={`translate(${20 + Math.sin(i * 0.68) * 18} ${68 + i * 15})`}
              >
                <ellipse
                  rx="13"
                  ry="5"
                  transform="rotate(-32)"
                  fill="var(--counter-trim)"
                />
                <ellipse
                  cx="-9"
                  cy="4"
                  rx="9"
                  ry="4"
                  transform="rotate(28)"
                  fill="var(--counter-sage)"
                />
                {i % 2 === 0 && (
                  <g fill="var(--counter-pink)">
                    {[0, 72, 144, 216, 288].map((a) => (
                      <ellipse
                        key={a}
                        cy="-5"
                        rx="3.5"
                        ry="5"
                        transform={`rotate(${a})`}
                      />
                    ))}
                    <circle r="3" fill="var(--counter-cream)" />
                  </g>
                )}
              </g>
            ))}
          </g>
        </g>
      ))}
    </svg>
  );
}

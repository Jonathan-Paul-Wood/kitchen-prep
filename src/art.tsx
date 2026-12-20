import React from "react";
const colors = [
  "#ffc371",
  "#ec9167",
  "#f2959f",
  "#96b987",
  "#efd59a",
  "#97c3bc",
  "#f5a078",
];
export function Bowl({ id = 1, hero = false }) {
  const seed = (id - 1) % 7;
  const ingredients = [
    ["#e3b461", "#8bb448", "#e05036", "#faf0c8"],
    ["#df4d2b", "#83a85b", "#fff9eb", "#803c4d"],
    ["#bc3050", "#3e4378", "#f5da8f", "#df3e3c"],
    ["#ffbc39", "#4f8c45", "#fcf8d6", "#f5d263"],
    ["#ea6619", "#ffa53c", "#cc5522", "#509035"],
    ["#86ae45", "#f3cd80", "#b4d05f", "#5b9852"],
    ["#be2045", "#344378", "#ef5351", "#f9a0a8"],
  ][seed];
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 420 250"
      className="art"
      style={{ background: hero ? "transparent" : colors[seed] }}
    >
      <defs>
        <radialGradient id={"b" + id}>
          <stop stopColor="#fff" />
          <stop offset="1" stopColor="#e2d6c3" />
        </radialGradient>
      </defs>
      <g transform="translate(210 125) rotate(-22)">
        <rect
          x="-150"
          y="-95"
          width="300"
          height="195"
          rx="8"
          fill="#fff9ed"
          opacity=".46"
        />
        {Array.from({ length: 25 }, (_, i) => (
          <path
            key={i}
            d={"M" + (i * 12 - 145) + " -95v195"}
            stroke="white"
            strokeWidth="2"
            opacity=".6"
          />
        ))}
        <circle cy="10" r="109" fill="#703712" opacity=".16" />
        <circle r="109" fill="#fffdf6" />
        <circle r="96" fill={"url(#b" + id + ")"} />
        {Array.from({ length: 135 }, (_, i) => {
          let a = i * 2.4,
            r = 83 * Math.sqrt(i / 135),
            x = Math.cos(a) * r,
            y = Math.sin(a) * r,
            j =
              (Math.floor(((a % 6.283) * 4) / 6.283) + (i % 5 === 0 ? 1 : 0)) %
              4;
          return (
            <g
              key={i}
              transform={
                "translate(" + x + " " + y + ") rotate(" + i * 37 + ")"
              }
            >
              <ellipse cy="3" rx="14" ry="10" fill="#71340b" opacity=".25" />
              <rect
                x="-14"
                y="-10"
                width="28"
                height="20"
                rx={j === 2 ? 4 : 12}
                fill={ingredients[j]}
              />
              <path
                d="M-9 -3q6 -6 15 -2"
                stroke="#fff"
                opacity=".37"
                strokeWidth="3"
                fill="none"
              />
            </g>
          );
        })}
        {[0, 90, 180, 270].map((n) => (
          <g key={n} transform={"rotate(" + n + ") translate(8 7)"}>
            <path d="M0 0Q-22 -30 3 -42Q20 -20 0 0" fill="#307649" />
            <path d="M0 0L3 -33" stroke="#9cc65a" strokeWidth="2" />
          </g>
        ))}
      </g>
      <g
        transform="translate(362 120) rotate(16)"
        fill="#faf6df"
        stroke="#aa7643"
        strokeWidth="2"
      >
        <rect x="-6" y="-40" width="12" height="145" rx="6" />
        <ellipse cy="-56" rx="21" ry="33" />
      </g>
      <g transform="translate(61 68) rotate(40)">
        <circle r="34" fill="#fdf4b8" stroke="#efa715" strokeWidth="5" />
        {Array.from({ length: 8 }, (_, i) => (
          <path
            key={i}
            transform={"rotate(" + 45 * i + ")"}
            d="M0 -4L-10 -26Q0 -31 10 -26Z"
            fill="#ffcf39"
          />
        ))}
      </g>
      <g transform="translate(50 188) rotate(-22)">
        <path
          d="M0 0Q-44 -52 2 -59Q35 -42 0 0M0 0Q-43 -28 -45 5Q-22 20 0 0M0 0Q12 -42 47 -27Q39 4 0 0"
          fill="#34824a"
        />
        <path
          d="M0 16V-48M0 0L33 -22M0 0L-33 2"
          stroke="#96b76a"
          strokeWidth="2"
          fill="none"
        />
      </g>
    </svg>
  );
}

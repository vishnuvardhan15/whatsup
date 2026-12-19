import React from 'react'

// WhatsUp mark: a chat bubble with an "up" chevron, in the app's greens
export default function Logo({ size = 40, className }) {
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <path
        d="M32 6C17.1 6 6 16.4 6 29.5c0 7.1 3.3 13.4 8.6 17.7L12 58l12.3-6.3c2.4.6 5 .9 7.7.9 14.9 0 26-10.4 26-23.1S46.9 6 32 6z"
        fill="#114937"
        stroke="#2db698"
        strokeWidth="3"
        strokeLinejoin="round"
      />
      <path
        d="M21 35l11-11 11 11"
        stroke="#d1fae5"
        strokeWidth="5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

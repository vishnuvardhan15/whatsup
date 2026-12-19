import React from 'react'
import css from './Avatar.module.css'
import { getInitials } from '../utils/format'

// shades from the existing theme
const COLORS = ['#114937', '#0F493F', '#16624b', '#1f6958', '#54726d', '#10352D'];

const colorFor = (name = '') =>
  COLORS[[...name].reduce((sum, ch) => sum + ch.charCodeAt(0), 0) % COLORS.length];

export default function Avatar({ name = '', size = 46, online = false }) {
  return (
    <div
      className={css.avatar}
      style={{
        width: size,
        height: size,
        fontSize: Math.round(size * 0.38),
        background: colorFor(name)
      }}
      aria-hidden="true"
    >
      {getInitials(name)}
      {online && <span className={css.dot} />}
    </div>
  )
}

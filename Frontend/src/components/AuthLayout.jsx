import React from 'react'
import css from '../pages/Auth.module.css'
import Logo from './Logo'
import { IoFlash, IoEyeOutline, IoChatbubblesOutline } from 'react-icons/io5'

// Shared frame for Login and Signup: brand on the left, form card on the right
export default function AuthLayout({ children }) {
  return (
    <div className={css.mainCtn}>
      <div className={css.container}>
        <div className={css.brand}>
          <div className={css.brandHead}>
            <Logo size={64} />
            <span className={css.brandName}>WhatsUp</span>
          </div>
          <p className={css.tagline}>
            Real-time chat with the people who matter.
          </p>
          <ul className={css.features}>
            <li><IoFlash /> Messages arrive instantly</li>
            <li><IoEyeOutline /> See who's online and typing</li>
            <li><IoChatbubblesOutline /> Unread badges and last seen</li>
          </ul>
        </div>
        {children}
      </div>
    </div>
  )
}

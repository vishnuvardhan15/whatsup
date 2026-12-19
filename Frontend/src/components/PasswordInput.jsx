import React, { useState } from 'react'
import css from '../pages/Auth.module.css'
import { IoEyeOutline, IoEyeOffOutline } from 'react-icons/io5'

// password field with a show / hide button
export default function PasswordInput(props) {
  const [visible, setVisible] = useState(false);

  return (
    <div className={css.passwordWrap}>
      <input
        {...props}
        type={visible ? 'text' : 'password'}
        className={css.input}
      />
      <button
        type="button"
        className={css.eyeBtn}
        onClick={() => setVisible(v => !v)}
        aria-label={visible ? 'Hide password' : 'Show password'}
        tabIndex={-1}
      >
        {visible ? <IoEyeOffOutline /> : <IoEyeOutline />}
      </button>
    </div>
  )
}

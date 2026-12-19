import React, { useEffect, useState } from 'react'
import css from './Auth.module.css'
import {useNavigate} from 'react-router-dom'
import {showAlert} from '../store/alertSlice'
import { useDispatch } from 'react-redux'
import BASE_URL from '../../config'
import AuthLayout from '../components/AuthLayout'
import PasswordInput from '../components/PasswordInput'

export default function Signup() {
  const [user,setUser] = useState({
    name: "",
    email: "",
    password: ""
  });
  const [loading, setLoading] = useState(false);
  const [slow, setSlow] = useState(false);

  const navigate = useNavigate();
  const dispatch = useDispatch();

  // free servers can take a while to wake up: tell the user
  useEffect(() => {
    if (!loading) { setSlow(false); return; }
    const timer = setTimeout(() => setSlow(true), 4000);
    return () => clearTimeout(timer);
  }, [loading]);

  const handleInputChange = (e)=>{
    const { name, value } = e.target;
    setUser(prevUser => ({
      ...prevUser,
      [name]: value
    }));
  }

  const handleSubmit = (e)=>{
      e.preventDefault();
      if (loading) return;
      if (user.password.length < 6) {
        dispatch(showAlert({message: 'Password must be at least 6 characters', type: 'warning'}));
        return;
      }
      registerUser({ name: user.name.trim(), email: user.email.trim(), password: user.password });
  }

  const registerUser = async (userData) => {
    setLoading(true);
    try {
      const response = await fetch(`${BASE_URL}/api/auth/signup`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(userData)
      });
      const data = await response.json();
      if(!response.ok){
        throw new Error(data.message || 'Registration failed');
      }
      dispatch(showAlert({message: 'Registration successful. Please log in.', type: 'success'}))
      navigate('/login', { state: { email: userData.email } })
    } catch (error) {
      dispatch(showAlert({
        message: error.message === 'Failed to fetch'
          ? 'Cannot reach the server. Please try again.'
          : error.message,
        type: 'error'
      }))
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout>
      <form className={css.inputWrapper} onSubmit={handleSubmit}>
          <h1 className={css.h1tag}>Signup</h1>
          <p className={css.subtitle}>Create an account and start chatting.</p>
          <input type="text" name='name' value={user.name} placeholder='Enter your name' className={css.input} onChange={handleInputChange} autoComplete="name" required autoFocus/>
          <input type="email" name='email' value={user.email} placeholder='Enter your email' className={css.input} onChange={handleInputChange} autoComplete="email" required/>
          <PasswordInput name='password' value={user.password} placeholder='Create a password (min 6)' onChange={handleInputChange} autoComplete="new-password" minLength={6} required/>
          <button type='submit' className={css.button} disabled={loading}>
            {loading ? <><span className={css.btnSpinner} /> Creating</> : 'Signup'}
          </button>
          {slow && <p className={css.slowNote}>Waking up the server… this can take up to a minute.</p>}
          <div className={css.divider}><span>Already have an account?</span></div>
          <button type='button' className={`${css.button} ${css.secondary}`} onClick={() => navigate('/login')}>Login</button>
      </form>
    </AuthLayout>
  )
}

import React, { useEffect, useState } from 'react'
import css from './Auth.module.css'
import { useDispatch } from 'react-redux';
import { loginSuccess } from '../store/authSlice';
import { showAlert } from '../store/alertSlice';
import { useLocation, useNavigate } from 'react-router-dom'
import BASE_URL from '../../config';
import AuthLayout from '../components/AuthLayout';
import PasswordInput from '../components/PasswordInput';

export default function Login() {
  const location = useLocation();
  const [user,setUser] = useState({
      // pre-filled when coming from a fresh signup
      email: (location.state && location.state.email) || "",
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
        loginUser({ email: user.email.trim(), password: user.password });
    }

    const loginUser = async (userData) => {
      setLoading(true);
      try {
        const response = await fetch(`${BASE_URL}/api/auth/login`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json'
          },
          body: JSON.stringify(userData)
        });
        const data = await response.json();
        if(!response.ok){
          throw new Error(data.message || 'Login failed');
        }
        dispatch(loginSuccess({
          token: data.token,
          user: {
            id: data.user_id,
            name: data.user_name,
            fullName: data.full_name || data.user_name,
            email: data.email || userData.email
          },
        }));
        dispatch(showAlert({
          message: `Welcome back, ${data.user_name}!`,
          type: 'success'
        }))
        navigate('/chat');
      } catch (error) {
        dispatch(showAlert({
          message: error.message === 'Failed to fetch'
            ? 'Cannot reach the server. Please try again.'
            : error.message,
          type: 'error'
        }));
      } finally {
        setLoading(false);
      }
    };

  return (
    <AuthLayout>
      <form className={css.inputWrapper} onSubmit={handleSubmit}>
          <h1 className={css.h1tag}>Login</h1>
          <p className={css.subtitle}>Welcome back! Log in to continue chatting.</p>
          <input type="email" name='email' value={user.email} placeholder='Enter your email' className={css.input} onChange={handleInputChange} autoComplete="email" required autoFocus={!user.email}/>
          <PasswordInput name='password' value={user.password} placeholder='Enter your password' onChange={handleInputChange} autoComplete="current-password" required autoFocus={!!user.email}/>
          <button type='submit' className={css.button} disabled={loading}>
            {loading ? <><span className={css.btnSpinner} /> Logging in</> : 'Login'}
          </button>
          {slow && <p className={css.slowNote}>Waking up the server… this can take up to a minute.</p>}
          <div className={css.divider}><span>Don't have an account?</span></div>
          <button type='button' className={`${css.button} ${css.secondary}`} onClick={() => navigate('/signup')}>Signup</button>
      </form>
    </AuthLayout>
  )
}

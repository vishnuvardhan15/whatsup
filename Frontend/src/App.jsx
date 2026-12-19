import React, { useEffect } from 'react'
import "./App.css"
import { Route, Routes, Navigate } from 'react-router-dom';
import { useSelector } from 'react-redux';
import Home from './pages/Home';
import Login from './pages/Login';
import Signup from './pages/Signup';
import Alert from './components/Alert';
import { isTokenExpired, performLogout } from './utils/session';

function App() {
  const { isAuthenticated, token } = useSelector(state => state.auth);

  // a token saved from an earlier visit may already be expired
  useEffect(() => {
    if (isAuthenticated && isTokenExpired(token)) {
      performLogout({ reason: 'Your session expired. Please log in again.' });
    }
  }, [isAuthenticated, token]);

  return (
    <div className='app'>
      <Alert/>
      <Routes>
        <Route path="/" element={<Navigate to={isAuthenticated ? "/chat" : "/signup"} replace />} />
        <Route path='/chat' element={isAuthenticated ? <Home/> : <Navigate to="/login" replace />}/>
        <Route path='/login' element={isAuthenticated ? <Navigate to="/chat" replace /> : <Login />}/>
        <Route path='/signup' element={isAuthenticated ? <Navigate to="/chat" replace /> : <Signup/>}/>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </div>
  )
}

export default App

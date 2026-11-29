import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import Landing from './Landing.jsx';
import Dashboard from './Dashboard.jsx';

function App() {
  const [hash, setHash] = useState(location.hash);
  useEffect(() => { const f = () => setHash(location.hash); addEventListener('hashchange', f); return () => removeEventListener('hashchange', f); }, []);
  return hash === '#/dashboard' ? <Dashboard /> : <Landing />;
}
createRoot(document.getElementById('root')).render(<App />);

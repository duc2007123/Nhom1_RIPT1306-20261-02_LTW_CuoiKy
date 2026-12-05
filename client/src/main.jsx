import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import axios from 'axios';
import { Provider } from 'react-redux';
import { store } from './store';
import { AuthProvider } from './context/AuthContext';
import App from './App.jsx';
import './index.css';

// Khi deploy: client (Vercel) gọi server (Render) qua biến VITE_API_URL.
// Chấp nhận cả VITE_API_URL có hoặc không có đuôi /api để đồng nhất các biến env.
// Dev không set biến thì mặc định gọi thẳng localhost:5000.
axios.defaults.baseURL = (import.meta.env.VITE_API_URL || 'http://localhost:5000').replace(/\/api\/?$/, '');

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    {/* Thứ tự Provider: Redux Provider -> AuthProvider -> BrowserRouter */}
    <Provider store={store}>
      <AuthProvider>
        <BrowserRouter>
          <App />
        </BrowserRouter>
      </AuthProvider>
    </Provider>
  </React.StrictMode>
);

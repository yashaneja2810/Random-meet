import React from 'react'
import ReactDOM from 'react-dom/client'
import process from 'process'
import App from './App.jsx'
import './index.css'

if (!globalThis.process) globalThis.process = process

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
)

import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App'
import React from 'react'
import { BrowserRouter } from 'react-router-dom'
import { ClerkProvider } from '@clerk/react'
import { dark } from '@clerk/themes'

createRoot(document.getElementById('root')! as HTMLElement).render(
    <React.StrictMode>
    <ClerkProvider appearance={{
        theme : dark,
        variables : {
            colorPrimary : '#4f39f6',
            colorPrimaryForeground: '#ffffff'
        }
    }}>
    <BrowserRouter>
        <App />
    </BrowserRouter>
    </ClerkProvider>
    </React.StrictMode>
)
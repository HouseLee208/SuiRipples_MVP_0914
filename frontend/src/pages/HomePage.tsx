import React from 'react'
import SecureWalletConnector from '../components/SecureWalletConnector'

const HomePage: React.FC = () => {
  return (
    <div>
      <header style={{ textAlign: 'center', padding: '20px' }}>
        <h1>🌊 Sui Ripples MVP</h1>
        <p>Web3 錢包 NFT CRM 系統</p>
      </header>
      
      <main>
        <SecureWalletConnector />
      </main>
      
      <footer style={{ textAlign: 'center', padding: '20px', marginTop: '40px' }}>
        <p>Built with Sui blockchain • Phase 3.5: Secure SIWS Architecture</p>
      </footer>
    </div>
  )
}

export default HomePage
const sqlite3 = require('sqlite3').verbose();

const db = new sqlite3.Database('./database.sqlite', (err) => {
  if (err) {
    console.error('Error opening database:', err.message);
    return;
  }
  
  const walletAddress = '0x4f86513b95c7e38467efa6ef38e1bca0def0e37e40a8b08260cd1660917b0dd3';
  
  db.get('SELECT id, wallet_address, name, role FROM users WHERE wallet_address = ?', [walletAddress], (err, row) => {
    if (err) {
      console.error('Query error:', err.message);
    } else if (row) {
      console.log('🔍 User found:');
      console.log('ID:', row.id);
      console.log('Wallet:', row.wallet_address);
      console.log('Name:', row.name);
      console.log('Role:', row.role);
      
      const isKOL = row.role === 'KOL' || row.role === '超級管理員';
      console.log('Is KOL?', isKOL);
    } else {
      console.log('❌ User not found');
    }
    
    db.close();
  });
});
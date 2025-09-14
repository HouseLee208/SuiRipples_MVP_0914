const suiService = require('./services/suiService');

async function checkNFTOwnership() {
  console.log('🔍 開始檢查 NFT 擁有權...');
  
  const testUsers = [
    '0x1b227fdeb9e55707922a6133ea9ec01fdc69c347e43926fd536b3d7629bde42d',
    '0x4f86513b95c7e38467efa6ef38e1bca0def0e37e40a8b08260cd1660917b0dd3',
    '0x97ba0ea69f28e63fde9df53e30f8059ed2ba9ce30937ad0a613bdf75c68ef3cf'
  ];
  
  const kolWallet = '0x4f86513b95c7e38467efa6ef38e1bca0def0e37e40a8b08260cd1660917b0dd3';
  
  for (const userWallet of testUsers) {
    console.log(`\n👤 檢查用戶: ${userWallet.slice(0, 10)}...${userWallet.slice(-6)}`);
    
    try {
      // 查詢用戶擁有的所有 NFT
      const userNFTs = await suiService.getUserNFTs(userWallet);
      console.log(`📊 用戶總共擁有 ${userNFTs.length} 個 NFT`);
      
      if (userNFTs.length > 0) {
        console.log('📋 NFT 詳細資訊:');
        userNFTs.forEach((nft, index) => {
          console.log(`  ${index + 1}. NFT ID: ${nft.nft_id}`);
          console.log(`     Collection: ${nft.collection_id}`);
          console.log(`     KOL Address: ${nft.kol_address}`);
          console.log(`     Name: ${nft.name}`);
        });
        
        // 檢查是否有該 KOL 的 NFT
        const hasKOLNFT = userNFTs.some(nft => 
          nft.kol_address === kolWallet
        );
        console.log(`${hasKOLNFT ? '✅' : '❌'} 擁有 KOL ${kolWallet.slice(0, 10)}... 的 NFT: ${hasKOLNFT}`);
      } else {
        console.log('❌ 用戶沒有擁有任何 NFT');
      }
      
    } catch (error) {
      console.error(`❌ 查詢用戶 NFT 失敗:`, error.message);
    }
  }
  
  // 查詢所有 Collections
  console.log('\n🎨 查詢所有 Collections...');
  try {
    const collections = await suiService.getAllCollections();
    console.log(`📊 總共找到 ${collections.length} 個 Collections`);
    
    if (collections.length > 0) {
      console.log('📋 Collection 詳細資訊:');
      collections.forEach((collection, index) => {
        console.log(`  ${index + 1}. Name: ${collection.name}`);
        console.log(`     KOL: ${collection.kol_address}`);
        console.log(`     Minted: ${collection.minted_count}/${collection.max_supply}`);
        console.log(`     Active: ${collection.is_active}`);
      });
    }
  } catch (error) {
    console.error(`❌ 查詢 Collections 失敗:`, error.message);
  }
  
  // 查詢最近的 mint 事件
  console.log('\n⚡ 查詢最近的 Mint 事件...');
  try {
    const mintEvents = await suiService.getRecentMintEvents(10);
    console.log(`📊 找到 ${mintEvents.length} 個最近的 mint 事件`);
    
    if (mintEvents.length > 0) {
      console.log('📋 Mint 事件詳細資訊:');
      mintEvents.forEach((event, index) => {
        console.log(`  ${index + 1}. NFT ID: ${event.nft_id}`);
        console.log(`     Buyer: ${event.buyer}`);
        console.log(`     KOL: ${event.kol_address}`);
        console.log(`     Time: ${event.timestamp}`);
      });
    }
  } catch (error) {
    console.error(`❌ 查詢 Mint 事件失敗:`, error.message);
  }
}

checkNFTOwnership().catch(console.error);